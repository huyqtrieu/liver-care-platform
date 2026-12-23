import { inArray } from 'drizzle-orm'
import type { Db } from '../../platform/db'
import { patientUsers, staffUsers } from './schema'

/** Display names of staff and caregiver accounts by id, for lists of other modules (audit log, M2-L12). */
export async function accountNames(db: Pick<Db, 'select'>, ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map()
  const [staff, users] = await Promise.all([
    db.select({ id: staffUsers.id, name: staffUsers.name }).from(staffUsers).where(inArray(staffUsers.id, ids)),
    db.select({ id: patientUsers.id, name: patientUsers.name }).from(patientUsers).where(inArray(patientUsers.id, ids)),
  ])
  return new Map([...staff, ...users].map((r) => [r.id, r.name]))
}
