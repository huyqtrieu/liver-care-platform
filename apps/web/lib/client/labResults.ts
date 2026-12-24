import type { LabResult, LabResultList, ManualLabEntryBody, PendingLabResultList } from '@liver-care/contracts'
import { bff } from './fetch'

/** FR-408 manual entry and second-person approval (M3.14) through the BFF. */
export const createLabResult = (patientId: string, body: ManualLabEntryBody) =>
  bff<LabResult>(`/api/v1/patients/${patientId}/lab-results`, { body })
// shortcut: first 50 values only, newest sample first from the API; add paging when a record holds more.
export const patientLabResults = (patientId: string, status: 'approved' | 'pending') =>
  bff<LabResultList>(`/api/v1/patients/${patientId}/lab-results?status=${status}&pageSize=50`)
export const pendingLabResults = () => bff<PendingLabResultList>('/api/v1/lab-results/pending?pageSize=50')
export const approveLabResult = (id: string, version: number) =>
  bff<LabResult>(`/api/v1/lab-results/${id}/approve`, { body: { version } })
