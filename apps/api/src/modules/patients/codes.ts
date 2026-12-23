import { inArray } from 'drizzle-orm'
import type { Db } from '../../platform/db'
import { patients } from './schema'

/** Hospital record codes by patient id (no clinical data), for lists of other modules (audit log, M2-L12). */
export async function patientCodes(db: Pick<Db, 'select'>, ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map()
  const rows = await db.select({ id: patients.id, code: patients.code }).from(patients).where(inArray(patients.id, ids))
  return new Map(rows.map((r) => [r.id, r.code]))
}
