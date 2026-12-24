import type {
  AppointmentCreateBody,
  AppointmentDetail,
  AppointmentResult,
  AppointmentTransitionBody,
  PatientAppointmentList,
  VideoToken,
  VideoTokenBody,
} from '@liver-care/contracts'
import type { RequestKind } from '@liver-care/core'
import { api } from './client'

/** M4-L9 (FR-602, FR-601): the caregiver's appointments on the real API. */
// shortcut: first 100 by time, no paging; page when a record holds more.
export const patientAppointments = (patientId: string, { kind, from }: { kind?: RequestKind; from?: string } = {}) =>
  api<PatientAppointmentList>(
    `/v1/patients/${encodeURIComponent(patientId)}/appointments?pageSize=100${from ? `&from=${encodeURIComponent(from)}` : ''}`,
    { kind },
  )
export const bookAppointment = (body: AppointmentCreateBody) => api<AppointmentResult>('/v1/appointments', { body })
export const transitionAppointment = (id: string, body: AppointmentTransitionBody) =>
  api<AppointmentResult>(`/v1/appointments/${encodeURIComponent(id)}/status`, { body })

/** M4-L11: room header (full name + date of birth, D-38) and the LiveKit token (D-04); the token stays in memory. */
export const appointmentDetail = (id: string) => api<AppointmentDetail>(`/v1/appointments/${encodeURIComponent(id)}`)
export const videoToken = (id: string, body: VideoTokenBody) =>
  api<VideoToken>(`/v1/appointments/${encodeURIComponent(id)}/video-token`, { body })
