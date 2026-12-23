import type { Env } from './env'

/** Outbound SMS (FR-1005). The vendor and brandname are open (OQ-006); until then only the fake provider exists. */
export type SmsSender = { send(phone: string, text: string): Promise<void> }

/** Keeps the last messages in memory and sends nothing: tests read `sent`; nothing is logged (an OTP is a secret). */
export type FakeSms = SmsSender & { readonly sent: { phone: string; text: string }[] }

export function createSms(env: Pick<Env, 'SMS_PROVIDER'>): SmsSender {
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
  }
}

export const SMS_SENDER = Symbol('SMS_SENDER')
