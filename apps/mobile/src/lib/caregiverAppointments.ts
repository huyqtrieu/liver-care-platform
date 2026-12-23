import type { PatientAppointment } from '@liver-care/contracts'
import { type Appointment, videoDeniedMessage } from '@liver-care/core'
import { patientAppointments } from './api/appointments'
import { myRecords } from './api/records'

/** API row in the shape `ApptRow` reads (M4-L9); the contract fields stay on it. */
export type ApiRow = Appointment & Omit<PatientAppointment, 'with' | 'reason'>
export const asRow = (a: PatientAppointment): ApiRow => ({
  ...a,
  with: a.with ?? undefined,
  reason: a.reason ?? undefined,
})

/**
 * Appointments of the caregiver's first active record (home, record hub; M4-L9).
 * shortcut: first record only, the mock record picker still drives the rest of the app; use the selected real record
 * when the picker moves to the API (GAP-28).
 */
export async function firstRecordAppointments(): Promise<Appointment[]> {
  const [r] = (await myRecords()).data
  return r ? (await patientAppointments(r.patientId)).data.map(asRow) : []
}

// The app room is M4-L11; until then "Vào phòng" says so with the way to be seen anyway (HZ-63).
const fallback = videoDeniedMessage(null)
export const ROOM_NOT_READY = `Phòng khám video trên app chưa mở ở bản này. ${fallback.fallback} Số khoa: ${fallback.phone}.`
