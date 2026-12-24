import type { CreateSymptomReportBody, SymptomReport, SymptomReportList } from '@liver-care/contracts'
import type { RequestKind } from '@liver-care/core'
import { api } from './client'

const path = (patientId: string) => `/v1/patients/${encodeURIComponent(patientId)}/symptoms`

/** M5-L10b (FR-201): the same key with the same body is stored once (D-06). */
export const sendReport = (patientId: string, key: string, body: CreateSymptomReportBody) =>
  api<SymptomReport>(path(patientId), { body, headers: { 'idempotency-key': key } })
export const latestReports = (patientId: string, kind?: RequestKind) =>
  api<SymptomReportList>(`${path(patientId)}?pageSize=3`, { kind })
