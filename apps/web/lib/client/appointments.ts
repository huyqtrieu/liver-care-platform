import type {
  AppointmentCreateBody,
  AppointmentDetail,
  AppointmentList,
  AppointmentListQuery,
  AppointmentResult,
  AppointmentTransitionBody,
  PatientAppointmentList,
  VideoToken,
  VideoTokenBody,
} from '@liver-care/contracts'
import type { RequestKind } from '@liver-care/core'
import { bff } from './fetch'

/** M4-L8 (FR-601, FR-602, D-12) through the BFF: staff list, one record's list, booking and status changes. */
const query = (q: AppointmentListQuery) =>
  new URLSearchParams(Object.entries(q).flatMap(([k, v]) => (v === undefined ? [] : [[k, String(v)]]))).toString()

export const staffAppointments = (q: AppointmentListQuery, kind?: RequestKind) =>
  bff<AppointmentList>(`/api/v1/appointments?${query(q)}`, { kind })
// shortcut: first 100 appointments of a record (API max page size); add paging when a record holds more.
export const patientAppointments = (patientId: string) =>
  bff<PatientAppointmentList>(`/api/v1/patients/${encodeURIComponent(patientId)}/appointments?pageSize=100`)
export const createAppointment = (body: AppointmentCreateBody) =>
  bff<AppointmentResult>('/api/v1/appointments', { body })
export const transitionAppointment = (id: string, body: AppointmentTransitionBody) =>
  bff<AppointmentResult>(`/api/v1/appointments/${encodeURIComponent(id)}/status`, { body })

/** M4-L10: room header (full name + date of birth, D-38) and the LiveKit token (D-04); the token stays in memory. */
export const appointmentDetail = (id: string) =>
  bff<AppointmentDetail>(`/api/v1/appointments/${encodeURIComponent(id)}`)
export const videoToken = (id: string, body: VideoTokenBody) =>
  bff<VideoToken>(`/api/v1/appointments/${encodeURIComponent(id)}/video-token`, { body })
