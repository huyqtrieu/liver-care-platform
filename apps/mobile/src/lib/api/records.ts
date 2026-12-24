import type { MyRecords, PatientDetail, RecordConsentBody } from '@liver-care/contracts'
import type { RequestKind } from '@liver-care/core'
import { api } from './client'

/** M2-L8a/L17: the caregiver's records (active links) and the consent of one record. */
export const myRecords = (kind?: RequestKind) => api<MyRecords>('/v1/me/records', { kind })
export const patientDetail = (patientId: string) => api<PatientDetail>(`/v1/patients/${encodeURIComponent(patientId)}`)
export const consentRecord = (patientId: string, body: RecordConsentBody) =>
  api<void>(`/v1/me/records/${encodeURIComponent(patientId)}/consents`, { body })
