import { Logger } from '@nestjs/common'
import type { Env } from './env'
import { describeError } from './logging'

/** Kinds that may have a ZNS template. */
export const MESSAGE_KINDS = ['otp', 'staffLink'] as const
/** A danger alert goes by SMS only: ZNS can take a message it never delivers, and nothing would tell us (ADR-019). */
export type MessageKind = (typeof MESSAGE_KINDS)[number] | 'alert'

/**
 * What a module wants to tell one phone number (FR-1004, FR-1005, FR-1206). `text` is the whole message, for SMS; `kind` and
 * `params` fill the approved template of a channel that takes no free text (Zalo ZNS). Modules always give both and
 * never learn which channel carried it (ADR-019).
 */
export type Message = { kind: MessageKind; text: string; params: Record<string, string> }

/** Rejects when no channel took the message; the error never carries the number or the content. */
export type MessageSender = { send(phone: string, message: Message): Promise<void> }

/** Keeps the last messages in memory and sends nothing: tests read `sent`; nothing is logged (an OTP is a secret). */
export type FakeMessages = MessageSender & { readonly sent: ({ phone: string } & Message)[] }

/** In production it refuses, so no message ever looks sent (ADR-019). */
function fakeMessages(production: boolean): FakeMessages {
  const sent: FakeMessages['sent'] = []
  return {
    sent,
    async send(phone, message) {
      if (production) throw new Error('No SMS provider is configured')
      sent.push({ phone, ...message })
      if (sent.length > 200) sent.shift()
    },
  }
}

/** Stand-in until a vendor is chosen (OQ-006): the vendor's adapter replaces this call, not the modules. */
async function post(channel: string, url: string, body: object): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  })
  // Status only: a response body may echo the number or the code.
  if (!res.ok) throw new Error(`${channel} provider answered ${res.status}`)
}

type MessageEnv = Pick<
  Env,
  'NODE_ENV' | 'SMS_PROVIDER' | 'SMS_HTTP_URL' | 'ZNS_PROVIDER' | 'ZNS_HTTP_URL' | 'ZNS_TEMPLATES'
>

function createSms(env: MessageEnv): MessageSender {
  if (env.SMS_PROVIDER === 'fake') return fakeMessages(env.NODE_ENV === 'production')
  const url = env.SMS_HTTP_URL
  if (!url) throw new Error('SMS_HTTP_URL is required when SMS_PROVIDER=http')
  return { send: (to, { text }) => post('SMS', url, { to, text }) }
}

/**
 * SMS, and Zalo ZNS first for the kinds that have a template in ZNS_TEMPLATES. Whatever ZNS does not take goes by SMS:
 * not every number has Zalo, and nobody may be locked out of signing in for that.
 */
export function createMessages(env: MessageEnv): MessageSender {
  const sms = createSms(env)
  if (!env.ZNS_PROVIDER) return sms
  const url = env.ZNS_HTTP_URL
  if (!url) throw new Error('ZNS_HTTP_URL is required when ZNS_PROVIDER=http')
  const log = new Logger('Messages')
  return {
    async send(to, message) {
      const template = message.kind === 'alert' ? undefined : env.ZNS_TEMPLATES[message.kind]
      if (template)
        try {
          return await post('ZNS', url, { to, template, params: message.params })
        } catch (err) {
          log.warn({ kind: message.kind, err: describeError(err) }, 'ZNS did not take a message, sending SMS')
        }
      await sms.send(to, message)
    },
  }
}

export const MESSAGE_SENDER = Symbol('MESSAGE_SENDER')
