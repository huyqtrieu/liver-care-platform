import type { Me, Patient, Role } from './types'

/*
 * Roles, permissions and patient scope.
 * Hiding UI is not a security control: the mock runs can() inside every api function.
 * [backend] must run the same check on every request, with the scope in the DB query itself.
 */

export const PERMS = [
  'record:read',
  'note:read',
  'record:edit',
  'profile:edit',
  'patient:assign',
  'patient:create',
  'symptom:report',
  'symptom:review',
  'med:log',
  'med:prescribe',
  'document:upload',
  'document:approve',
  'assessment:write',
  'transplant:edit',
  'appointment:request',
  'appointment:manage',
  'message:send',
  'video:join',
  'consult:request',
  'link:manage',
  'consent:manage',
  // GAP-21 (M2-L7): staff only RECORD the data subject's decision, papers checked (NFR-072). SRS 6.7 change proposed,
  // pending BA (owner decision 2026-12-23 to implement first); legal confirms the scope.
  'link:record',
  'consent:record',
  'access:breakGlass',
  'access:review',
  'alert:ack',
  'ruleset:approve',
  'staff:approve',
  'report:view',
  'report:export',
  'user:read',
  'user:manage',
  'account:manage',
  'team:manage',
  'audit:read',
] as const
export type Perm = (typeof PERMS)[number]

const FAMILY: Perm[] = [
  'record:read',
  'profile:edit',
  'symptom:report',
  'med:log',
  'document:upload',
  'appointment:request',
  'message:send',
  'video:join',
  'consult:request',
  'link:manage',
  'consent:manage',
]
// User decision: nurses may also approve AI-read documents; the audit row records approver id and role.
const CARE: Perm[] = [
  'patient:create',
  'alert:ack',
  'record:read',
  'note:read',
  'record:edit',
  'profile:edit',
  'symptom:review',
  'document:upload',
  'document:approve',
  'transplant:edit',
  'appointment:manage',
  'message:send',
  'video:join',
  'link:record',
  'consent:record',
]
const DOCTOR: Perm[] = [...CARE, 'med:prescribe', 'assessment:write']

export const grants: Record<Role, readonly Perm[]> = {
  caregiver: FAMILY,
  nurse: [...CARE, 'access:breakGlass'],
  doctor: [...DOCTOR, 'access:breakGlass'],
  head: [
    ...DOCTOR,
    'patient:assign',
    'access:review',
    'ruleset:approve',
    'staff:approve',
    'report:view',
    'report:export',
    'audit:read',
    'user:read',
  ],
  admin: ['user:read', 'user:manage', 'account:manage', 'team:manage', 'report:view', 'audit:read'],
}
const VIEW_ONLY: Perm[] = ['record:read', 'video:join']
// Only the adult patient (or guardian / legal representative) decides who sees the record.
const OWNER_ONLY: Perm[] = ['link:manage', 'consent:manage']
// Recording a link or consent is for the patient's own care team, never through break-glass (SRS FR-1007).
const NOT_BY_GRANT: Perm[] = [...OWNER_ONLY, 'link:record', 'consent:record']
/** Perms that only make sense for one patient: can() without a patient denies them (FR-1006). */
export const PATIENT_SCOPED: readonly Perm[] = [
  'record:read',
  'note:read',
  'record:edit',
  'profile:edit',
  'symptom:report',
  'symptom:review',
  'med:log',
  'med:prescribe',
  'document:upload',
  'document:approve',
  'assessment:write',
  'transplant:edit',
  'appointment:request',
  'appointment:manage',
  'message:send',
  'video:join',
  'consult:request',
  'link:manage',
  'consent:manage',
  'link:record',
  'consent:record',
  'alert:ack',
]

/** Role grant only, no patient scope: for nav, tabs and list screens that filter rows with can() afterwards. */
export const hasPerm = (me: Me | undefined, perm: Perm): boolean =>
  !!me && me.status === 'active' && grants[me.role].includes(perm)

/** Permission + scope. Without a patient: patient-scoped perms are denied; use hasPerm() for nav. */
export function can(
  me: Me | undefined,
  perm: Perm,
  patient?: Pick<Patient, 'id' | 'teamId'>,
  now = new Date(),
): boolean {
  if (!me || !hasPerm(me, perm)) return false
  if (!patient) return !PATIENT_SCOPED.includes(perm)
  switch (me.role) {
    case 'caregiver': {
      const l = me.links.find((x) => x.patientId === patient.id && x.status === 'active')
      if (!l) return false
      if (l.level === 'view' && !VIEW_ONLY.includes(perm)) return false
      return !(OWNER_ONLY.includes(perm) && l.basis === 'authorised')
    }
    case 'head':
      return true
    case 'doctor':
    case 'nurse':
      if (me.teamIds.includes(patient.teamId)) return true
      // Break-glass reads and treats; it never changes who sees the record (FR-1007).
      return (
        !NOT_BY_GRANT.includes(perm) &&
        me.grants.some((g) => g.patientId === patient.id && !g.revokedAt && new Date(g.expiresAt) > now)
      )
    default:
      return false // admin: never patient data
  }
}

/** Self-management guard: nobody edits their own role, status, teams or 2FA. The last-admin rule needs the staff list, so api.ts checks it. */
export const canManageUser = (me: Me | undefined, targetId: string): boolean =>
  can(me, 'user:manage') && me!.id !== targetId

/** First screen the principal may open. */
export const homeFor = (me: Me): string =>
  me.kind === 'patient' ? '/patient' : me.role === 'admin' ? '/admin/staff' : '/doctor'

/** [mock] counters live in memory. [backend] counters per account and per IP or phone, stored server-side. */
export const authPolicy = {
  staffIdleMin: 15,
  staffIdleWarnMin: 13,
  staffMaxHours: 12,
  pwMinLen: 12,
  failLock: 5,
  failLockMin: 15,
  hardLockPer24h: 3, // third auto-lock in 24 h: admin must unlock
  otpLength: 6,
  otpTtlSec: 300,
  otpResendSec: 60,
  otpMaxSendsPerHour: 5,
  otpFailVoid: 5,
  patientRefreshDays: 30,
  appLockAfterBackgroundMin: 5,
  inviteTtlHours: 72,
  breakGlassHours: 4,
} as const

/** Shown with a caution dot on the roles screen. */
export const sensitivePerms: Perm[] = ['report:export', 'access:breakGlass', 'user:manage', 'audit:read']
