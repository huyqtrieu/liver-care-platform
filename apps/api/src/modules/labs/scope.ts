import { can, type Me, type Perm } from '@liver-care/core'
import { ForbiddenException } from '@nestjs/common'
import { type Audit, actorOf } from '../../platform/audit'
import type { Db } from '../../platform/db'
import { patientTeamId } from '../patients'

type Refusal = { category: 'view' | 'edit' | 'document'; action: string; patientId?: string; targetId?: string }

export const outOfScope = () => new ForbiddenException({ code: 'SCOPE_DENIED', message: 'Out of scope' })

export const auditDenied = (db: Db, audit: Audit, me: Me, refusal: Refusal): Promise<void> =>
  audit.record(db, { actor: actorOf(me), outcome: 'denied', ...refusal })

/** 403 + `denied` audit unless `me` holds `perm` on the patient. A missing patient (or row, `undefined`) answers the
 * same as an out-of-scope one, so a record's existence never leaks; its id is not written to the audit row. */
export async function assertCan(
  db: Db,
  audit: Audit,
  me: Me,
  now: Date,
  perm: Perm,
  { patientId, ...refusal }: Refusal,
): Promise<void> {
  const teamId = patientId ? await patientTeamId(db, patientId) : undefined
  if (patientId && teamId && can(me, perm, { id: patientId, teamId }, now)) return
  await auditDenied(db, audit, me, { ...refusal, patientId: teamId ? patientId : undefined })
  throw outOfScope()
}
