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

/**
 * Staff ids who can be reached at each level of the chain at `now`, level 1 first (D-11, D-12; proposal waiting khoa,
 * OQ-097, OQ-104). Looked up each time, so a new team, a lock or a shift change counts at once (HZ-53, HZ-58). Reached
 * = active, not locked, and allowed to acknowledge for this patient: an on-duty doctor who could not open the alert is
 * not a recipient (HZ-44).
 */
export async function recipientsByLevel(db: Reader, policy: Policy, patientId: string, now: Date): Promise<string[][]> {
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
  const reachable = async (account: StaffAccount) => {
    if (account.locked) return false
    const me: Me = { ...account, kind: 'staff', links: [], ...(await loadMe(db, account.id, now)) }
    return can(me, 'alert:ack', { id: patientId, teamId }, now)
  }
  const levels: string[][] = []
  // One after the other: inside a transaction there is a single connection.
  for (const level of policy.chain) {
    const ids: string[] = []
    for (const account of await candidates[level]()) if (await reachable(account)) ids.push(account.id)
    levels.push(ids)
  }
  return levels
}
