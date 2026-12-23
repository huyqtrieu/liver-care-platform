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

export async function teamExists(db: Pick<Db, 'select'>, teamId: string): Promise<boolean> {
  const [row] = await db.select({ id: careTeams.id }).from(careTeams).where(eq(careTeams.id, teamId))
  return !!row
}
