import type { Perm } from './access'

/*
 * Appointment state machine, SRS 4.1a (M4-L2, D-08). The API decides with it; clients use it to enable buttons.
 * Safety logic (HZ-66): sign-off by CSO + khoa pending (gate before UAT M7).
 */

export type AppointmentStatusValue = 'choXacNhan' | 'daXacNhan' | 'hoanTat' | 'huy'

/**
 * Why a transition is refused. API mapping (L6): `notAllowed`, `beforeAppointment` → 409 INVALID_TRANSITION;
 * `reasonRequired` → 400 VALIDATION_FAILED; `noPermission`, `notBooker`, `pastCancelDeadline` → 403 SCOPE_DENIED.
 */
export type TransitionDenial =
  'notAllowed' | 'noPermission' | 'reasonRequired' | 'beforeAppointment' | 'notBooker' | 'pastCancelDeadline'

export interface AppointmentRules {
  /** Caregiver may cancel `daXacNhan` only while now < at − this. 0 = "trước giờ hẹn" (D-23, chưa duyệt — OQ-030). */
  caregiverCancelLeadMs: number
  /** Only the caregiver who booked may cancel `choXacNhan` (D-22, đề xuất — chờ PO + khoa). */
  caregiverCancelPendingBookerOnly: boolean
}

/** Values not approved yet (OQ-030); the API reads its own config and passes it in. */
export const APPOINTMENT_RULES_UNAPPROVED: AppointmentRules = {
  caregiverCancelLeadMs: 0,
  caregiverCancelPendingBookerOnly: true,
}

export interface TransitionInput {
  /** `null` = creating the appointment. */
  from: AppointmentStatusValue | null
  to: AppointmentStatusValue
  perms: readonly Perm[]
  /** The caller is the caregiver who booked it. */
  isBooker: boolean
  /** Appointment time and now, as ISO strings or epoch ms; compared in UTC. */
  at: string | number
  now: string | number
  reason?: string
  rules?: AppointmentRules
}

export type TransitionResult = { ok: true } | { ok: false; denial: TransitionDenial }

const ms = (t: string | number) => (typeof t === 'number' ? t : Date.parse(t))
const deny = (denial: TransitionDenial): TransitionResult => ({ ok: false, denial })
const OK: TransitionResult = { ok: true }

/** Pairs that exist in SRS 4.1a; everything else (and anything out of `hoanTat`/`huy`) is refused. */
const PAIRS = new Set([
  'null>choXacNhan',
  'choXacNhan>daXacNhan',
  'choXacNhan>huy',
  'daXacNhan>huy',
  'daXacNhan>hoanTat',
])

export function appointmentTransition(input: TransitionInput): TransitionResult {
  const { from, to, perms, isBooker, reason } = input
  const rules = input.rules ?? APPOINTMENT_RULES_UNAPPROVED
  if (!PAIRS.has(`${from}>${to}`)) return deny('notAllowed')
  const staff = perms.includes('appointment:manage')
  const caregiver = !staff && perms.includes('appointment:request')

  if (from === null) return staff || caregiver ? OK : deny('noPermission')
  if (to === 'daXacNhan') return staff ? OK : deny('noPermission')
  if (to === 'hoanTat') {
    if (!staff) return deny('noPermission')
    return ms(input.now) >= ms(input.at) ? OK : deny('beforeAppointment')
  }
  // to === 'huy'
  if (staff) return reason?.trim() ? OK : deny('reasonRequired')
  if (!caregiver) return deny('noPermission')
  if (from === 'choXacNhan') return isBooker || !rules.caregiverCancelPendingBookerOnly ? OK : deny('notBooker')
  return ms(input.now) < ms(input.at) - rules.caregiverCancelLeadMs ? OK : deny('pastCancelDeadline')
}

/** Targets the caller may pick now, for buttons; the server decides again. */
export function allowedTransitions(input: Omit<TransitionInput, 'to' | 'reason'>): AppointmentStatusValue[] {
  const targets: AppointmentStatusValue[] = ['choXacNhan', 'daXacNhan', 'hoanTat', 'huy']
  // A staff cancel needs a reason the user types later, so offer it.
  return targets.filter((to) => appointmentTransition({ ...input, to, reason: 'x' }).ok)
}
