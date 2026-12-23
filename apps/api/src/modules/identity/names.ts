import { and, eq, inArray } from 'drizzle-orm'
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

/** Of `ids`, the nurses and doctors whose account is `active` (M2-L11, HZ-58): locked, invited, deactivated do not count. */
export async function activeClinicalStaff(db: Pick<Db, 'select'>, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set()
  const rows = await db
    .select({ id: staffUsers.id })
    .from(staffUsers)
    .where(
      and(inArray(staffUsers.id, ids), eq(staffUsers.status, 'active'), inArray(staffUsers.role, ['nurse', 'doctor'])),
    )
  return new Set(rows.map((r) => r.id))
}
