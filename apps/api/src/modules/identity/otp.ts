import { randomInt, randomUUID, timingSafeEqual } from 'node:crypto'
import type { OtpSent, PatientSignIn } from '@liver-care/contracts'
import { authPolicy } from '@liver-care/core'
import { HttpException, HttpStatus, Inject, Injectable, Logger } from '@nestjs/common'
import { eq } from 'drizzle-orm'
import type Redis from 'ioredis'
import { AUDIT, type Audit } from '../../platform/audit'
import { clock } from '../../platform/clock'
import { FIELD_CRYPTO, type FieldCrypto } from '../../platform/crypto'
import { DB, type Db } from '../../platform/db'
import { REDIS } from '../../platform/redis'
import { SMS_SENDER, type SmsSender } from '../../platform/sms'
import { linksOf } from '../access'
import { patientUsers } from './schema'
import { TokenService } from './tokens'

const HOUR = 3_600_000
const TTL_MS = authPolicy.otpTtlSec * 1000
const RESEND_MS = authPolicy.otpResendSec * 1000
// Real-time expiry of the Valkey keys; decisions use the stored times against platform/clock.
const KEY_TTL_MS = 2 * HOUR
const codeKey = (h: string) => `auth:otp:${h}`
const sendsKey = (h: string) => `auth:otp-sends:${h}`

/** 0xxx, 84xxx, +84xxx and spaces/dots all become 0xxxxxxxxx (same rule as the prototype); anything else is null. */
export const normPhone = (phone: string): string | null => {
  const d = phone.replace(/[\s.()-]/g, '').replace(/^\+/, '')
  if (!/^\d+$/.test(d)) return null
  const local = d.startsWith('84') && d.length === 11 ? `0${d.slice(2)}` : d
  return /^0\d{9}$/.test(local) ? local : null
}

const badPhone = () =>
  new HttpException(
    {
      code: 'VALIDATION_FAILED',
      message: 'Invalid phone number',
      details: [{ path: 'phone', code: 'invalid', message: 'Invalid phone number' }],
    },
    HttpStatus.BAD_REQUEST,
  )
const limited = (retryAfterMs: number) =>
  new HttpException(
    { code: 'RATE_LIMITED', message: 'Too many codes', retryAfter: Math.max(1, Math.ceil(retryAfterMs / 1000)) },
    HttpStatus.TOO_MANY_REQUESTS,
  )
const expired = () => new HttpException({ code: 'OTP_EXPIRED', message: 'Code expired' }, HttpStatus.BAD_REQUEST)
const mismatch = () =>
  new HttpException(
    {
      code: 'VALIDATION_FAILED',
      message: 'Wrong code',
      details: [{ path: 'code', code: 'mismatch', message: 'Wrong code' }],
    },
    HttpStatus.BAD_REQUEST,
  )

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
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(FIELD_CRYPTO) private readonly crypto: FieldCrypto,
    @Inject(SMS_SENDER) private readonly sms: SmsSender,
    private readonly tokens: TokenService,
  ) {}

  async send(phone: string): Promise<OtpSent> {
    const local = normPhone(phone)
    if (!local) throw badPhone()
    const h = this.crypto.phoneHmac(local)
    const now = clock.now().getTime()

    // One send = one sorted-set member; the window and the 60 s gap are read in the same MULTI that adds it.
    const member = randomUUID()
    const res = await this.redis
      .multi()
      .zremrangebyscore(sendsKey(h), 0, now - HOUR)
      .zadd(sendsKey(h), now, member)
      .zrange(sendsKey(h), 0, -1, 'WITHSCORES')
      .pexpire(sendsKey(h), KEY_TTL_MS)
      .exec()
    const flat = (res?.[2]?.[1] as string[] | undefined) ?? []
    const others = flat.flatMap((v, i) => (i % 2 === 0 && v !== member ? [Number(flat[i + 1])] : []))
    const last = Math.max(-Infinity, ...others)
    const wait = Math.max(
      last + RESEND_MS - now,
      others.length >= authPolicy.otpMaxSendsPerHour ? Math.min(...others) + HOUR - now : 0,
    )
    if (wait > 0) {
      await this.redis.zrem(sendsKey(h), member)
      throw limited(wait)
    }

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
    await this.redis
      .multi()
      .del(codeKey(h))
      .hset(codeKey(h), { hash: this.hash(h, code), issuedAt: String(now), tries: '0' })
      .pexpire(codeKey(h), KEY_TTL_MS)
      .exec()
    const [user] = await this.db.select({ id: patientUsers.id }).from(patientUsers).where(eq(patientUsers.phoneHmac, h))
    if (user) {
      try {
        // No diacritics: one GSM-7 segment on every handset and gateway.
        await this.sms.send(local, `Ma dang nhap Ghep Gan: ${code}. Het han sau ${authPolicy.otpTtlSec / 60} phut.`)
      } catch (e) {
        // Same answer either way (no enumeration); the failure shows in logs without the number or the code.
        this.log.error({ err: (e as Error).name }, 'SMS provider failed')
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
    const stored = await this.redis.hgetall(codeKey(h))
    if (!stored.hash || now.getTime() - Number(stored.issuedAt) >= TTL_MS) {
      await this.redis.del(codeKey(h))
      throw expired()
    }
    // Counted before the comparison, so parallel guesses cannot pass the limit.
    const tries = await this.redis.hincrby(codeKey(h), 'tries', 1)
    if (tries > authPolicy.otpFailVoid) {
      await this.redis.del(codeKey(h))
      throw expired()
    }
    const [user] = await this.db.select().from(patientUsers).where(eq(patientUsers.phoneHmac, h))
    const right = timingSafeEqual(Buffer.from(this.hash(h, code)), Buffer.from(stored.hash))
    if (!right) {
      if (tries >= authPolicy.otpFailVoid) await this.redis.del(codeKey(h))
      if (user) await this.denied(user.id, 'auth.otpFailed')
      throw tries >= authPolicy.otpFailVoid ? expired() : mismatch()
    }
    // Single use: only the request that deletes the key goes on.
    if (!(await this.redis.del(codeKey(h))) || !user) throw expired()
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
