import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEMO_IDS } from './demoIds.ts'
import { labStatus, labValueText } from './labs.ts'
import { peld } from './peld.ts'
import { triage } from './triage.ts'

test('peld: healthy labs score below zero (albumin term dominates)', () => {
  assert.equal(peld({ bilirubinUmol: 10, albuminGL: 40, inr: 1.0, ageMonths: 30, growthZ: 0 }), -10)
})

test('peld: matches hand calculation', () => {
  // bili 171 µmol/L = 10 mg/dL, alb 28 g/L = 2.8 g/dL, INR 1.6, 8 months, z -2.4
  // 0.48 ln10 + 1.857 ln1.6 - 0.687 ln2.8 + 0.436 + 0.667 = 2.4357 → 24
  assert.equal(peld({ bilirubinUmol: 171, albuminGL: 28, inr: 1.6, ageMonths: 8, growthZ: -2.4 }), 24)
})

test('triage: acholic stool is danger even without other symptoms', () => {
  assert.equal(triage({ symptoms: [], stoolColor: 2 }).severity, 'danger')
})

test('triage: mild fever only is caution, high fever is danger', () => {
  assert.equal(triage({ symptoms: ['sot'], temperature: 37.9 }).severity, 'caution')
  assert.equal(triage({ symptoms: ['sot'], temperature: 38.6 }).severity, 'danger')
})

test('triage: nothing reported is stable', () => {
  assert.deepEqual(triage({ symptoms: [], stoolColor: 6 }), { severity: 'stable', reasons: [] })
})

import { meld3 } from './meld.ts'

test('meld3: all values at floor/ceiling bounds gives the constant 6', () => {
  assert.equal(meld3({ bilirubinUmol: 10, creatinineUmol: 50, albuminGL: 40, sodium: 140, inr: 0.9, female: false }), 6)
})

test('meld3: matches hand calculation', () => {
  // bili 3 mg/dL (51.3), Cr 1.5 mg/dL (132.6), alb 2.8 g/dL, Na 130, INR 1.8, female
  // 1.33 + 4.56ln3 + 0.82*7 - 0.24*7*ln3 + 9.09ln1.8 + 11.14ln1.5 + 1.85*0.7 - 1.83*0.7*ln1.5 + 6 = 26.87 → 27
  assert.equal(
    meld3({ bilirubinUmol: 51.3, creatinineUmol: 132.6, albuminGL: 28, sodium: 130, inr: 1.8, female: true }),
    27,
  )
})

test('meld3: dialysis sets creatinine to 3.0 mg/dL', () => {
  const base = { bilirubinUmol: 51.3, creatinineUmol: 132.6, albuminGL: 28, sodium: 130, inr: 1.8, female: true }
  // Cr 1.5 → 3.0: 26.87 + 11.14ln2 - 1.83*0.7*ln2 = 33.71 → 34
  assert.equal(meld3({ ...base, dialysis: true }), 34)
  assert.equal(meld3({ ...base, creatinineUmol: 3 * 88.4 }), 34)
})

test('labStatus: printed flag wins, then serology word, then fallback range', () => {
  assert.equal(labStatus('biliDirect', { at: '', value: 3, flag: 'high' }), 'high')
  assert.equal(labStatus('cmvIgg', { at: '', value: 142, text: 'Dương tính' }), 'pos')
  assert.equal(labStatus('hbsag', { at: '', value: 0.2, text: 'Âm tính' }), undefined)
  assert.equal(labStatus('albumin', { at: '', value: 28 }), 'low')
  assert.equal(labStatus('alp', { at: '', value: 900 }), undefined) // no fallback range: trust the sheet
  assert.equal(labValueText('hbsag', { value: 0.18, text: 'Âm tính' }), 'Âm tính 0,18')
})

import { age, day, until } from './format.ts'
import { canJoin } from './labels.ts'

test('age: months under 2, years+months in the PELD band, whole years from 12', () => {
  const now = new Date(2026, 11, 15)
  assert.equal(age(new Date(2026, 3, 15).toISOString(), now), '8 tháng')
  assert.equal(age(new Date(2023, 8, 15).toISOString(), now), '3 tuổi 3 tháng')
  assert.equal(age(new Date(2013, 5, 15).toISOString(), now), '13 tuổi')
})

test('until: counts calendar days, not 24 h blocks', () => {
  const now = new Date(2026, 11, 15, 22, 0)
  assert.equal(until(new Date(2026, 11, 15, 8, 0).toISOString(), now), 'Hôm nay')
  assert.equal(until(new Date(2026, 11, 16, 7, 30).toISOString(), now), 'Ngày mai')
  assert.equal(until(new Date(2026, 11, 18, 7, 30).toISOString(), now), 'Còn 3 ngày')
  assert.equal(until(new Date(2026, 11, 13, 23, 0).toISOString(), now), 'Quá 2 ngày')
})

test('day: today, tomorrow, weekday, and year only outside the current one', () => {
  const now = new Date(2026, 11, 15, 9, 0)
  assert.equal(day(new Date(2026, 11, 15, 23, 0).toISOString(), now), 'Hôm nay')
  assert.equal(day(new Date(2026, 11, 16, 7, 0).toISOString(), now), 'Ngày mai')
  assert.equal(day(new Date(2026, 11, 17, 7, 0).toISOString(), now), 'T5 17/12')
  assert.equal(day(new Date(2027, 0, 4, 7, 0).toISOString(), now), 'T2 04/01/2027')
})

test('canJoin: video, confirmed, from 10 min before to 1 h after', () => {
  const at = new Date(2026, 11, 15, 10, 0)
  const a = { at: at.toISOString(), mode: 'video', status: 'daXacNhan' } as Parameters<typeof canJoin>[0]
  const min = (m: number) => new Date(at.getTime() + m * 60_000)
  assert.equal(canJoin(a, min(-11)), false)
  assert.equal(canJoin(a, min(-9)), true)
  assert.equal(canJoin(a, min(59)), true)
  assert.equal(canJoin(a, min(61)), false)
  assert.equal(canJoin({ ...a, mode: 'trucTiep' }, min(0)), false)
  assert.equal(canJoin({ ...a, status: 'choXacNhan' }, min(0)), false)
})

// shortcut: api.ts and mock.ts use extensionless imports (other packages' tsc needs them), so map them to .ts for the api tests.
let loaded:
  | Promise<typeof import('./api.ts') & { seed: typeof import('./mock.ts'); session: typeof import('./session.ts') }>
  | undefined
const load = () =>
  (loaded ??= (async () => {
    const { registerHooks } = await import('node:module')
    // Only extensionless relative imports (core src); built packages such as contracts import './chunk.js'.
    registerHooks({ resolve: (s, c, next) => next(s.startsWith('./') && !/\.[cm]?[jt]s$/.test(s) ? `${s}.ts` : s, c) })
    const m = await import('./api.ts')
    m.setMockLatency(0)
    return { ...m, seed: await import('./mock.ts'), session: await import('./session.ts') }
  })())
/** Signs in a seed account without secrets. */
const as = async (uid: string) => (await load()).api.demoLogin(uid)

test('adminStats: PELD and MELD medians are kept apart', async () => {
  const { api, score, seed } = await load()
  await as(DEMO_IDS.d1)
  const s = await api.adminStats()
  const med = (k: string) => {
    const v = seed.patients
      .map((p) => score(p))
      .filter((x) => x?.kind === k)
      .map((x) => x!.value)
      .sort((a, b) => a - b)
    return v[Math.floor(v.length / 2)]
  }
  assert.equal(s.medianPeld, med('PELD'))
  assert.equal(s.medianMeld, med('MELD'))
  assert.ok(s.medianPeld !== undefined && s.medianMeld !== undefined)
  assert.equal('medianScore' in s, false)
})

import { identityCheck, parentMatches } from './identity.ts'

test('identityCheck: name, dob and code rules', () => {
  const p = {
    name: 'Trần Minh Khang',
    dob: '2026-04-02',
    code: 'GN-2411',
    caregiver: { name: 'Nguyễn Thị Hạnh', relation: 'Mẹ', phone: '' },
  }
  assert.equal(identityCheck(p, { name: 'TRAN MINH KHANG' }).name, 'match')
  assert.equal(identityCheck({ ...p, name: 'Lý Văn Thành' }, { name: 'Lý Văn Thanh' }).name, 'mismatch')
  assert.equal(identityCheck(p, { name: 'CON BÀ NGUYỄN THỊ HẠNH' }).name, 'match')
  assert.equal(identityCheck(p, { name: 'CON BA NGUYEN THI HANH' }).name, 'match')
  assert.equal(identityCheck(p, { name: 'CON BÀ LÊ THỊ HOA' }).name, 'mismatch')
  const y = identityCheck(p, { name: 'Trần Minh Khang', birthYear: 2026 })
  assert.equal(y.dob, 'match')
  assert.equal(y.needsTick, false)
  assert.equal(identityCheck(p, { dob: '2026-04-03' }).dob, 'mismatch')
  const outside = identityCheck(p, { code: 'PID 88412' })
  assert.equal(outside.code, 'unsure')
  assert.equal(outside.codeOutside, true)
  assert.equal(identityCheck(p, { name: 'Trần Minh Khang', code: 'gn-2388' }).blocked, true)
  const nameOnly = identityCheck(p, { name: 'Trần Minh Khang' })
  assert.deepEqual([nameOnly.blocked, nameOnly.needsTick], [false, true])
  assert.equal(identityCheck(p).needsTick, true)
})

test('identityCheck code (AF-02): exact match in any format; a different system-shaped code blocks', () => {
  const p = { name: 'Trần Minh Khang', dob: '2026-04-02', caregiver: { name: '', relation: '', phone: '' } }
  const outside = 'outside'
  const cases: [sheet: string, record: string, want: string, prefix?: string][] = [
    ['HS-000001', 'HS-000001', 'match'],
    [' hs-000001 ', 'HS-000001', 'match'],
    ['HS-000001', ' hs-000001', 'match'],
    ['HS-000002', 'HS-000001', 'mismatch'],
    ['hs-1000000', 'HS-000001', 'mismatch'],
    ['GN-2411', 'HS-000001', 'mismatch'],
    ['HS-000001', 'GN-2411', 'mismatch'],
    ['gh-0001', 'GH-0001', 'match'],
    ['BV2/88412', 'bv2/88412', 'match'],
    ['BV2/88413', 'BV2/88412', outside],
    ['HS-00002', 'HS-000001', outside],
    ['HS-000001A', 'HS-000001', outside],
    ['XHS-000002', 'HS-000001', outside],
    ['GN-24110', 'GN-2411', outside],
    ['   ', 'HS-000001', 'unsure'],
    ['nd2-000002', 'nd2-000001', 'mismatch', 'nd2-'],
    ['HS-000002', 'ND2-000001', outside, 'ND2-'],
    ['A.B000002', 'A.B000001', 'mismatch', 'A.B'],
    ['AXB000002', 'A.B000001', outside, 'A.B'],
    ['(+000002', '(+000001', 'mismatch', '(+'],
    ['000002', '000001', outside, ''],
    ['000001', '000001', 'match', ''],
    ['GN-2388', 'GN-2411', 'mismatch', ''],
  ]
  for (const [sheet, record, want, prefix] of cases) {
    const c = identityCheck({ ...p, code: record }, { name: p.name, code: sheet }, prefix)
    assert.deepEqual(
      [c.codeOutside ? outside : c.code, c.blocked, c.needsTick],
      [want, want === 'mismatch', want === outside || want === 'unsure'],
      `sheet "${sheet}", record "${record}", prefix ${prefix}`,
    )
    if (c.codeOutside) assert.equal(c.code, 'unsure')
  }
})

test('identityCheck nameVia (D26): child, parent ("CON BÀ …") or null; the other fields as before', () => {
  const p = {
    name: 'Trần Minh Khang',
    dob: '2026-04-02',
    code: 'GN-2411',
    caregiver: { name: 'Nguyễn Thị Hạnh', relation: 'Mẹ', phone: '' },
  }
  const child = identityCheck(p, { name: 'TRAN MINH KHANG', dob: '2026-04-02' })
  assert.deepEqual(child, {
    name: 'match',
    dob: 'match',
    code: 'unsure',
    codeOutside: false,
    blocked: false,
    needsTick: false,
    nameVia: 'child',
  })
  const parentOnly = identityCheck(p, { name: 'CON BÀ NGUYỄN THỊ HẠNH' })
  assert.deepEqual(
    [parentOnly.name, parentOnly.nameVia, parentOnly.dob, parentOnly.code, parentOnly.blocked, parentOnly.needsTick],
    ['match', 'parent', 'unsure', 'unsure', false, true],
  )
  assert.equal(identityCheck(p, { name: 'CON BA NGUYEN THI HANH', code: 'GN-2411' }).needsTick, false)
  const wrong = identityCheck(p, { name: 'CON BÀ LÊ THỊ HOA' })
  assert.deepEqual([wrong.name, wrong.nameVia, wrong.blocked], ['mismatch', null, true])
  assert.equal(identityCheck(p).nameVia, null)
  assert.equal(identityCheck(p, { name: 'CON BÀ NGUYỄN THỊ HẠNH', dob: '2026-04-03' }).blocked, true)
})

test('parentMatches: "CON BÀ/CHỊ/CỦA …" names the caregiver; ASCII sheets ignore diacritics; plain names never', () => {
  assert.equal(parentMatches('CON BÀ NGUYỄN THỊ HẠNH', 'Nguyễn Thị Hạnh'), true)
  assert.equal(parentMatches('con chi nguyen thi hanh', 'Nguyễn Thị Hạnh'), true)
  assert.equal(parentMatches('CON CỦA NGUYỄN THỊ HẠNH', 'Nguyễn Thị Hành'), false)
  assert.equal(parentMatches('NGUYỄN THỊ HẠNH', 'Nguyễn Thị Hạnh'), false)
  assert.equal(parentMatches('CON BÀ NGUYỄN THỊ HẠNH', ''), false)
})

import { isDuplicate, labDefaultRef } from './labs.ts'

test('labStatus: adult fallback ranges for creatinine and hb', () => {
  assert.equal(labStatus('creatinine', { at: '', value: 80 }, true), undefined)
  assert.equal(labStatus('creatinine', { at: '', value: 80 }), 'high')
  assert.equal(labStatus('hb', { at: '', value: 11.5 }, true), 'low')
  assert.equal(labDefaultRef('creatinine', true), '≤ 106')
  assert.equal(labStatus('albumin', { at: '', value: 28 }, true), 'low') // no adult override: pediatric range applies
})

test('isDuplicate: same Vietnamese day and value', () => {
  // 08:00 and 12:00 on 10/12 in Vietnam, then 12:00 on 11/12 (UTC+7), independent of the process time zone.
  const s = [{ at: '2026-12-10T01:00:00.000Z', value: 184 }]
  assert.equal(isDuplicate(s, '2026-12-10T05:00:00.000Z', 184), true)
  assert.equal(isDuplicate(s, '2026-12-10T05:00:00.000Z', 185), false)
  assert.equal(isDuplicate(s, '2026-12-11T05:00:00.000Z', 184), false)
  assert.equal(isDuplicate(undefined, s[0].at, 184), false)
})

import { maskPhone, parseDay, typeDay } from './format.ts'

test('parseDay: local noon, rejects impossible and future dates', () => {
  const now = new Date(2026, 11, 15)
  assert.equal(parseDay('15/12/2026', now), new Date(2026, 11, 15, 12).toISOString())
  assert.equal(parseDay('1/2/2026', now), new Date(2026, 1, 1, 12).toISOString())
  assert.equal(parseDay('31/02/2026', now), undefined)
  assert.equal(parseDay('20/12/2026', now), undefined)
  assert.equal(parseDay('2026-12-15', now), undefined)
  assert.equal(maskPhone('0903 412 118'), '0903 ••• 118')
})

test('typeDay: digits from a number pad become a date parseDay reads; deleting and typed slashes work', () => {
  let v = ''
  for (const d of '05122026') v = typeDay(v + d)
  assert.equal(v, '05/12/2026')
  assert.ok(parseDay(v, new Date(2026, 11, 15)))
  while (v) {
    const shorter = typeDay(v.slice(0, -1))
    assert.ok(shorter.length < v.length)
    v = shorter
  }
  assert.equal(typeDay('1/2/2026'), '1/2/2026')
  assert.equal(typeDay('05122026'), '05/12/2026')
  assert.equal(typeDay('05-12-2026'), '05/12/2026')
})

import { can, canManageUser, grants, hasPerm, PATIENT_SCOPED, PERMS } from './access.ts'
import { auditGroupOf, permGroups, uploaderText } from './labels.ts'
import type { Me, PatientLink } from './types.ts'

const link = (l: Partial<PatientLink>): PatientLink => ({
  id: 'l',
  userId: 'u',
  patientId: DEMO_IDS.p1,
  relation: 'Mẹ',
  basis: 'guardian',
  level: 'full',
  status: 'active',
  createdAt: '',
  ...l,
})
const mk = (m: Partial<Me>): Me => ({
  id: 'x',
  kind: 'staff',
  name: '',
  role: 'doctor',
  status: 'active',
  teamIds: [],
  links: [],
  grants: [],
  ...m,
})
const p1 = { id: DEMO_IDS.p1, teamId: DEMO_IDS.t1 }

test('can: patient side is cut by link level and basis', () => {
  const view = mk({ kind: 'patient', role: 'caregiver', links: [link({ level: 'view' })] })
  assert.equal(can(view, 'symptom:report', p1), false)
  assert.equal(can(view, 'record:read', p1), true)
  assert.equal(can(view, 'record:read', { id: DEMO_IDS.p2, teamId: DEMO_IDS.t1 }), false)
  const authorised = mk({ kind: 'patient', role: 'caregiver', links: [link({ basis: 'authorised' })] })
  assert.equal(can(authorised, 'link:manage', p1), false)
  assert.equal(can(authorised, 'consent:manage', p1), false)
  assert.equal(can(authorised, 'symptom:report', p1), true)
  const self = mk({ kind: 'patient', role: 'caregiver', links: [link({ basis: 'self', relation: 'Bản thân' })] })
  assert.equal(can(self, 'consent:manage', p1), true)
  assert.equal(
    can(mk({ kind: 'patient', role: 'caregiver', links: [link({ status: 'revoked' })] }), 'record:read', p1),
    false,
  )
})

test('can: staff scope by team, break-glass grant and role', () => {
  const now = new Date(2026, 11, 15, 10)
  const expiresAt = new Date(2026, 11, 15, 12).toISOString()
  const doc = mk({ teamIds: [DEMO_IDS.t2] })
  assert.equal(can(doc, 'record:read', p1, now), false)
  const withGrant = mk({
    teamIds: [DEMO_IDS.t2],
    grants: [{ id: 'g', userId: 'x', patientId: DEMO_IDS.p1, reason: 'Cấp cứu', at: '', expiresAt }],
  })
  assert.equal(can(withGrant, 'record:read', p1, now), true)
  assert.equal(can(withGrant, 'record:read', p1, new Date(new Date(expiresAt).getTime() + 3600_000)), false)
  assert.equal(can(mk({ role: 'admin' }), 'record:read', p1), false)
  assert.equal(can(mk({ role: 'head' }), 'record:read', p1), true)
  const nurse = mk({ role: 'nurse', teamIds: [DEMO_IDS.t1] })
  assert.equal(can(nurse, 'document:approve', p1), true) // user decision: nurses approve too
  assert.equal(can(nurse, 'document:approve', { id: DEMO_IDS.p7, teamId: DEMO_IDS.t2 }), false)
  assert.equal(can(nurse, 'med:prescribe', p1), false)
  const locked = mk({ role: 'head', status: 'locked' })
  assert.equal(
    PERMS.some((perm) => can(locked, perm) || can(locked, perm, p1)),
    false,
  )
  assert.equal(can(undefined, 'record:read'), false)
})

test('can: break-glass never changes consent or links; revoked grants give nothing', () => {
  const now = new Date(2026, 11, 15, 10)
  const g = {
    id: 'g',
    userId: 'x',
    patientId: DEMO_IDS.p1,
    reason: 'Cấp cứu',
    at: '',
    expiresAt: new Date(2026, 11, 15, 12).toISOString(),
  }
  for (const role of ['doctor', 'nurse'] as const) {
    const bg = mk({ role, teamIds: [DEMO_IDS.t2], grants: [g] })
    assert.equal(can(bg, 'record:read', p1, now), true)
    for (const perm of ['consent:manage', 'link:manage', 'consent:record', 'link:record'] as const)
      assert.equal(can(bg, perm, p1, now), false, perm)
    // Own team still records consent (GAP-21: record, not decide).
    assert.equal(can(mk({ role, teamIds: [DEMO_IDS.t1] }), 'consent:record', p1, now), true)
    assert.equal(can(mk({ role, teamIds: [DEMO_IDS.t1] }), 'consent:manage', p1, now), false)
    assert.equal(
      can(
        mk({ role, teamIds: [DEMO_IDS.t2], grants: [{ ...g, revokedAt: now.toISOString() }] }),
        'record:read',
        p1,
        now,
      ),
      false,
    )
  }
})

test('can: patient-scoped perms need a patient; hasPerm answers for nav', () => {
  const doc = mk({ teamIds: [DEMO_IDS.t1] })
  for (const perm of PATIENT_SCOPED) assert.equal(can(doc, perm), false, perm)
  assert.equal(hasPerm(doc, 'record:read'), true)
  assert.equal(hasPerm(mk({ status: 'locked' }), 'record:read'), false)
  assert.equal(can(doc, 'access:breakGlass'), true)
  assert.equal(can(mk({ role: 'admin' }), 'user:manage'), true)
})

test('new perms go to the right roles', () => {
  const who = (perm: (typeof PERMS)[number]) =>
    (Object.keys(grants) as (keyof typeof grants)[]).filter((r) => grants[r].includes(perm)).sort()
  assert.deepEqual(who('patient:create'), ['doctor', 'head', 'nurse'])
  assert.deepEqual(who('alert:ack'), ['doctor', 'head', 'nurse'])
  assert.deepEqual(who('ruleset:approve'), ['head'])
  assert.deepEqual(who('staff:approve'), ['head'])
  assert.deepEqual(who('access:review'), ['head'])
  assert.equal(can(mk({ role: 'nurse', teamIds: [DEMO_IDS.t1] }), 'alert:ack', p1), true)
  assert.equal(can(mk({ role: 'admin' }), 'staff:approve'), false)
})

test('canManageUser: admin only, never on oneself', () => {
  const admin = mk({ id: DEMO_IDS.a1, role: 'admin' })
  assert.equal(canManageUser(admin, DEMO_IDS.a1), false)
  assert.equal(canManageUser(admin, DEMO_IDS.d2), true)
  assert.equal(canManageUser(mk({ id: DEMO_IDS.d1, role: 'head' }), DEMO_IDS.d2), false)
})

test('grants and labels stay in step', () => {
  const grouped = permGroups.flatMap((g) => g.perms)
  assert.deepEqual([...grouped].sort(), [...PERMS].sort())
  assert.ok(Object.values(grants).every((ps) => ps.every((p) => PERMS.includes(p))))
  assert.equal(auditGroupOf('auth.login'), 'auth')
  assert.equal(auditGroupOf('record.view'), 'view')
  assert.equal(auditGroupOf('record.edit'), 'edit')
  assert.equal(auditGroupOf('patient.assign'), 'admin')
  assert.equal(auditGroupOf('audit.export'), 'export')
  assert.equal(auditGroupOf('access.denied'), 'alert')
  assert.equal(uploaderText({ uploadedBy: 'caregiver', uploaderRelation: 'Bản thân' }), 'người bệnh tự tải lên')
  assert.equal(uploaderText({ uploadedBy: 'caregiver', uploaderRelation: 'Mẹ' }), 'người nhà (Mẹ) tải lên')
  assert.equal(uploaderText({ uploadedBy: 'staff' }), 'khoa tải lên')
})

test('triage: new danger keys', () => {
  assert.equal(triage({ symptoms: ['phanBac'] }).severity, 'danger')
  assert.equal(triage({ symptoms: ['phanBac'] }).callNow, true)
  assert.equal(triage({ symptoms: ['phanBac', 'lomo'] }).callNow, false)
  assert.equal(triage({ symptoms: ['quenThuoc'] }).severity, 'danger')
  assert.equal(triage({ symptoms: ['tieuChay'] }).severity, 'caution')
})

test('seed: links, teams and demo documents hold together', async () => {
  const { seed } = await load()
  const ids = (xs: { id: string }[]) => new Set(xs.map((x) => x.id))
  const pids = ids(seed.patients)
  const uids = ids(seed.patientUsers)
  assert.ok(seed.patients.every((p) => seed.teams.some((t) => t.id === p.teamId)))
  assert.ok(seed.links.every((l) => pids.has(l.patientId) && uids.has(l.userId)))
  assert.ok(
    seed.audit.every((e, i) => i === 0 || seed.audit[i - 1].at <= e.at),
    'audit is newest last',
  )
  // Every patient has a granted care consent.
  assert.ok(
    seed.patients.every((p) => seed.consents.some((c) => c.patientId === p.id && c.kind === 'care' && c.granted)),
  )
  const doc = (id: string) => seed.documents.find((d) => d.id === id)!
  const pat = (id: string) => seed.patients.find((p) => p.id === id)!
  const check = (id: string) => identityCheck(pat(doc(id).patientId), doc(id).identity)
  assert.deepEqual([check('doc1').blocked, check('doc1').needsTick], [false, false])
  assert.deepEqual([check('doc2').blocked, check('doc2').needsTick, check('doc2').codeOutside], [false, true, true])
  assert.equal(check('doc5').blocked, true)
  // Nurse n1 (both teams) may approve the p7 upload; d2 (team t1) may not without a live grant.
  const me = (sid: string): Me => {
    const s = seed.staff.find((x) => x.id === sid)!
    return mk({ id: s.id, role: s.role, teamIds: s.teamIds, grants: seed.accessGrants.filter((g) => g.userId === sid) })
  }
  assert.equal(can(me(DEMO_IDS.n1), 'document:approve', pat(DEMO_IDS.p7)), true)
  assert.equal(can(me(DEMO_IDS.d2), 'document:approve', pat(DEMO_IDS.p7)), false) // g1 expired
  assert.equal(can(me(DEMO_IDS.d1), 'record:read', pat(DEMO_IDS.p9)), true)
})

test('api scope: d2 lists only team t1; reading p7 is denied and logged', async () => {
  const { api, seed, session } = await load()
  await as(DEMO_IDS.d2)
  const t1 = seed.patients
    .filter((p) => p.teamId === DEMO_IDS.t1)
    .map((p) => p.id)
    .sort()
  assert.deepEqual((await api.patients()).map((p) => p.id).sort(), t1)
  await assert.rejects(api.patient(DEMO_IDS.p7), session.ForbiddenError)
  await as(DEMO_IDS.d1)
  const rows = (await api.audit({ days: 1, actorId: DEMO_IDS.d2 })).rows
  assert.equal(rows.find((e) => e.action === 'access.denied')?.patientCode, 'GH-0512')
})

test('api documents: nurse approves, idempotent, identity re-checked on write', async () => {
  const { api } = await load()
  const me = await as(DEMO_IDS.n1)
  const doc1 = (await api.document('doc1'))!
  await api.approveDocument('doc1', doc1.extracted!.labs, '')
  const after = (await api.document('doc1'))!
  assert.deepEqual([after.reviewedByRole, after.reviewedById], ['nurse', me.id])
  const bili = () => api.patient(DEMO_IDS.p1).then((p) => p!.labs.bilirubin!.filter((x) => x.docId === 'doc1'))
  assert.equal((await bili()).length, 1)
  await api.approveDocument('doc1', doc1.extracted!.labs, '')
  assert.equal((await bili()).length, 1) // double submit adds nothing
  await assert.rejects(api.approveDocument('doc5', [], ''), /không khớp/)
  await assert.rejects(api.approveDocument('doc2', [], ''), /đối chiếu/)
  await api.approveDocument('doc2', [], '', { verified: true })
})

test('api upload: no AI consent means manual entry, never a model', async () => {
  const { api } = await load()
  await as('u8')
  const doc = {
    patientId: DEMO_IDS.p7,
    kind: 'xetNghiem' as const,
    title: 'XN',
    at: new Date().toISOString(),
    pages: 1,
  }
  await assert.rejects(api.uploadDocument(doc, { labs: [] }), /chưa đồng ý/)
  const saved = await api.uploadDocument(doc)
  assert.deepEqual(
    [saved.reader, saved.ai, saved.uploadedBy, saved.uploaderRelation],
    ['manual', 'extracted', 'caregiver', 'Bản thân'],
  )
})

test('api break-glass: d3 opens p1 only after a reasoned grant', async () => {
  const { api, session } = await load()
  await as(DEMO_IDS.d3)
  await assert.rejects(api.patient(DEMO_IDS.p1), session.ForbiddenError)
  await assert.rejects(api.breakGlass(DEMO_IDS.p1, 'Cấp cứu', 'ngắn'), /15 ký tự/)
  await api.breakGlass(DEMO_IDS.p1, 'Cấp cứu', 'Bé vào cấp cứu đêm, BS trực nhóm 1 bận mổ')
  assert.equal((await api.patient(DEMO_IDS.p1))?.id, DEMO_IDS.p1)
})

test('api admin: no self-change, last active admin cannot be demoted', async () => {
  const { api, session } = await load()
  await as(DEMO_IDS.a1)
  await assert.rejects(api.setStaffStatus(DEMO_IDS.a1, 'deactivated', 'thử'), session.ForbiddenError)
  await api.revokeLink('l2', 'Bố đề nghị gỡ liên kết') // account:manage, no record access needed
  const { user, demoToken } = await api.inviteStaff({
    name: 'Admin Hai',
    title: 'Quản trị',
    username: 'admin2',
    phone: '0903 100 299',
    role: 'admin',
    teamIds: [],
  })
  await assert.rejects(api.activate(demoToken, 'ngắn', '123456'), /12 ký tự/)
  await api.activate(demoToken, 'Mat-khau-dai-2026', '123456') // signs in as the new admin
  await api.updateStaff(DEMO_IDS.a1, { role: 'head' }, 'Chuyển sang trưởng khoa') // a second admin exists
  // A principal outside the staff list (stale token) still cannot remove the last admin.
  session.auth.set({
    id: 'ghost',
    kind: 'staff',
    name: '',
    role: 'admin',
    status: 'active',
    teamIds: [],
    links: [],
    grants: [],
  })
  await assert.rejects(api.updateStaff(user.id, { role: 'doctor' }, 'thử'), /ít nhất một quản trị/)
  await assert.rejects(api.setStaffStatus(user.id, 'locked', 'thử'), /ít nhất một quản trị/)
})

test('api auth: lockout after 5 wrong passwords, OTP shows every linked record', async () => {
  const { api } = await load()
  for (let i = 0; i < 4; i++) await assert.rejects(api.login('hmduc', 'sai'), /không đúng/)
  const r = await api.login('hmduc', 'sai')
  assert.ok('lockedUntil' in r)
  assert.ok('lockedUntil' in (await api.login('hmduc', 'Demo@2026')))
  await api.requestOtp('+84 918 774 290')
  await assert.rejects(api.verifyOtp('0918774290', '111111'), /Còn 4 lần/)
  const { me } = await api.verifyOtp('0918 774 290', '000000')
  assert.deepEqual([me?.links.length, me?.patientId], [2, undefined])
  assert.equal((await api.myRecords()).length, 2)
})

test('api OTP (M2-L8b shape): resend waits 60 s; no active link → statuses back, no session', async () => {
  const { api } = await load()
  const { RateLimitedError } = await import('./session.ts')
  // A number of no account: the limits hold all the same.
  await api.requestOtp('0999999999')
  await assert.rejects(api.requestOtp('0999999999'), (e) => e instanceof RateLimitedError && e.retryAfterSec === 60)
  const unknown = await api.verifyOtp('0999999999', '000000')
  assert.deepEqual(unknown, { linkStatuses: [] })
})

test('fmt.stamp: zero-padded day, month and time; seconds only when asked', async () => {
  const fmt = await import('./format.ts')
  const iso = new Date(2026, 0, 4, 9, 5, 7).toISOString()
  assert.deepEqual([fmt.stamp(iso), fmt.stamp(iso, true)], ['04/01 09:05', '04/01 09:05:07'])
})

test('fmt: true minus sign, no −0, signed change rounds first', async () => {
  await load() // registers the '.ts' resolver for format.ts's own imports
  const fmt = await import('./format.ts')
  assert.equal(fmt.num(-2.4, 1), '−2,4')
  assert.equal(fmt.num(-0.3), '0')
  assert.deepEqual([fmt.signed(-0.3), fmt.signed(1.24, 1), fmt.signed(-5)], ['±0', '+1,2', '−5'])
  assert.equal(fmt.maskPhone('903412118'), '0903 ••• 118')
})

test('api auth: unknown usernames lock like real ones (no enumeration)', async () => {
  const { api } = await load()
  for (let i = 0; i < 4; i++) await assert.rejects(api.login('khongco', 'sai'), /không đúng/)
  assert.ok('lockedUntil' in (await api.login('khongco', 'sai')))
  assert.ok('lockedUntil' in (await api.login('khongco', 'sai')))
})

test('api audit: only flagged events can be reviewed; addLink basis follows age', async () => {
  const { api, seed } = await load()
  await as(DEMO_IDS.d1)
  const plain = seed.audit.find((e) => e.action === 'document.approve')!
  await assert.rejects(api.reviewEvent(plain.id, ''), /không cần xem xét/)
  const p1 = seed.patients.find((p) => p.id === DEMO_IDS.p1)!
  await assert.rejects(
    api.addLink(p1.id, { name: 'A', phone: '0900000001', relation: 'Con', basis: 'self', level: 'view' }),
    /dưới 18/,
  )
  await assert.rejects(
    api.addLink(DEMO_IDS.p7, {
      name: 'B',
      phone: '0900000002',
      relation: 'Mẹ',
      basis: 'guardian',
      level: 'view',
      evidence: 'x',
    }),
    /đủ 18/,
  )
})

test('api report: a no-symptoms check-in stays out of the triage queue but stays in the record', async () => {
  const { api } = await load()
  const me = await api.demoLogin('u8')
  const pid = me.patientId!
  await as(DEMO_IDS.d1)
  const before = await api.triageQueue()
  const statsBefore = await api.adminStats()
  await as('u8')
  const saved = await api.submitReport({
    patientId: pid,
    at: new Date().toISOString(),
    symptoms: [],
    noSymptoms: true,
    photoCount: 0,
  })
  await as(DEMO_IDS.d1)
  const after = await api.triageQueue()
  const statsAfter = await api.adminStats()
  assert.equal(after.length, before.length)
  assert.ok(!after.some((i) => i.report.id === saved.id))
  assert.equal(statsAfter.openReports, statsBefore.openReports)
  await as('u8')
  const record = await api.reportsFor(pid)
  assert.equal(record.find((i) => i.report.id === saved.id)?.report.noSymptoms, true)
})

test('score: labs are paired by sample date, not array index', async () => {
  const { score, scoreSeries } = await load()
  const d = (day: number) => new Date(Date.UTC(2026, 10, day, 7)).toISOString()
  // albumin has an extra early point, so index pairing would mix samples; inr is missing on day 10.
  const p = {
    dob: '2025-01-01',
    sex: 'nam',
    growthZ: 0,
    labs: {
      bilirubin: [
        { at: d(1), value: 100 },
        { at: d(10), value: 200 },
        { at: d(20), value: 300 },
      ],
      albumin: [
        { at: d(0), value: 20 },
        { at: d(1), value: 30 },
        { at: d(10), value: 25 },
        { at: d(20), value: 28 },
      ],
      inr: [
        { at: d(1), value: 1.2 },
        { at: new Date(Date.UTC(2026, 10, 20, 20)).toISOString(), value: 1.8 },
      ],
    },
  } as unknown as Parameters<typeof score>[0]
  const series = scoreSeries(p)
  assert.deepEqual(
    series.map((s) => s.at),
    [d(1), d(20)],
  ) // day 10 has no inr in the window → no score
  const { peld } = await import('./peld.ts')
  assert.equal(series[0].value, peld({ bilirubinUmol: 100, albuminGL: 30, inr: 1.2, ageMonths: 22, growthZ: 0 }))
  assert.equal(series[1].value, peld({ bilirubinUmol: 300, albuminGL: 28, inr: 1.8, ageMonths: 22, growthZ: 0 }))
  assert.deepEqual(score(p), { kind: 'PELD', value: series[1].value, at: d(20) })
})

test('score: age and PELD/MELD kind use the sample date (12th birthday)', async () => {
  const { score } = await load()
  const labs = (at: string) => ({
    bilirubin: [{ at, value: 50 }],
    albumin: [{ at, value: 30 }],
    inr: [{ at, value: 1.3 }],
    creatinine: [{ at, value: 60 }],
    sodium: [{ at, value: 135 }],
  })
  const p = (at: string) =>
    ({ dob: '2010-06-15', sex: 'nu', growthZ: 0, labs: labs(at) }) as unknown as Parameters<typeof score>[0]
  // Sampled the day before the 12th birthday → PELD, even though the child is older today.
  assert.equal(score(p(new Date(2022, 5, 14, 9).toISOString()))?.kind, 'PELD')
  assert.equal(score(p(new Date(2022, 5, 15, 9).toISOString()))?.kind, 'MELD')
})

// Review fixes (HZ-28, FR-201, FR-204): one queue predicate for the queue, the dashboard and patient severity.
test('inQueue: noSymptoms stays out unless triage flags it (legacy/malformed data)', async () => {
  const { inQueue } = await load()
  const base = {
    id: 'r',
    patientId: DEMO_IDS.p7,
    at: '2026-12-22T08:00:00.000Z',
    photoCount: 0,
    status: 'new' as const,
  }
  assert.equal(inQueue({ ...base, symptoms: [], noSymptoms: true }), false)
  assert.equal(inQueue({ ...base, symptoms: [], noSymptoms: true, stoolColor: 2 }), true)
  assert.equal(inQueue({ ...base, symptoms: ['ngua'] }), true)
})

test('severity: a later "no symptoms" check-in does not hide an earlier danger report', async () => {
  const { api } = await load()
  await as('u8') // self-linked adult, p7
  // Relative to now: the seed's own p7 report is hoursAgo(9), so fixed dates stop being the latest after a day.
  const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString()
  await api.submitReport({ patientId: DEMO_IDS.p7, at: minutesAgo(2), symptoms: ['khoTho'], photoCount: 0 })
  await api.submitReport({
    patientId: DEMO_IDS.p7,
    at: minutesAgo(1),
    symptoms: [],
    noSymptoms: true,
    photoCount: 0,
  })
  await as(DEMO_IDS.d1)
  const p7 = (await api.patients()).find((p) => p.id === DEMO_IDS.p7)
  assert.equal(p7?.severity, 'danger')
})

test('submitReport: FR-201 rejects noSymptoms with signs, and an empty report', async () => {
  const { api } = await load()
  await as('u8')
  const r = { patientId: DEMO_IDS.p7, at: '2026-12-22T10:00:00.000Z', photoCount: 0 }
  await assert.rejects(api.submitReport({ ...r, symptoms: [], noSymptoms: true, stoolColor: 2 }))
  await assert.rejects(api.submitReport({ ...r, symptoms: [], note: 'chỉ ghi chú' }))
  await assert.doesNotReject(api.submitReport({ ...r, symptoms: [], urine: 'ratIt' }))
})

test('contract mock: patientPage and patientDetail parse with @liver-care/contracts (FR-1406, M1-L17)', async () => {
  const { api, seed } = await load()
  await as(DEMO_IDS.d1) // head: every patient
  const page = await api.patientPage({ page: 1, pageSize: 4 })
  assert.equal(page.data.length, 4)
  assert.deepEqual(page.pagination, {
    page: 1,
    pageSize: 4,
    totalItems: seed.patients.length,
    totalPages: Math.ceil(seed.patients.length / 4),
  })
  // Throws on the first mock field that drifts from the contract.
  for (const p of seed.patients) assert.equal((await api.patientDetail(p.id))?.version, 1)
  await as(DEMO_IDS.d2) // team t1 only
  const own = await api.patientPage({ pageSize: 100 })
  assert.ok(own.data.length > 0 && own.data.every((p) => p.teamId === DEMO_IDS.t1))
})
