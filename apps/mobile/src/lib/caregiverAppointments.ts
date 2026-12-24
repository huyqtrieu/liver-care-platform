import type { PatientAppointment } from '@liver-care/contracts'
import type { Appointment } from '@liver-care/core'
import { patientAppointments } from './api/appointments'
import { myRecords } from './api/records'

/** API row in the shape `ApptRow` reads (M4-L9); the contract fields stay on it. */
export type ApiRow = Appointment & Omit<PatientAppointment, 'with' | 'reason'>
export const asRow = (a: PatientAppointment): ApiRow => ({
  ...a,
  with: a.with ?? undefined,
  reason: a.reason ?? undefined,
})

/** An API error's message is its code (`SERVICE_UNAVAILABLE`), not words for the family. */
export const loadFailed = (): Promise<never> =>
  Promise.reject(new Error('Không tải được lịch hẹn. Kiểm tra kết nối mạng rồi thử lại.'))

/**
 * Appointments of the caregiver's first active record (home, record hub; M4-L9).
 * shortcut: first record only, the mock record picker still drives the rest of the app; use the selected real record
 * when the picker moves to the API (GAP-28).
 */
export async function firstRecordAppointments(): Promise<Appointment[]> {
  const [r] = (await myRecords().catch(loadFailed)).data
  return r ? (await patientAppointments(r.patientId).catch(loadFailed)).data.map(asRow) : []
}
