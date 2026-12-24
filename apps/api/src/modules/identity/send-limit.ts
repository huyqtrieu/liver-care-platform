import { randomUUID } from 'node:crypto'
import { authPolicy } from '@liver-care/core'
import { HttpException, HttpStatus } from '@nestjs/common'
import type Redis from 'ioredis'

const HOUR = 3_600_000
const RESEND_MS = authPolicy.otpResendSec * 1000

/** One SMS per 60 s and 5 per hour for this key (FR-1005 values); 429 `RATE_LIMITED` with `retryAfter` otherwise. */
export async function takeSendSlot(redis: Redis, key: string, now: number): Promise<void> {
  // One send = one sorted-set member; the window and the 60 s gap are read in the same MULTI that adds it.
  const member = randomUUID()
  const res = await redis
    .multi()
    .zremrangebyscore(key, 0, now - HOUR)
    .zadd(key, now, member)
    .zrange(key, 0, -1, 'WITHSCORES')
    // Real-time expiry of the key; decisions use the stored times against platform/clock.
    .pexpire(key, 2 * HOUR)
    .exec()
  const flat = (res?.[2]?.[1] as string[] | undefined) ?? []
  const others = flat.flatMap((v, i) => (i % 2 === 0 && v !== member ? [Number(flat[i + 1])] : []))
  const last = Math.max(-Infinity, ...others)
  const wait = Math.max(
    last + RESEND_MS - now,
    others.length >= authPolicy.otpMaxSendsPerHour ? Math.min(...others) + HOUR - now : 0,
  )
  if (wait <= 0) return
  await redis.zrem(key, member)
  throw new HttpException(
    { code: 'RATE_LIMITED', message: 'Too many messages', retryAfter: Math.max(1, Math.ceil(wait / 1000)) },
    HttpStatus.TOO_MANY_REQUESTS,
  )
}
