/*
 * Caregiver app room (M4-L11; FR-1301; D-30, D-35; HZ-63): while no department staff is in the room the app says
 * "bác sĩ chưa vào", and after a configured wait shows the in-person/phone fallback. Safety logic: sign-off by CSO +
 * khoa pending (gate before UAT M7).
 */

const MIN = 60_000

export interface DoctorWaitConfig {
  /** Time alone in the room before the fallback shows (D-30: giá trị tạm, chưa duyệt — chờ khoa). */
  fallbackAfterMs: number
}

/** Not approved (D-30); the app passes its own value when khoa decides. */
export const DOCTOR_WAIT_UNAPPROVED: DoctorWaitConfig = { fallbackAfterMs: 5 * MIN }

const STAFF_ROLES = new Set(['doctor', 'nurse', 'head'])

/** Department staff by the role the server signed into the token (D-21, D-35); a caregiver or unknown role is not. */
export const isStaffParticipant = (attributes: Readonly<Record<string, string>> = {}) =>
  Object.hasOwn(attributes, 'role') && STAFF_ROLES.has(attributes.role)

export type DoctorWait = { state: 'withStaff' } | { state: 'waiting'; waitedMs: number; showFallback: boolean }

/**
 * `aloneSince`: when the caregiver was last in the room without staff (joined, or staff left); `staffIn`: a staff
 * participant is in the room now. The fallback shows from exactly `fallbackAfterMs` on.
 */
export function doctorWait(input: {
  aloneSince: number
  now: number
  staffIn: boolean
  config?: DoctorWaitConfig
}): DoctorWait {
  if (input.staffIn) return { state: 'withStaff' }
  const waitedMs = Math.max(0, input.now - input.aloneSince)
  const { fallbackAfterMs } = input.config ?? DOCTOR_WAIT_UNAPPROVED
  return { state: 'waiting', waitedMs, showFallback: waitedMs >= fallbackAfterMs }
}
