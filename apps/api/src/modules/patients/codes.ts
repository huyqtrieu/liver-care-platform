import { eq, inArray } from 'drizzle-orm'
import type { Db } from '../../platform/db'
import { patients } from './schema'

/** Hospital record codes by patient id (no clinical data), for lists of other modules (audit log, M2-L12). */
export async function patientCodes(db: Pick<Db, 'select'>, ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map()
  const rows = await db.select({ id: patients.id, code: patients.code }).from(patients).where(inArray(patients.id, ids))
  return new Map(rows.map((r) => [r.id, r.code]))
}

/**
 * Code, name, date of birth and team by patient id, for a caregiver's own record list (M2-L8a `GET /me/records`) and
 * appointments (M4-L5: the team feeds `can()`, so scope is decided without reading this module's table elsewhere).
 */
export async function patientCards(
  db: Pick<Db, 'select'>,
  ids: string[],
): Promise<Map<string, { code: string; name: string; dob: string; teamId: string }>> {
  if (!ids.length) return new Map()
  const rows = await db
    .select({ id: patients.id, code: patients.code, name: patients.name, dob: patients.dob, teamId: patients.teamId })
    .from(patients)
    .where(inArray(patients.id, ids))
  return new Map(rows.map(({ id, ...card }) => [id, card]))
}

/** Care team of one record, or null when it does not exist: what `can()` needs to scope a patient-bound write. */
export async function patientTeamId(db: Pick<Db, 'select'>, id: string): Promise<string | null> {
  const [row] = await db.select({ teamId: patients.teamId }).from(patients).where(eq(patients.id, id))
  return row?.teamId ?? null
}
