import type { TeamCoverage, UncoveredPatients } from '@liver-care/contracts'
import type { Me } from '@liver-care/core'
import { Inject, Injectable } from '@nestjs/common'
import { asc, count, inArray } from 'drizzle-orm'
import { AUDIT, type Audit } from '../../platform/audit'
import { DB, type Db } from '../../platform/db'
import { teamRoster } from '../access'
import { activeClinicalStaff } from '../identity'
import { patients } from './schema'

/**
 * M2-L11: measure proposed for HZ-58, beyond SRS FR-902/FR-905 (owner decision 2026-12-22 — pending PO + CSO): a team
 * whose nurses and doctors are all no longer `active` leaves its patients with nobody who can open them.
 */
@Injectable()
export class ReportsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
  ) {}

  private async coverage() {
    const teams = await teamRoster(this.db)
    const active = await activeClinicalStaff(this.db, [...new Set(teams.flatMap((t) => t.staffIds))])
    return teams.map((t) => ({ ...t, activeClinicalStaff: t.staffIds.filter((id) => active.has(id)).length }))
  }

  /** Counts only (no patient data): head and admin (`report:view`). */
  async teamCoverage(): Promise<TeamCoverage> {
    const [teams, counts] = await Promise.all([
      this.coverage(),
      this.db.select({ teamId: patients.teamId, n: count() }).from(patients).groupBy(patients.teamId),
    ])
    return {
      data: teams.map((t) => ({
        teamId: t.id,
        teamName: t.name,
        activeClinicalStaff: t.activeClinicalStaff,
        patientCount: counts.find((c) => c.teamId === t.id)?.n ?? 0,
      })),
    }
  }

  /** Patients of uncovered teams, for the head to move (`patient:assign`). Lists names, so the read is audited. */
  async uncoveredPatients(me: Me): Promise<UncoveredPatients> {
    const uncovered = (await this.coverage()).filter((t) => t.activeClinicalStaff === 0)
    const rows = uncovered.length
      ? await this.db
          .select({
            id: patients.id,
            code: patients.code,
            name: patients.name,
            version: patients.version,
            teamId: patients.teamId,
          })
          .from(patients)
          .where(
            inArray(
              patients.teamId,
              uncovered.map((t) => t.id),
            ),
          )
          .orderBy(asc(patients.code))
      : []
    await this.audit.record(this.db, {
      actor: { kind: 'staff', id: me.id, name: me.name, role: me.role },
      category: 'view',
      action: 'report.uncoveredPatients',
      outcome: 'ok',
      detail: { count: rows.length },
    })
    return {
      data: uncovered.map((t) => ({
        teamId: t.id,
        teamName: t.name,
        patients: rows.filter((r) => r.teamId === t.id).map(({ teamId: _, ...p }) => p),
      })),
    }
  }
}
