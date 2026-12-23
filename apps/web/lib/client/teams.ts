import type { PatientTeamBody, PatientTeamResult, TeamCoverage, UncoveredPatients } from '@liver-care/contracts'
import { bff } from './fetch'

/** M2-L11 (FR-902, HZ-58) through the BFF. */
export const teamCoverage = () => bff<TeamCoverage>('/api/v1/reports/team-coverage')
export const uncoveredPatients = () => bff<UncoveredPatients>('/api/v1/reports/uncovered-patients')
export const assignTeam = (patientId: string, body: PatientTeamBody) =>
  bff<PatientTeamResult>(`/api/v1/patients/${encodeURIComponent(patientId)}/team`, { method: 'PATCH', body })
