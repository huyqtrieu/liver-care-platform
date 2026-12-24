import {
  type CreateSymptomReportBody,
  type SymptomReport,
  type SymptomReportList,
  symptomReportSchema,
} from '@liver-care/contracts'
import type { RequestKind } from '@liver-care/core'
import { ApiError, api } from './client'

const path = (patientId: string) => `/v1/patients/${encodeURIComponent(patientId)}/symptoms`

/** M5-L10b (FR-201): the same key with the same body is stored once (D-06). */
export async function sendReport(
  patientId: string,
  key: string,
  body: CreateSymptomReportBody,
): Promise<SymptomReport> {
  const answer = await api<unknown>(path(patientId), { body, headers: { 'idempotency-key': key } })
  const report = symptomReportSchema.safeParse(answer)
  // A 200 from something in between (a proxy page) says nothing about the report: "chưa rõ", never "đã gửi".
  if (!report.success) throw new ApiError(0)
  return report.data
}
export const latestReports = (patientId: string, kind?: RequestKind) =>
  api<SymptomReportList>(`${path(patientId)}?pageSize=3`, { kind })
/** Enough to still find a danger report under many later mild ones (HZ-24). */
// shortcut: 100 is the most one page gives; page on if a family ever sends more while a danger report waits.
export const recentReports = (patientId: string) =>
  api<SymptomReportList>(`${path(patientId)}?pageSize=100`, { kind: 'polling' })
