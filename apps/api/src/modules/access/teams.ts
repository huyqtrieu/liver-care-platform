import { asc, eq } from 'drizzle-orm'
import type { Db } from '../../platform/db'
import { careTeams, teamMembers } from './schema'

/** Every care team with its member staff ids (any role, any status), oldest team first. */
export async function teamRoster(db: Pick<Db, 'select'>): Promise<{ id: string; name: string; staffIds: string[] }[]> {
  const [teams, members] = await Promise.all([
    db
      .select({ id: careTeams.id, name: careTeams.name })
      .from(careTeams)
      .orderBy(asc(careTeams.createdAt), asc(careTeams.id)),
    db.select().from(teamMembers),
  ])
  return teams.map((t) => ({ ...t, staffIds: members.filter((m) => m.teamId === t.id).map((m) => m.staffId) }))
}

/** Staff ids of one care team, any role and status. */
export async function teamMemberIds(db: Pick<Db, 'select'>, teamId: string): Promise<string[]> {
  const rows = await db.select({ id: teamMembers.staffId }).from(teamMembers).where(eq(teamMembers.teamId, teamId))
  return rows.map((r) => r.id)
}

export async function teamExists(db: Pick<Db, 'select'>, teamId: string): Promise<boolean> {
  const [row] = await db.select({ id: careTeams.id }).from(careTeams).where(eq(careTeams.id, teamId))
  return !!row
}
