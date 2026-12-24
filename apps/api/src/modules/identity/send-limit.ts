import { authPolicy } from '@liver-care/core'
import { HttpException, HttpStatus } from '@nestjs/common'
import type { KeyStore } from '../../platform/key-store'

const HOUR = 3_600_000
const RESEND_MS = authPolicy.otpResendSec * 1000

/** One SMS per 60 s and 5 per hour for this key (FR-1005 values); 429 `RATE_LIMITED` with `retryAfter` otherwise. */
export async function takeSendSlot(store: KeyStore, key: string, now: number): Promise<void> {
  // The window and the 60 s gap are read in the same step that adds this send.
  const { others, undo } = await store.addTime(key, now, now - HOUR, 2 * HOUR)
  const last = Math.max(-Infinity, ...others)
  const wait = Math.max(
    last + RESEND_MS - now,
    others.length >= authPolicy.otpMaxSendsPerHour ? Math.min(...others) + HOUR - now : 0,
  )
  if (wait <= 0) return
  await undo()
  throw new HttpException(
    { code: 'RATE_LIMITED', message: 'Too many messages', retryAfter: Math.max(1, Math.ceil(wait / 1000)) },
    HttpStatus.TOO_MANY_REQUESTS,
  )
}
