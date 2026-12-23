import { staffTeamsApprovedEvent } from '@liver-care/contracts/events'
import { eq, sql } from 'drizzle-orm'
import type { Consumer } from '../../platform/subscribe'
import { staffTeamVersions, teamMembers } from './schema'

/**
 * FR-902 (M2-L15a): the head approved a staff member's teams; `team_members` gets exactly that set. The row lock on
 * the staff member's version makes a late, older approval a no-op. Scope follows on the next request (HZ-58).
 */
export const applyStaffTeams: Consumer = {
  name: 'access.applyStaffTeams',
  type: 'identity.staffTeamsApproved.v1',
  schema: staffTeamsApprovedEvent,
  async handle(event, tx) {
    const { staffId, teamIds } = staffTeamsApprovedEvent.parse(event).payload
    const [current] = await tx
      .select({ version: staffTeamVersions.version })
      .from(staffTeamVersions)
      .where(eq(staffTeamVersions.staffId, staffId))
      .for('update')
    if (current && current.version >= event.aggregateVersion) return
    await tx.delete(teamMembers).where(eq(teamMembers.staffId, staffId))
    if (teamIds.length) await tx.insert(teamMembers).values(teamIds.map((teamId) => ({ teamId, staffId })))
    await tx
      .insert(staffTeamVersions)
      .values({ staffId, version: event.aggregateVersion })
      .onConflictDoUpdate({ target: staffTeamVersions.staffId, set: { version: sql`excluded.version` } })
  },
}
