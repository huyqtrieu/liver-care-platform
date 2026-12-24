import type {
  AlertDetail,
  AlertList,
  AlertResult,
  AlertSummary,
  ReviewOutcome,
  SymptomQueue,
  SymptomReport,
  SymptomReportDetail,
  SymptomReportList,
} from '@liver-care/contracts'
import type { RequestKind } from '@liver-care/core'
import { bff } from './fetch'

const id = encodeURIComponent

/** M5-L8 (FR-205, FR-1207) through the BFF: danger alerts, the review queue and what staff do with them. */
export const alertSummary = (kind?: RequestKind) => bff<AlertSummary>('/api/v1/alerts/summary', { kind })
// shortcut: the 100 most urgent, no paging; add pages when a ward has more waiting at once.
export const openAlerts = (kind?: RequestKind) => bff<AlertList>('/api/v1/alerts?status=open&pageSize=100', { kind })
export const takenAlerts = (kind?: RequestKind) =>
  bff<AlertList>('/api/v1/alerts?status=acknowledged&pageSize=100', { kind })
export const reviewQueue = (kind?: RequestKind) => bff<SymptomQueue>('/api/v1/symptom-reports?pageSize=100', { kind })
export const alertDetail = (alertId: string, kind?: RequestKind) =>
  bff<AlertDetail>(`/api/v1/alerts/${id(alertId)}`, { kind })
export const reportDetail = (reportId: string, kind?: RequestKind) =>
  bff<SymptomReportDetail>(`/api/v1/symptom-reports/${id(reportId)}`, { kind })
export const reportHistory = (patientId: string) =>
  bff<SymptomReportList>(`/api/v1/patients/${id(patientId)}/symptoms?pageSize=100`)
export const acknowledge = (alertId: string) =>
  bff<AlertResult>(`/api/v1/alerts/${id(alertId)}/ack`, { method: 'POST' })
export const reviewReport = (reportId: string, outcome?: ReviewOutcome) =>
  bff<SymptomReport>(`/api/v1/symptom-reports/${id(reportId)}/review`, { body: { outcome } })
