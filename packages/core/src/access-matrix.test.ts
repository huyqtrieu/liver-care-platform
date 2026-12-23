// M2-L6: full PERMS × role table and can() scope rules, written from SRS 6.7 (not derived from `grants`).
// M2-L7 (GAP-21): with the proposed SRS 6.7 change — staff `link:record` / `consent:record` instead of `link:manage` /
// `consent:manage` (pending BA; owner decision 2026-12-23 to implement first).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { can, grants, hasPerm, PATIENT_SCOPED, PERMS, type Perm } from './access.ts'
import type { AccessGrant, Me, PatientLink, Role } from './types.ts'

// SRS 6.7, in the order listed there.
const SRS_PERMS = [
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
]

// SRS 6.7 grants table, each row spelled out from its "kế thừa / trừ / thêm" wording.
const CAREGIVER = [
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
const NURSE = [
  ...CAREGIVER.filter(
    (p) =>
      ![
        'symptom:report',
        'med:log',
        'consult:request',
        'appointment:request',
        'link:manage',
        'consent:manage',
      ].includes(p),
  ),
  'link:record',
  'consent:record',
  'patient:create',
  'alert:ack',
  'note:read',
  'record:edit',
  'symptom:review',
  'document:approve',
  'transplant:edit',
  'appointment:manage',
  'access:breakGlass',
]
const DOCTOR = [...NURSE, 'med:prescribe', 'assessment:write']
const HEAD = [
  ...DOCTOR.filter((p) => p !== 'access:breakGlass'),
  'patient:assign',
  'access:review',
  'ruleset:approve',
  'staff:approve',
  'report:view',
  'report:export',
  'audit:read',
  'user:read',
]
const ADMIN = ['user:read', 'user:manage', 'account:manage', 'team:manage', 'report:view', 'audit:read']
const SRS_GRANTS: Record<Role, string[]> = {
  caregiver: CAREGIVER,
  nurse: NURSE,
  doctor: DOCTOR,
  head: HEAD,
  admin: ADMIN,
}
const ROLES = Object.keys(SRS_GRANTS) as Role[]

const NOW = new Date('2026-12-23T09:00:00.000Z')
const TEAM = 'team-a'
const inTeam = { id: 'p-in', teamId: TEAM }
const outside = { id: 'p-out', teamId: 'team-b' }

const me = (role: Role, extra: Partial<Me> = {}): Me => ({
  id: `u-${role}`,
  kind: role === 'caregiver' ? 'patient' : 'staff',
  name: 'NV Tổng Hợp',
  role,
  status: 'active',
  teamIds: role === 'nurse' || role === 'doctor' ? [TEAM] : [],
  links: [],
  grants: [],
  ...extra,
})
const grant = (patientId: string, extra: Partial<AccessGrant> = {}): AccessGrant =>
  ({ patientId, expiresAt: new Date(NOW.getTime() + 60_000).toISOString(), ...extra }) as AccessGrant
const link = (patientId: string, extra: Partial<PatientLink> = {}): PatientLink =>
  ({ patientId, status: 'active', level: 'full', basis: 'self', ...extra }) as PatientLink

test('PERMS is exactly the 33 permissions of SRS 6.7 plus the 2 record permissions proposed by M2-L7', () => {
  assert.deepEqual([...PERMS], SRS_PERMS)
})

test('every role × every perm: hasPerm matches the SRS 6.7 grants table', () => {
  for (const role of ROLES) {
    assert.equal(new Set(grants[role]).size, grants[role].length, `${role} lists a perm twice`)
    for (const perm of PERMS)
      assert.equal(hasPerm(me(role), perm), SRS_GRANTS[role].includes(perm), `${role} / ${perm}`)
  }
})

test('hasPerm and can are false for every perm when the account is not active', () => {
  for (const role of ROLES)
    for (const status of ['invited', 'locked', 'deactivated'] as const)
      for (const perm of PERMS) {
        assert.equal(hasPerm(me(role, { status }), perm), false, `${role} ${status} / ${perm}`)
        assert.equal(can(me(role, { status }), perm, inTeam, NOW), false, `${role} ${status} / ${perm}`)
      }
})

test('without a patient, can() denies every patient-scoped perm for every role; others follow the role grant', () => {
  for (const role of ROLES)
    for (const perm of PERMS) {
      const expected = !PATIENT_SCOPED.includes(perm) && SRS_GRANTS[role].includes(perm)
      assert.equal(can(me(role), perm, undefined, NOW), expected, `${role} / ${perm}`)
    }
})

test('admin is denied every perm on any patient record', () => {
  const admin = me('admin', { teamIds: [TEAM], grants: [grant(inTeam.id)] })
  for (const perm of PERMS) assert.equal(can(admin, perm, inTeam, NOW), false, perm)
})

test('head: every granted perm on any patient, in or out of a team', () => {
  for (const perm of HEAD as Perm[]) {
    assert.equal(can(me('head'), perm, outside, NOW), true, perm)
    assert.equal(can(me('head'), perm, inTeam, NOW), true, perm)
  }
})

test('nurse and doctor: own team → every granted perm; another team without a grant → nothing', () => {
  for (const role of ['nurse', 'doctor'] as const)
    for (const perm of SRS_GRANTS[role] as Perm[]) {
      assert.equal(can(me(role), perm, inTeam, NOW), true, `${role} / ${perm} in team`)
      assert.equal(can(me(role), perm, outside, NOW), false, `${role} / ${perm} outside`)
    }
})

test('break-glass: a live grant opens the patient except link/consent; expiry is strict, revoked gives nothing', () => {
  for (const role of ['nurse', 'doctor'] as const) {
    const live = me(role, { grants: [grant(outside.id)] })
    for (const perm of SRS_GRANTS[role] as Perm[])
      assert.equal(
        can(live, perm, outside, NOW),
        !['link:manage', 'consent:manage', 'link:record', 'consent:record'].includes(perm),
        `${role} / ${perm} via grant`,
      )
    const at = (ms: number) => me(role, { grants: [grant(outside.id, { expiresAt: new Date(ms).toISOString() })] })
    assert.equal(can(at(NOW.getTime() + 1), 'record:read', outside, NOW), true, '1 ms before expiry')
    assert.equal(can(at(NOW.getTime()), 'record:read', outside, NOW), false, 'at expiry')
    const revoked = me(role, { grants: [grant(outside.id, { revokedAt: NOW.toISOString() })] })
    assert.equal(can(revoked, 'record:read', outside, NOW), false, 'revoked')
    assert.equal(can(live, 'record:read', { id: 'p-other', teamId: 'team-b' }, NOW), false, 'grant is per patient')
  }
})

test('caregiver: active link only; view level → record:read and video:join; authorised basis → no link/consent', () => {
  for (const status of ['invited', 'pending', 'reconfirm', 'revoked', 'expired'] as const)
    for (const perm of CAREGIVER as Perm[])
      assert.equal(can(me('caregiver', { links: [link(inTeam.id, { status })] }), perm, inTeam, NOW), false, status)
  const full = me('caregiver', { links: [link(inTeam.id)] })
  const view = me('caregiver', { links: [link(inTeam.id, { level: 'view' })] })
  const authorised = me('caregiver', { links: [link(inTeam.id, { basis: 'authorised' })] })
  for (const perm of CAREGIVER as Perm[]) {
    assert.equal(can(full, perm, inTeam, NOW), true, `full / ${perm}`)
    assert.equal(can(full, perm, outside, NOW), false, `unlinked patient / ${perm}`)
    assert.equal(can(view, perm, inTeam, NOW), ['record:read', 'video:join'].includes(perm), `view / ${perm}`)
    assert.equal(
      can(authorised, perm, inTeam, NOW),
      !['link:manage', 'consent:manage'].includes(perm),
      `authorised / ${perm}`,
    )
  }
})

test('GAP-21: no staff role decides a link or a consent; the care team only records them', () => {
  for (const role of ['nurse', 'doctor', 'head', 'admin'] as const) {
    assert.equal(hasPerm(me(role), 'link:manage'), false, `${role} / link:manage`)
    assert.equal(hasPerm(me(role), 'consent:manage'), false, `${role} / consent:manage`)
  }
  for (const role of ['nurse', 'doctor', 'head'] as const)
    for (const perm of ['link:record', 'consent:record'] as const) assert.equal(can(me(role), perm, inTeam, NOW), true)
  assert.equal(can(me('caregiver', { links: [link(inTeam.id)] }), 'consent:record', inTeam, NOW), false)
})
