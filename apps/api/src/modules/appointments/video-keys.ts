import { randomBytes } from 'node:crypto'
import { lte, sql } from 'drizzle-orm'
import type { FieldCrypto } from '../../platform/crypto'
import type { Db, Tx } from '../../platform/db'
import { videoE2eeKeys } from './schema'

// ADR-018 proposal (D-18, waiting OQ-029): the plain key goes only to the token response's `e2ee.key`.
const context = (appointmentId: string) => `video_e2ee_keys.key_enc:${appointmentId}`

/**
 * Shared room key (32 random bytes, base64url) of one appointment. The first token in the window creates it; later
 * tokens get the same key. `expiresAt` is the last moment any token of the appointment may live, so a short token TTL
 * never changes the key during a call. A key past `expiresAt` is never handed out
 * again: one atomic upsert replaces it, so two participants joining at once still get one key.
 */
export async function videoRoomKey(
  tx: Tx,
  crypto: FieldCrypto,
  appointmentId: string,
  now: Date,
  expiresAt: Date,
): Promise<string> {
  const fresh = crypto.encrypt(randomBytes(32).toString('base64url'), context(appointmentId))
  const expired = sql`${videoE2eeKeys.expiresAt} <= ${now.toISOString()}::timestamptz`
  const [row] = await tx
    .insert(videoE2eeKeys)
    .values({ appointmentId, keyEnc: fresh, expiresAt })
    .onConflictDoUpdate({
      target: videoE2eeKeys.appointmentId,
      set: {
        keyEnc: sql`case when ${expired} then excluded.key_enc else ${videoE2eeKeys.keyEnc} end`,
        expiresAt: sql`case when ${expired} then excluded.expires_at else greatest(${videoE2eeKeys.expiresAt}, excluded.expires_at) end`,
      },
    })
    .returning({ keyEnc: videoE2eeKeys.keyEnc })
  return crypto.decrypt(row.keyEnc, context(appointmentId))
}

/** D-18 destroy step, run by the worker: keys whose last token has expired. Returns how many were deleted. */
export async function purgeVideoRoomKeys(db: Db, now: Date): Promise<number> {
  const gone = await db
    .delete(videoE2eeKeys)
    .where(lte(videoE2eeKeys.expiresAt, now))
    .returning({ id: videoE2eeKeys.appointmentId })
  return gone.length
}
