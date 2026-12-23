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

/**
 * Appointments of the caregiver's first active record (home, record hub; M4-L9).
 * shortcut: first record only, the mock record picker still drives the rest of the app; use the selected real record
 * when the picker moves to the API (GAP-28).
 */
export async function firstRecordAppointments(): Promise<Appointment[]> {
  const [r] = (await myRecords()).data
  return r ? (await patientAppointments(r.patientId)).data.map(asRow) : []
}
