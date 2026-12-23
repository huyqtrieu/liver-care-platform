import { inArray } from 'drizzle-orm'
import type { Db } from '../../platform/db'
import { patients } from './schema'

/** Hospital record codes by patient id (no clinical data), for lists of other modules (audit log, M2-L12). */
export async function patientCodes(db: Pick<Db, 'select'>, ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map()
  const rows = await db.select({ id: patients.id, code: patients.code }).from(patients).where(inArray(patients.id, ids))
  return new Map(rows.map((r) => [r.id, r.code]))
}

/** Code, name and date of birth by patient id, for a caregiver's own record list (M2-L8a `GET /me/records`). */
export async function patientCards(
  db: Pick<Db, 'select'>,
  ids: string[],
): Promise<Map<string, { code: string; name: string; dob: string }>> {
  if (!ids.length) return new Map()
  const rows = await db
    .select({ id: patients.id, code: patients.code, name: patients.name, dob: patients.dob })
    .from(patients)
    .where(inArray(patients.id, ids))
  return new Map(rows.map(({ id, ...card }) => [id, card]))
}
