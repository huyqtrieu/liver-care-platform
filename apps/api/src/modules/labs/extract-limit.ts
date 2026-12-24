import { recentStaffActions } from '../../platform/audit'
import type { Db } from '../../platform/db'
import type { KeyStore } from '../../platform/key-store'

const HOUR_MS = 3_600_000
// Audit action of an accepted staff request: the PostgreSQL fallback counts these rows (D14, no new table).
export const EXTRACT_REQUEST_ACTION = 'document.extractRequest'
// A key store that is down may hold calls while it reconnects; past this the request uses PostgreSQL.
const STORE_WAIT_MS = 500
const keyOf = (actorId: string) => `labs:ai-extract:${actorId}`

/** A slot that was taken; `release()` gives it back when the request is refused after all. */
export type Slot = { ok: true; release: () => Promise<void> } | { ok: false; retryAfterMs: number }

const withTimeout = <T>(p: Promise<T>): Promise<T> =>
  Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('key store timeout')), STORE_WAIT_MS).unref()),
  ])

/** Sliding 60-minute window. */
const storeSlot = async (store: KeyStore, actorId: string, now: number, limit: number): Promise<Slot> => {
  const { others, undo: release } = await withTimeout(store.addTime(keyOf(actorId), now, now - HOUR_MS, HOUR_MS))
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
 * FR-407 rate limit (D14): per staff user, `limit` accepted requests per sliding 60 minutes. Key store first; when it
 * errors or does not answer in time, PostgreSQL counts the audit rows instead, so the limit never fails open.
 */
export async function takeExtractSlot(
  store: KeyStore,
  db: Db,
  actorId: string,
  now: number,
  limit: number,
): Promise<Slot> {
  try {
    return await storeSlot(store, actorId, now, limit)
  } catch {
    return pgSlot(db, actorId, now, limit)
  }
}
