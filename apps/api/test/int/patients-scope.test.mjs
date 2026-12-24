// M1-L4: patients table (FR-109 minimum), access_patient_scope_v (FR-903, SRS 6.7), synthetic seed. Synthetic only.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'
import { TEST_ENV } from '../env.mjs'

const require = createRequire(import.meta.url)
const { patientDetailSchema } = require('@liver-care/contracts')
const { createDb } = require('../../dist/platform/db.js')
const { fieldCrypto } = require('../../dist/platform/crypto.js')
const { parseEnv } = require('../../dist/platform/env.js')
const { patients } = require('../../dist/modules/patients/schema.js')
const { seed } = require('../../dist/db/seed.js')

const crypto = fieldCrypto(parseEnv(TEST_ENV))
let db
const q = async (text, params) => (await db.$client.query(text, params)).rows

beforeAll(() => {
  db = createDb(inject('databaseUrl'))
})
afterAll(() => db.$client.end())

const insertStaff = async (role = 'doctor', status = 'active') =>
  (
    await q('INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, $3, $4) RETURNING id', [
      `u_${randomUUID()}`,
      role,
      'Nhân viên Tổng Hợp',
      status,
    ])
  )[0].id
const insertTeam = async () => (await q("INSERT INTO care_teams (name) VALUES ('Nhóm tổng hợp') RETURNING id"))[0].id
const insertPatient = async (teamId) =>
  (
    await q(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2024-01-01', 'nu', 'Teo đường mật', $2) RETURNING id",
      [`T-${randomUUID()}`, teamId],
    )
  )[0].id
const insertGrant = (staffId, patientId, expiresAt, revokedAt = null) =>
  q(
    "INSERT INTO access_grants (staff_id, patient_id, kind, reason, expires_at, revoked_at) VALUES ($1, $2, 'breakGlass', 'Cấp cứu ngoài giờ, cần xem hồ sơ', $3, $4)",
    [staffId, patientId, expiresAt, revokedAt],
  )

/** Pairs in scope at `now` for these staff, the way callers must read the view. */
const scope = async (staffIds, now) =>
  (
    await q(
      `SELECT staff_id, patient_id FROM access_patient_scope_v
       WHERE staff_id = ANY($1) AND (valid_until IS NULL OR valid_until > $2) ORDER BY 1, 2`,
      [staffIds, now],
    )
  ).map((r) => `${r.staff_id}:${r.patient_id}`)

const decryptOrNull = (cipher, context) => (cipher ? crypto.decrypt(cipher, context) : null)
// Row → contract shape; the patients service (M1-L10) owns this mapping later.
const toDetail = (r) => ({
  id: r.id,
  code: r.code,
  name: r.name,
  dob: r.dob,
  sex: r.sex,
  bloodGroup: r.bloodGroup,
  diagnosis: r.diagnosis,
  teamId: r.teamId,
  hospitalCode: r.hospitalCode,
  doctorId: r.doctorId,
  transplantedAt: r.transplantedAt?.toISOString() ?? null,
  address: decryptOrNull(r.addressEnc, `patients.address_enc:${r.id}`),
  insuranceNo: decryptOrNull(r.insuranceNoEnc, `patients.insurance_no_enc:${r.id}`),
  kasaiDate: r.kasaiDate,
  weightKg: r.weightKg,
  heightCm: r.heightCm,
  growthZ: r.growthZ,
  caregiver: null,
  emergencyContact: null,
  version: r.version,
})

test('a patient with only the FR-109 minimum fields round-trips into patientDetailSchema', async () => {
  const teamId = await insertTeam()
  const [row] = await db
    .insert(patients)
    .values({
      code: `T-${randomUUID()}`,
      name: 'Bé Tổng Hợp',
      dob: '2024-02-29',
      sex: 'nam',
      diagnosis: 'Teo đường mật',
      teamId,
    })
    .returning()
  const detail = patientDetailSchema.parse(toDetail(row))
  assert.equal(detail.version, 1)
  assert.equal(detail.dob, '2024-02-29')
  assert.equal(detail.address, null)
})

test('address and insurance number are stored encrypted and decrypt back', async () => {
  const teamId = await insertTeam()
  const id = randomUUID()
  const [row] = await db
    .insert(patients)
    .values({
      id,
      code: `T-${randomUUID()}`,
      name: 'Bé Tổng Hợp',
      dob: '2024-01-01',
      sex: 'nu',
      diagnosis: 'Teo đường mật',
      teamId,
      addressEnc: crypto.encrypt('Địa chỉ tổng hợp', `patients.address_enc:${id}`),
      insuranceNoEnc: crypto.encrypt('TE0000000000001', `patients.insurance_no_enc:${id}`),
    })
    .returning()
  assert.ok(!JSON.stringify(row).includes('TE0000000000001'))
  const detail = patientDetailSchema.parse(toDetail(row))
  assert.equal(detail.insuranceNo, 'TE0000000000001')
  assert.equal(detail.address, 'Địa chỉ tổng hợp')
})

test('scope view: team members see team patients; break-glass only while unrevoked and before expiry', async () => {
  const [teamA, teamB] = [await insertTeam(), await insertTeam()]
  const [doctorA, doctorB] = [await insertStaff(), await insertStaff()]
  await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2), ($3, $4)', [teamA, doctorA, teamB, doctorB])
  const [pA, pB1, pB2, pB3, pB4] = [
    await insertPatient(teamA),
    await insertPatient(teamB),
    await insertPatient(teamB),
    await insertPatient(teamB),
    await insertPatient(teamB),
  ]
  const now = new Date('2026-12-23T10:00:00.000Z')
  const ms = (d) => new Date(now.getTime() + d)
  await insertGrant(doctorA, pB1, ms(4 * 3_600_000)) // valid
  await insertGrant(doctorA, pB2, now) // expires exactly at now → out
  await insertGrant(doctorA, pB3, ms(-1)) // expired just before → out
  await insertGrant(doctorA, pB4, ms(3_600_000), ms(-60_000)) // revoked → out

  const expected = [`${doctorA}:${pA}`, `${doctorA}:${pB1}`].sort()
  assert.deepEqual(await scope([doctorA], now), expected)
  assert.deepEqual(await scope([doctorA], ms(-1)), [...expected, `${doctorA}:${pB2}`].sort())
  assert.deepEqual((await scope([doctorB], now)).length, 4)
})

test('scope view ignores role and account status (access.scopeFilter checks those, M1-L9)', async () => {
  const teamId = await insertTeam()
  const patientId = await insertPatient(teamId)
  const staff = [await insertStaff('admin', 'active'), await insertStaff('nurse', 'deactivated')]
  for (const s of staff) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, s])
  assert.deepEqual(await scope(staff, new Date()), staff.map((s) => `${s}:${patientId}`).sort())
})

test('seed is idempotent, synthetic, covers every role and status, and encrypts TOTP secrets', async () => {
  const counts = async () =>
    (
      await q(`SELECT (SELECT count(*) FROM care_teams WHERE name LIKE '%(tổng hợp)')::int AS teams,
                      (SELECT count(*) FROM staff_users WHERE id::text LIKE '00000000-0000-4000-8000-%')::int AS staff,
                      (SELECT count(*) FROM patients WHERE code LIKE 'G_-9%')::int AS patients`)
    )[0]
  await seed(db, crypto)
  const first = await counts()
  await seed(db, crypto)
  assert.deepEqual(await counts(), first)
  assert.deepEqual(first, { teams: 2, staff: 9, patients: 4 })

  const staff = await q("SELECT * FROM staff_users WHERE id::text LIKE '00000000-0000-4000-8000-%'")
  assert.deepEqual(new Set(staff.map((s) => s.role)), new Set(['nurse', 'doctor', 'head', 'admin']))
  assert.deepEqual(new Set(staff.map((s) => s.status)), new Set(['active', 'locked', 'invited', 'deactivated']))
  for (const s of staff.filter((x) => x.mfa)) {
    const secret = crypto.decrypt(s.totp_secret_enc, `staff_users.totp_secret_enc:${s.id}`)
    assert.match(secret, /^[A-Z2-7]{32}$/)
    assert.ok(!s.totp_secret_enc.includes(secret))
  }
  assert.ok(staff.every((s) => /^0900\d{6}$/.test(crypto.decrypt(s.phone_enc, `staff_users.phone_enc:${s.id}`))))
  // Other files leave `onCall` grants in the shared database: count only those of the seeded staff (OQ-033).
  const onCall = await q(
    "SELECT id FROM access_grants WHERE kind <> 'breakGlass' AND staff_id::text LIKE '00000000-0000-4000-8000-%'",
  )
  assert.equal(onCall.length, 0)

  // M4-L5: every SRS 4.1a status in both modes, once each.
  const appts = await q(
    "SELECT status, mode, count(*)::int AS n FROM appointments WHERE id::text LIKE '00000000-0000-4000-8000-%' GROUP BY 1, 2",
  )
  assert.equal(appts.length, 8)
  assert.ok(appts.every((a) => a.n === 1))
})
