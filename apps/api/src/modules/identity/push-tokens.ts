import type { PushRegistration, PushTokenBody } from '@liver-care/contracts'
import type { Me } from '@liver-care/core'
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { and, eq, gt, inArray, lte, ne, or } from 'drizzle-orm'
import { invalid } from '../../common/errors'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { FIELD_CRYPTO, type FieldCrypto } from '../../platform/crypto'
import { DB, type Db, type Tx } from '../../platform/db'
import { PUSH_SENDER, type PushSender } from '../../platform/push'
import { patientSessions, patientUsers, pushTokens, staffSessions, staffUsers } from './schema'

/** FR-1201 (M5-L17a, D-27). The token itself never goes into a log line or an audit row. */
@Injectable()
export class PushTokenService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(FIELD_CRYPTO) private readonly crypto: FieldCrypto,
    @Inject(PUSH_SENDER) private readonly push: PushSender,
  ) {}

  /** Called at each app start: same phone and account → refreshed; another account's phone → now this one's. */
  async register(me: Me, sessionId: string, { token, platform }: PushTokenBody, now: Date): Promise<PushRegistration> {
    if (!this.push.takes(token)) throw invalid('token', 'invalid_format', 'Not a push token')
    // The same for the same phone and session, so an answer that got lost leaves the phone with a key that still works.
    const removeKey = this.crypto.hashToken(`push-remove:${sessionId}:${token}`)
    const owner = me.kind === 'staff' ? { staffId: me.id, userId: null } : { staffId: null, userId: me.id }
    const row = { ...owner, platform, sessionId, removeKeyHash: this.crypto.hashToken(removeKey), seenAt: now }
    await this.db.transaction(async (tx) => {
      // Signed out while this was on its way: held until commit, so the sign-out comes either before or after it.
      const sessions = me.kind === 'staff' ? staffSessions : patientSessions
      const [session] = await tx
        .select({ revokedAt: sessions.revokedAt })
        .from(sessions)
        .where(eq(sessions.id, sessionId))
        .for('update')
      if (!session || session.revokedAt)
        throw new UnauthorizedException({ code: 'AUTH_REQUIRED', message: 'Authentication required' })
      const [before] = await tx.select().from(pushTokens).where(eq(pushTokens.token, token)).for('update')
      // A provider may give an install a new token: the session's old one would only collect errors.
      await tx.delete(pushTokens).where(and(eq(pushTokens.sessionId, sessionId), ne(pushTokens.token, token)))
      await tx
        .insert(pushTokens)
        .values({ token, ...row })
        .onConflictDoUpdate({ target: pushTokens.token, set: row })
      if (before && before.staffId === owner.staffId && before.userId === owner.userId) return
      await this.audit.record(tx, { actor: actorOf(me), category: 'auth', action: 'auth.pushRegister', outcome: 'ok' })
    })
    return { removeKey }
  }

  /** Late sign-out of a phone that had no network; an unknown or replaced key changes nothing. */
  async remove(removeKey: string): Promise<void> {
    await this.db.delete(pushTokens).where(eq(pushTokens.removeKeyHash, this.crypto.hashToken(removeKey)))
  }
}

/**
 * Signed out, or a used refresh token came back (somebody else may hold this session): the phone goes too. Not called
 * when a session reaches its 12 h cap or an automatic lock ends it: wrong passwords typed by a stranger must not
 * silence the person on duty (HZ-53, OQ-078; proposal waiting OQ-100).
 */
export const dropSessionPush = async (tx: Tx | Db, sessionId: string): Promise<void> => {
  await tx.delete(pushTokens).where(eq(pushTokens.sessionId, sessionId))
}

/** Locked or deactivated by an admin, or MFA reset (a lost phone): every phone of that person. */
export const dropStaffPush = async (tx: Tx | Db, staffId: string): Promise<void> => {
  await tx.delete(pushTokens).where(eq(pushTokens.staffId, staffId))
}

/** The provider says the app is gone from that phone (`gone` in platform/push.ts). */
export const dropPushToken = async (db: Tx | Db, id: string): Promise<void> => {
  await db.delete(pushTokens).where(eq(pushTokens.id, id))
}

export const purgePushTokens = async (db: Db, now: Date, maxAgeDays: number): Promise<void> => {
  await db.delete(pushTokens).where(lte(pushTokens.seenAt, oldest(now, maxAgeDays)))
}
const oldest = (now: Date, days: number) => new Date(now.getTime() - days * 86_400_000)

export type PushDevice = { id: string; token: string }

/** Phones per account id, of active accounts only, whatever happened to the account's sessions since. */
export async function pushTokensOf(
  db: Pick<Db, 'select'>,
  accountIds: string[],
  now: Date,
  maxAgeDays: number,
): Promise<Map<string, PushDevice[]>> {
  const found = new Map<string, PushDevice[]>()
  if (!accountIds.length) return found
  const rows = await db
    .select({ id: pushTokens.id, token: pushTokens.token, staffId: pushTokens.staffId, userId: pushTokens.userId })
    .from(pushTokens)
    .leftJoin(staffUsers, eq(staffUsers.id, pushTokens.staffId))
    .leftJoin(patientUsers, eq(patientUsers.id, pushTokens.userId))
    .where(
      and(
        or(inArray(pushTokens.staffId, accountIds), inArray(pushTokens.userId, accountIds)),
        or(eq(staffUsers.status, 'active'), eq(patientUsers.status, 'active')),
        gt(pushTokens.seenAt, oldest(now, maxAgeDays)),
      ),
    )
  for (const { id, token, staffId, userId } of rows) {
    const owner = staffId ?? userId ?? ''
    found.set(owner, [...(found.get(owner) ?? []), { id, token }])
  }
  return found
}
