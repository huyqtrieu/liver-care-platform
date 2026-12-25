import type { AccountStatus, Role } from '@liver-care/core'
import { Logger } from '@nestjs/common'
import { and, eq, inArray } from 'drizzle-orm'
import type { FieldCrypto } from '../../platform/crypto'
import type { Db } from '../../platform/db'
import { describeError } from '../../platform/logging'
import { isLocked } from './lockout'
import { patientUsers, staffUsers } from './schema'

const log = new Logger('identity')

/** Display names of staff and caregiver accounts by id, for lists of other modules (audit log, M2-L12). */
export async function accountNames(db: Pick<Db, 'select'>, ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map()
  const [staff, users] = await Promise.all([
    db.select({ id: staffUsers.id, name: staffUsers.name }).from(staffUsers).where(inArray(staffUsers.id, ids)),
    db.select({ id: patientUsers.id, name: patientUsers.name }).from(patientUsers).where(inArray(patientUsers.id, ids)),
  ])
  return new Map([...staff, ...users].map((r) => [r.id, r.name]))
}

/**
 * Name and phone of a caregiver account, for staff acting on that person's danger report (M5 D-17). The caller audits the
 * read. A number that cannot be decrypted is null and logged: the alert must still open (HZ-56).
 */
export async function caregiverContact(
  db: Pick<Db, 'select'>,
  crypto: Pick<FieldCrypto, 'decrypt'>,
  userId: string,
): Promise<{ name: string; phone: string | null } | null> {
  const [row] = await db
    .select({ name: patientUsers.name, phoneEnc: patientUsers.phoneEnc })
    .from(patientUsers)
    .where(eq(patientUsers.id, userId))
  if (!row) return null
  try {
    return { name: row.name, phone: crypto.decrypt(row.phoneEnc, `patient_users.phone_enc:${userId}`) }
  } catch (err) {
    log.error(`patient_users.phone_enc unreadable: ${describeError(err)}`)
    return { name: row.name, phone: null }
  }
}

/**
 * Mobile numbers of staff for the SMS of a danger alert (M5-L19). For the sender's memory only: never into a log, an event
 * or an audit row. Without one the person is left out; null: there is one that cannot be read.
 */
export async function staffPhones(
  db: Pick<Db, 'select'>,
  crypto: Pick<FieldCrypto, 'decrypt'>,
  ids: string[],
): Promise<Map<string, string | null>> {
  const found = new Map<string, string | null>()
  if (!ids.length) return found
  const rows = await db
    .select({ id: staffUsers.id, phoneEnc: staffUsers.phoneEnc })
    .from(staffUsers)
    .where(and(inArray(staffUsers.id, ids), eq(staffUsers.status, 'active')))
  for (const { id, phoneEnc } of rows)
    try {
      if (phoneEnc) found.set(id, crypto.decrypt(phoneEnc, `staff_users.phone_enc:${id}`))
    } catch (err) {
      log.error(`staff_users.phone_enc unreadable: ${describeError(err)}`)
      found.set(id, null)
    }
  return found
}

export type StaffAccount = { id: string; name: string; role: Role; status: AccountStatus; locked: boolean }

/** Staff accounts by id, role or username, with `locked` for an automatic or hard lock at `now` (alerts, M5-L3; HZ-53). */
export async function staffAccounts(
  db: Pick<Db, 'select'>,
  by: { ids: string[] } | { role: 'head' } | { username: string },
  now: Date,
): Promise<StaffAccount[]> {
  if ('ids' in by && !by.ids.length) return []
  const where =
    'ids' in by
      ? inArray(staffUsers.id, by.ids)
      : 'role' in by
        ? eq(staffUsers.role, by.role)
        : eq(staffUsers.username, by.username)
  const rows = await db.select().from(staffUsers).where(where)
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    role: r.role as Role,
    status: r.status as AccountStatus,
    locked: isLocked(r, now),
  }))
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
