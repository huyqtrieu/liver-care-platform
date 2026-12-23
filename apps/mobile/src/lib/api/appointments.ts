import type {
  AppointmentCreateBody,
  AppointmentResult,
  AppointmentTransitionBody,
  PatientAppointmentList,
} from '@liver-care/contracts'
import { api } from './client'

/** M4-L9 (FR-602, FR-601): the caregiver's appointments on the real API. */
// shortcut: first 100 by time, no paging; page when a record holds more.
export const patientAppointments = (patientId: string) =>
  api<PatientAppointmentList>(`/v1/patients/${encodeURIComponent(patientId)}/appointments?pageSize=100`)
export const bookAppointment = (body: AppointmentCreateBody) => api<AppointmentResult>('/v1/appointments', { body })
export const transitionAppointment = (id: string, body: AppointmentTransitionBody) =>
  api<AppointmentResult>(`/v1/appointments/${encodeURIComponent(id)}/status`, { body })
