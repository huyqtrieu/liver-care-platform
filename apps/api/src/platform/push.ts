import { randomUUID } from 'node:crypto'
import { Logger } from '@nestjs/common'
import { Expo, type ExpoPushErrorReceipt, type ExpoPushMessage } from 'expo-server-sdk'
import type { Env } from './env'

/** Outbound push (FR-1201, FR-1204, M5-L17b, D-28, D-29). `id` is the notification's random id, the only id that leaves. */
export type PushMessage = { token: string; id: string; title: string; body: string; urgent: boolean }

/**
 * Why a push did not go, in our own words (ADR-019); an adapter translates its provider's codes. `gone`: the app is no
 * longer on that phone, which nobody can repair. `busy` and `noAnswer` are worth another try later.
 */
export type PushFailureCode = 'gone' | 'busy' | 'noAnswer' | 'refused' | 'notConfigured'
export type PushFailure = { ok: false; code: PushFailureCode }
export type PushResult = { ok: true; ticket: string } | PushFailure
export type PushSender = {
  /** Whether a token has this provider's form, asked where it comes in: a wrong one would only collect errors. */
  takes(token: string): boolean
  /** One result per message, in order. Throws only when nothing is known about any of them. */
  send(messages: PushMessage[]): Promise<PushResult[]>
  /** Only a provider that tells later what became of a push; without it `ok` is the last word. */
  receipts?: {
    /** When to ask, and to ask again, after sending; and how long the provider keeps the answer. */
    everyMs: number
    keptMs: number
    /** Tickets the provider has no answer for yet are left out. */
    read(tickets: string[]): Promise<Map<string, { ok: true } | PushFailure>>
  }
}

const failure = (code: PushFailureCode): PushFailure => ({ ok: false, code })
const MIN = 60_000

/** Keeps the last messages in memory and calls nobody. In production it refuses, so no alert ever looks sent. */
export type FakePush = PushSender & { readonly sent: PushMessage[] }
export function fakePush(production = false): FakePush {
  const sent: PushMessage[] = []
  return {
    sent,
    takes: () => true,
    async send(messages) {
      if (production) return messages.map(() => failure('notConfigured'))
      sent.push(...messages)
      sent.splice(0, sent.length - 500)
      return messages.map(() => ({ ok: true, ticket: `fake-${randomUUID()}` }))
    },
    receipts: {
      everyMs: 15 * MIN,
      keptMs: 24 * 60 * MIN,
      read: async (tickets) => new Map(tickets.map((t) => [t, { ok: true }])),
    },
  }
}

// The SDK sets no timeout; a hung call must end before the lease of the deliveries does.
const TIMEOUT_MS = 20_000
const within = <T>(work: Promise<T>): Promise<T> => {
  let timer: NodeJS.Timeout
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('push provider timed out')), TIMEOUT_MS)
  })
  return Promise.race([work, late]).finally(() => clearTimeout(timer))
}

const TEMPORARY = new Set(['MessageRateExceeded', 'ExpoError', 'ProviderError'])
const refused = ({ details }: Pick<ExpoPushErrorReceipt, 'details'>): PushFailure => {
  const theirs = details?.error ?? 'unknown'
  if (theirs === 'DeviceNotRegistered') return failure('gone')
  // Expo's own code helps IT find the cause; its `message` quotes the token and goes nowhere.
  new Logger('Push').warn(`Expo refused a push: ${theirs}`)
  return failure(TEMPORARY.has(theirs) ? 'busy' : 'refused')
}

/** Expo Push Service (→ FCM / APNs). Only after the cross-border assessment (G3, OQ-031): see `parseEnv`. */
export function expoPush(accessToken?: string): PushSender {
  const expo = new Expo({ accessToken, retryMinTimeout: 500 })
  const sendChunk = async (chunk: ExpoPushMessage[]): Promise<PushResult[]> => {
    try {
      const tickets = await within(expo.sendPushNotificationsAsync(chunk))
      return tickets.map((t): PushResult => (t.status === 'ok' ? { ok: true, ticket: t.id } : refused(t)))
    } catch (err) {
      // Refused as a whole, so nothing of it went out: one bad token (another project's app) must not cost the others.
      if ((err as { statusCode?: number }).statusCode === 400) {
        if (chunk.length === 1) return [failure('refused')]
        const half = Math.ceil(chunk.length / 2)
        return [...(await sendChunk(chunk.slice(0, half))), ...(await sendChunk(chunk.slice(half)))]
      }
      // It may or may not have arrived, and telling twice beats not telling.
      return chunk.map(() => failure('noAnswer'))
    }
  }
  return {
    takes: (token) => /^Expo(nent)?PushToken\[[^\]\s]{1,200}\]$/.test(token),
    async send(messages) {
      const results: PushResult[] = []
      const wire = messages.map(
        (m): ExpoPushMessage => ({
          to: m.token,
          title: m.title,
          body: m.body,
          data: { n: m.id },
          sound: 'default',
          priority: m.urgent ? 'high' : 'default',
          channelId: m.urgent ? 'urgent' : 'general',
        }),
      )
      for (const chunk of expo.chunkPushNotifications(wire)) results.push(...(await sendChunk(chunk)))
      return results
    },
    // Expo has receipts ready within about 15 minutes and keeps them for a day.
    receipts: {
      everyMs: 15 * MIN,
      keptMs: 24 * 60 * MIN,
      async read(tickets) {
        const found = new Map<string, { ok: true } | PushFailure>()
        for (const chunk of expo.chunkPushNotificationReceiptIds(tickets)) {
          const receipts = await within(expo.getPushNotificationReceiptsAsync(chunk))
          for (const [id, r] of Object.entries(receipts)) found.set(id, r.status === 'ok' ? { ok: true } : refused(r))
        }
        return found
      },
    },
  }
}

export const createPush = (env: Pick<Env, 'PUSH_PROVIDER' | 'EXPO_ACCESS_TOKEN' | 'NODE_ENV'>): PushSender =>
  env.PUSH_PROVIDER === 'expo' ? expoPush(env.EXPO_ACCESS_TOKEN) : fakePush(env.NODE_ENV === 'production')

export const PUSH_SENDER = Symbol('PUSH_SENDER')
