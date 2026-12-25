import { randomUUID } from 'node:crypto'
import { Expo, type ExpoPushErrorReceipt, type ExpoPushMessage } from 'expo-server-sdk'
import type { Env } from './env'

/** Outbound push (FR-1201, FR-1204, M5-L17b, D-28, D-29). `id` is the notification's random id, the only id that leaves. */
export type PushMessage = { token: string; id: string; title: string; body: string; urgent: boolean }

/** `gone`: the app is no longer on that phone. `retry`: worth another try later. `code`: ours or Expo's, never a text. */
export type PushFailure = { ok: false; code: string; gone: boolean; retry: boolean }
export type PushResult = { ok: true; ticket: string } | PushFailure
export type PushSender = {
  /** One result per message, in order. Throws only when nothing is known about any of them. */
  send(messages: PushMessage[]): Promise<PushResult[]>
  /** Tickets the provider has no answer for yet are left out. */
  receipts(tickets: string[]): Promise<Map<string, { ok: true } | PushFailure>>
}

/** The code for an app that is no longer on the phone: nobody can repair that, unlike the other failures. */
export const PUSH_GONE = 'DeviceNotRegistered'
/** The form of a token, checked where it comes in: a wrong one would only collect errors. */
export const isPushToken = (token: string) => /^Expo(nent)?PushToken\[[^\]\s]{1,200}\]$/.test(token)

const failure = (code: string, retry = false): PushFailure => ({
  ok: false,
  code,
  gone: code === PUSH_GONE,
  retry,
})

/** Keeps the last messages in memory and calls nobody. In production it refuses, so no alert ever looks sent. */
export type FakePush = PushSender & { readonly sent: PushMessage[] }
export function fakePush(production = false): FakePush {
  const sent: PushMessage[] = []
  return {
    sent,
    async send(messages) {
      if (production) return messages.map(() => failure('notConfigured'))
      sent.push(...messages)
      sent.splice(0, sent.length - 500)
      return messages.map(() => ({ ok: true, ticket: `fake-${randomUUID()}` }))
    },
    receipts: async (tickets) => new Map(tickets.map((t) => [t, { ok: true }])),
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

// Expo's `message` quotes the token, so only its code is ever passed on.
const TEMPORARY = new Set(['MessageRateExceeded', 'ExpoError', 'ProviderError'])
const refused = ({ details }: Pick<ExpoPushErrorReceipt, 'details'>): PushFailure => {
  const code = details?.error ?? 'unknown'
  return failure(code, TEMPORARY.has(code))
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
      return chunk.map(() => failure('noAnswer', true))
    }
  }
  return {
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
    async receipts(tickets) {
      const found = new Map<string, { ok: true } | PushFailure>()
      for (const chunk of expo.chunkPushNotificationReceiptIds(tickets)) {
        const receipts = await within(expo.getPushNotificationReceiptsAsync(chunk))
        for (const [id, r] of Object.entries(receipts)) found.set(id, r.status === 'ok' ? { ok: true } : refused(r))
      }
      return found
    },
  }
}

export const createPush = (env: Pick<Env, 'PUSH_PROVIDER' | 'EXPO_ACCESS_TOKEN' | 'NODE_ENV'>): PushSender =>
  env.PUSH_PROVIDER === 'expo' ? expoPush(env.EXPO_ACCESS_TOKEN) : fakePush(env.NODE_ENV === 'production')

export const PUSH_SENDER = Symbol('PUSH_SENDER')
