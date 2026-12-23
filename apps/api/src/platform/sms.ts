import type { Env } from './env'

/** Outbound SMS (FR-1005). The vendor and brandname are open (OQ-006); until then `fake` or the dev sink (`http`). */
export type SmsSender = { send(phone: string, text: string): Promise<void> }

/** Keeps the last messages in memory and sends nothing: tests read `sent`; nothing is logged (an OTP is a secret). */
export type FakeSms = SmsSender & { readonly sent: { phone: string; text: string }[] }

export function createSms(env: Pick<Env, 'SMS_PROVIDER' | 'SMS_HTTP_URL'>): SmsSender {
  switch (env.SMS_PROVIDER) {
    case 'fake': {
      const fake: FakeSms = {
        sent: [],
        async send(phone, text) {
          fake.sent.push({ phone, text })
          if (fake.sent.length > 200) fake.sent.shift()
        },
      }
      return fake
    }
    case 'http': {
      const url = env.SMS_HTTP_URL
      if (!url) throw new Error('SMS_HTTP_URL is required when SMS_PROVIDER=http')
      return {
        async send(phone, text) {
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ to: phone, text }),
            signal: AbortSignal.timeout(5000),
          })
          // Status only: a response body may echo the number or the code.
          if (!res.ok) throw new Error(`SMS provider answered ${res.status}`)
        },
      }
    }
  }
}

export const SMS_SENDER = Symbol('SMS_SENDER')
