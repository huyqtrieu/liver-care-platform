import type {
  AlertDetail,
  AlertList,
  AlertResult,
  AlertSummary,
  ReviewOutcome,
  SymptomQueue,
  SymptomReport,
  SymptomReportDetail,
} from '@liver-care/contracts'
import type { RequestKind } from '@liver-care/core'
import { api } from './client'

const id = encodeURIComponent

/** M5-L9 (FR-1702, FR-205): the same alerts and queue as the web. */
export const alertSummary = (kind?: RequestKind) => api<AlertSummary>('/v1/alerts/summary', { kind })
// shortcut: the 100 most urgent, no paging, as the web.
export const alertsWith = (status: 'open' | 'acknowledged', kind?: RequestKind) =>
  api<AlertList>(`/v1/alerts?status=${status}&pageSize=100`, { kind })
export const reviewQueue = (kind?: RequestKind) => api<SymptomQueue>('/v1/symptom-reports?pageSize=100', { kind })
export const alertDetail = (alertId: string, kind?: RequestKind) =>
  api<AlertDetail>(`/v1/alerts/${id(alertId)}`, { kind })
export const reportDetail = (reportId: string, kind?: RequestKind) =>
  api<SymptomReportDetail>(`/v1/symptom-reports/${id(reportId)}`, { kind })
export const acknowledge = (alertId: string) => api<AlertResult>(`/v1/alerts/${id(alertId)}/ack`, { method: 'POST' })
export const reviewReport = (reportId: string, outcome?: ReviewOutcome) =>
  api<SymptomReport>(`/v1/symptom-reports/${id(reportId)}/review`, { body: { outcome } })
