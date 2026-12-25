import { randomInt, timingSafeEqual } from 'node:crypto'
import type { OtpSent, PatientSignIn } from '@liver-care/contracts'
import { authPolicy } from '@liver-care/core'
import { HttpException, HttpStatus, Inject, Injectable, Logger } from '@nestjs/common'
import { eq } from 'drizzle-orm'
import { invalid } from '../../common/errors'
import { AUDIT, type Audit } from '../../platform/audit'
import { clock } from '../../platform/clock'
import { FIELD_CRYPTO, type FieldCrypto } from '../../platform/crypto'
import { DB, type Db } from '../../platform/db'
import { KEY_STORE, type KeyStore } from '../../platform/key-store'
import { MESSAGE_SENDER, type MessageSender } from '../../platform/messages'
import { linksOf } from '../access'
import { patientUsers } from './schema'
import { takeSendSlot } from './send-limit'
import { TokenService } from './tokens'

const HOUR = 3_600_000
const TTL_MS = authPolicy.otpTtlSec * 1000
// Real-time expiry of the Valkey keys; decisions use the stored times against platform/clock.
const KEY_TTL_MS = 2 * HOUR
const codeKey = (h: string) => `auth:otp-code:${h}`
// One counter per code sent. It outlives a voided code: deleting it would let an in-flight request start again from 1.
const triesKey = (h: string, issuedAt: number) => `auth:otp-tries:${h}:${issuedAt}`
const sendsKey = (h: string) => `auth:otp-sends:${h}`

type StoredCode = { hash: string; issuedAt: number }

/** 0xxx, 84xxx, +84xxx and spaces/dots all become 0xxxxxxxxx (same rule as the prototype); anything else is null. */
export const normPhone = (phone: string): string | null => {
  const d = phone.replace(/[\s.()-]/g, '').replace(/^\+/, '')
  if (!/^\d+$/.test(d)) return null
  const local = d.startsWith('84') && d.length === 11 ? `0${d.slice(2)}` : d
  return /^0\d{9}$/.test(local) ? local : null
}

const badPhone = () => invalid('phone', 'invalid', 'Invalid phone number')
const expired = () => new HttpException({ code: 'OTP_EXPIRED', message: 'Code expired' }, HttpStatus.BAD_REQUEST)
const mismatch = () => invalid('code', 'mismatch', 'Wrong code')

/**
 * FR-1005 (M2-L8b): caregiver sign-in by SMS code. A code exists for every number asked, with or without an account
 * (no SMS then), so send, verify and their limits answer the same way for both (no enumeration). Codes are stored as
 * peppered hashes in Valkey, one per number; a new send replaces the previous code.
 */
@Injectable()
export class OtpService {
  private readonly log = new Logger(OtpService.name)

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(KEY_STORE) private readonly store: KeyStore,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(FIELD_CRYPTO) private readonly crypto: FieldCrypto,
    @Inject(MESSAGE_SENDER) private readonly messages: MessageSender,
    private readonly tokens: TokenService,
  ) {}

  async send(phone: string): Promise<OtpSent> {
    const local = normPhone(phone)
    if (!local) throw badPhone()
    const h = this.crypto.phoneHmac(local)
    const now = clock.now().getTime()

    await takeSendSlot(this.store, sendsKey(h), now)

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
    const stored: StoredCode = { hash: this.hash(h, code), issuedAt: now }
    await this.store.set(codeKey(h), JSON.stringify(stored), KEY_TTL_MS)
    const [user] = await this.db.select({ id: patientUsers.id }).from(patientUsers).where(eq(patientUsers.phoneHmac, h))
    if (user) {
      try {
        const minutes = String(authPolicy.otpTtlSec / 60)
        await this.messages.send(local, {
          kind: 'otp',
          // No diacritics: one GSM-7 segment on every handset and gateway.
          text: `Ma dang nhap Ghep Gan: ${code}. Het han sau ${minutes} phut.`,
          params: { code, minutes },
        })
      } catch (e) {
        // Same answer either way (no enumeration); the failure shows in logs without the number or the code.
        this.log.error({ err: (e as Error).name }, 'Sign-in code not sent')
      }
      await this.audit.record(this.db, {
        actor: { kind: 'patientUser', id: user.id },
        category: 'auth',
        action: 'auth.otpSent',
        outcome: 'ok',
      })
    }
    return { resendAfterSec: authPolicy.otpResendSec }
  }

  async verify(phone: string, code: string): Promise<PatientSignIn> {
    const local = normPhone(phone)
    if (!local) throw badPhone()
    const h = this.crypto.phoneHmac(local)
    const now = clock.now()
    const raw = await this.store.get(codeKey(h))
    const stored = raw ? (JSON.parse(raw) as StoredCode) : null
    if (!stored || now.getTime() - stored.issuedAt >= TTL_MS) {
      await this.store.remove(codeKey(h))
      throw expired()
    }
    // Counted before the comparison, so parallel guesses cannot pass the limit.
    const tries = await this.store.increment(triesKey(h, stored.issuedAt), KEY_TTL_MS)
    if (tries > authPolicy.otpFailVoid) {
      await this.store.remove(codeKey(h))
      throw expired()
    }
    const [user] = await this.db.select().from(patientUsers).where(eq(patientUsers.phoneHmac, h))
    const right = timingSafeEqual(Buffer.from(this.hash(h, code)), Buffer.from(stored.hash))
    if (!right) {
      if (tries >= authPolicy.otpFailVoid) await this.store.remove(codeKey(h))
      if (user) await this.denied(user.id, 'auth.otpFailed')
      throw tries >= authPolicy.otpFailVoid ? expired() : mismatch()
    }
    // Single use: only the request that deletes the key goes on.
    if (!(await this.store.remove(codeKey(h))) || !user) throw expired()
    if (user.status !== 'active') {
      await this.denied(user.id, 'auth.login')
      throw new HttpException(
        {
          code: 'ACCOUNT_LOCKED',
          message: 'Account not active',
          details: [{ path: 'status', code: user.status, message: 'Account not active' }],
        },
        HttpStatus.FORBIDDEN,
      )
    }

    const tokens = await this.db.transaction(async (tx) => {
      await tx.update(patientUsers).set({ lastLoginAt: now }).where(eq(patientUsers.id, user.id))
      await this.audit.record(tx, {
        actor: { kind: 'patientUser', id: user.id, name: user.name, role: 'caregiver' },
        category: 'auth',
        action: 'auth.login',
        outcome: 'ok',
      })
      return this.tokens.startPatientSession(tx, user.id, now)
    })
    const links = await linksOf(this.db, user.id)
    return { ...tokens, linkStatuses: links.map((l) => l.status) }
  }

  private hash = (h: string, code: string) => this.crypto.hashToken(`otp:${h}:${code}`)

  private denied(userId: string, action: string) {
    return this.audit.record(this.db, {
      actor: { kind: 'patientUser', id: userId },
      category: 'auth',
      action,
      outcome: 'denied',
    })
  }
}
