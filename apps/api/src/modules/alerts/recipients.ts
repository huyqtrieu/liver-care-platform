import { can, type Me } from '@liver-care/core'
import type { Db } from '../../platform/db'
import { loadMe, teamMemberIds } from '../access'
import { type StaffAccount, staffAccounts } from '../identity'
import { patientCards } from '../patients'
import type { ChainLevel, escalationPolicies, Shift } from './schema'

type Policy = Pick<typeof escalationPolicies.$inferSelect, 'chain' | 'rota'>
type Reader = Pick<Db, 'select'>

export const shiftsAt = (rota: Shift[], now: Date): Shift[] =>
  rota.filter((s) => Date.parse(s.from) <= now.getTime() && now.getTime() < Date.parse(s.to))

type Subject = { id: string; teamId: string }
/** `grants`: judged with these instead of the ones the account holds. */
async function mayAck(
  db: Reader,
  account: StaffAccount,
  patient: Subject,
  now: Date,
  grants?: Me['grants'],
): Promise<boolean> {
  if (account.locked) return false
  const access = await loadMe(db, account.id, now)
  const me: Me = { ...account, kind: 'staff', links: [], ...access, grants: grants ?? access.grants }
  return can(me, 'alert:ack', patient, now)
}

/**
 * On duty now, not in the care team, but able to act with an on-call grant until their shift ends (D-23). A grant they
 * already hold does not count: it belongs to another alert, or is break-glass, and ends on its own.
 */
export async function onDutyOutside(
  db: Reader,
  policy: Policy,
  patientId: string,
  now: Date,
): Promise<{ staffId: string; until: Date }[]> {
  const teamId = (await patientCards(db, [patientId])).get(patientId)?.teamId
  if (!teamId) return []
  const shifts = shiftsAt(policy.rota, now)
  const accounts = await staffAccounts(db, { ids: [...new Set(shifts.flatMap((s) => s.staffIds))] }, now)
  const people: { staffId: string; until: Date }[] = []
  for (const account of accounts) {
    const ends = shifts.filter((s) => s.staffIds.includes(account.id)).map((s) => Date.parse(s.to))
    const until = new Date(Math.max(...ends))
    const patient = { id: patientId, teamId }
    const grant = {
      id: '',
      userId: account.id,
      patientId,
      reason: '',
      at: now.toISOString(),
      expiresAt: until.toISOString(),
    }
    if (!(await mayAck(db, account, patient, now, [])) && (await mayAck(db, account, patient, now, [grant])))
      people.push({ staffId: account.id, until })
  }
  return people
}

/**
 * Staff ids who can be reached at each level of the chain at `now`, level 1 first (D-11, D-12; proposal waiting khoa,
 * OQ-097, OQ-104). Looked up each time, so a new team, a lock or a shift change counts at once (HZ-53, HZ-58). Reached
 * = active, not locked, and allowed to acknowledge for this patient: an on-duty doctor who could not open the alert is
 * not a recipient (HZ-44), unless `onCall` (D-23) will give them access at that level.
 */
export async function recipientsByLevel(
  db: Reader,
  policy: Policy,
  patientId: string,
  now: Date,
  onCall: boolean,
): Promise<string[][]> {
  const teamId = (await patientCards(db, [patientId])).get(patientId)?.teamId
  if (!teamId) return policy.chain.map(() => [])
  const candidates: Record<ChainLevel, () => Promise<StaffAccount[]>> = {
    team: async () => {
      const ids = await teamMemberIds(db, teamId)
      return (await staffAccounts(db, { ids }, now)).filter((a) => a.role === 'nurse' || a.role === 'doctor')
    },
    onDuty: () => staffAccounts(db, { ids: [...new Set(shiftsAt(policy.rota, now).flatMap((s) => s.staffIds))] }, now),
    head: () => staffAccounts(db, { role: 'head' }, now),
  }
  const outside = onCall ? (await onDutyOutside(db, policy, patientId, now)).map((p) => p.staffId) : []
  const levels: string[][] = []
  // One after the other: inside a transaction there is a single connection.
  for (const level of policy.chain) {
    const ids: string[] = []
    for (const account of await candidates[level]())
      if (
        (await mayAck(db, account, { id: patientId, teamId }, now)) ||
        (level === 'onDuty' && outside.includes(account.id))
      )
        ids.push(account.id)
    levels.push(ids)
  }
  return levels
}
