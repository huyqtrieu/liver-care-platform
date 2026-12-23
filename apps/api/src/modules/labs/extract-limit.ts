import { randomUUID } from 'node:crypto'
import type Redis from 'ioredis'
import { recentStaffActions } from '../../platform/audit'
import type { Db } from '../../platform/db'

const HOUR_MS = 3_600_000
// Audit action of an accepted staff request: the PostgreSQL fallback counts these rows (D14, no new table).
export const EXTRACT_REQUEST_ACTION = 'document.extractRequest'
// A down Valkey makes ioredis queue commands while it reconnects; past this the request uses PostgreSQL.
const VALKEY_WAIT_MS = 500
const keyOf = (actorId: string) => `labs:ai-extract:${actorId}`

/** A slot that was taken; `release()` gives it back when the request is refused after all. */
export type Slot = { ok: true; release: () => Promise<void> } | { ok: false; retryAfterMs: number }

const withTimeout = <T>(p: Promise<T>): Promise<T> =>
  Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('valkey timeout')), VALKEY_WAIT_MS).unref()),
  ])

/** Sliding 60-minute window on a sorted set, the otp.ts pattern: trim, add, read and expire in one MULTI. */
const valkeySlot = async (redis: Redis, actorId: string, now: number, limit: number): Promise<Slot> => {
  const key = keyOf(actorId)
  const member = randomUUID()
  const res = await withTimeout(
    redis
      .multi()
      .zremrangebyscore(key, 0, now - HOUR_MS)
      .zadd(key, now, member)
      .zrange(key, 0, -1, 'WITHSCORES')
      .pexpire(key, HOUR_MS)
      .exec(),
  )
  if (!res || res.some(([err]) => err)) throw new Error('valkey multi failed')
  const flat = (res[2][1] as string[] | undefined) ?? []
  const others = flat.flatMap((v, i) => (i % 2 === 0 && v !== member ? [Number(flat[i + 1])] : []))
  const release = async () => {
    await redis.zrem(key, member)
  }
  if (others.length < limit) return { ok: true, release }
  await release()
  return { ok: false, retryAfterMs: Math.min(...others) + HOUR_MS - now }
}

/** D14 fallback: accepted requests of this user in the last 60 minutes, from their audit rows (system jobs excluded). */
async function pgSlot(db: Db, actorId: string, now: number, limit: number): Promise<Slot> {
  const { n, oldest } = await recentStaffActions(db, actorId, EXTRACT_REQUEST_ACTION, new Date(now - HOUR_MS))
  // The audit row of this request is the slot: a refused request writes none, so nothing to release.
  if (n < limit || !oldest) return { ok: true, release: async () => {} }
  return { ok: false, retryAfterMs: oldest.getTime() + HOUR_MS - now }
}

/**
 * FR-407 rate limit (D14): per staff user, `limit` accepted requests per sliding 60 minutes. Valkey first; when Valkey
 * errors or does not answer in time, PostgreSQL counts the audit rows instead, so the limit never fails open.
 */
export async function takeExtractSlot(
  redis: Redis,
  db: Db,
  actorId: string,
  now: number,
  limit: number,
): Promise<Slot> {
  try {
    return await valkeySlot(redis, actorId, now, limit)
  } catch {
    return pgSlot(db, actorId, now, limit)
  }
}
