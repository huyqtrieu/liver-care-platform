const EVERY_MS = 15 * 60_000
const last = new Map<string, number>()

/**
 * Polling is audited at most every 15 minutes per person and list (NFR-012): the header that says "polling" comes from
 * the client, so it may thin the trail but never switch it off. Proposal, waiting CNTT BV.
 */
// shortcut: per process and in memory, so two API instances write two rows; move to the database if that matters.
export function auditThisView(passive: boolean, actorId: string, action: string, now: Date): boolean {
  const key = `${actorId}:${action}`
  if (passive && now.getTime() - (last.get(key) ?? Number.NEGATIVE_INFINITY) < EVERY_MS) return false
  last.set(key, now.getTime())
  return true
}
