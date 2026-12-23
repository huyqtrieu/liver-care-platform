import type { CareTeamList, PatientCreateBody, PatientDetail, PatientImportResult } from '@liver-care/contracts'
import { bff } from './fetch'

/** FR-109 (M2-L16) through the BFF. */
export const careTeams = () => bff<CareTeamList>('/api/v1/care-teams')
export const createPatient = (body: PatientCreateBody) => bff<PatientDetail>('/api/v1/patients', { body })
export const importPatients = (csv: string) => bff<PatientImportResult>('/api/v1/patients/import', { body: { csv } })
