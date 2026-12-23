// M4-L5: GET /v1/appointments, /v1/patients/:id/appointments, /v1/appointments/:id — scope per role, IDOR across
// patients (D-07: out of scope → 404), staff list ↔ can('appointment:manage') (HZ-54), two identifiers in the detail
// (D-38), strict query (D-12). Fixture appointments sit in 2030 so the seed's rows never mix in. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { can } = require('@liver-care/core')
const {
  appointmentDetailSchema,
  appointmentListSchema,
  errorEnvelopeSchema,
  patientAppointmentListSchema,
} = require('@liver-care/contracts')

const RANGE = 'from=2030-01-01T00:00:00Z&to=2031-01-01T00:00:00Z'
const HOUR = 3_600_000

let app
let url
let db
let tokenService
let loadMe
const p = {}
const appt = {}
const who = {}

const q = async (text, params) => (await db.$client.query(text, params)).rows
const one = async (text, params) => (await q(text, params))[0].id
const get = async (path, as) => {
  const res = await fetch(`${url}/v1${path}`, { headers: { authorization: `Bearer ${who[as].token}` } })
  return { status: res.status, body: await res.json() }
}
const ids = (list) => list.data.map((a) => a.id).sort()
const idsOf = (...keys) => keys.map((k) => appt[k]).sort()

const staff = async (key, role, teamId = null) => {
  const id = await one(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`, role],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, id])
  const tokens = await db.transaction((tx) => tokenService.startSession(tx, id, new Date()))
  who[key] = { id, role, token: tokens.accessToken }
}
/** Caregiver with `[[patientKey, level, status]]` links. */
const caregiver = async (key, links) => {
  const id = await one(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, 'active') RETURNING id",
    [`h_${randomUUID()}`],
  )
  for (const [pk, level, status] of links)
    await q(
      "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, 'Mẹ', 'guardian', $3, $4)",
      [id, p[pk].id, level, status],
    )
  const tokens = await db.transaction((tx) => tokenService.startPatientSession(tx, id, new Date()))
  who[key] = { id, role: 'caregiver', token: tokens.accessToken }
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB } = require('../../dist/platform/db.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  ;({ loadMe } = require('../../dist/modules/access/index.js'))
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  tokenService = app.get(TokenService)

  const teamA = await one("INSERT INTO care_teams (name) VALUES ('Nhóm A (M4-L5)') RETURNING id")
  const teamB = await one("INSERT INTO care_teams (name) VALUES ('Nhóm B (M4-L5)') RETURNING id")
  const tag = randomUUID().slice(0, 8)
  for (const [key, teamId, dob] of [
    ['A1', teamA, '2023-03-15'],
    ['A2', teamA, '2022-11-02'],
    ['B1', teamB, '2024-06-20'],
    ['B2', teamB, '2021-01-09'],
  ]) {
    const id = await one(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, $2, $3, 'nu', 'Teo đường mật', $4) RETURNING id",
      [`${key}-${tag}`, `Bé Tổng Hợp ${key}`, dob, teamId],
    )
    p[key] = { id, teamId, code: `${key}-${tag}`, name: `Bé Tổng Hợp ${key}`, dob }
  }
  for (const [key, pk, at, status, mode] of [
    ['a1x', 'A1', '2030-03-01T02:00:00Z', 'choXacNhan', 'trucTiep'],
    ['a1y', 'A1', '2030-03-02T02:00:00Z', 'daXacNhan', 'video'],
    ['a1z', 'A1', '2030-03-03T02:00:00Z', 'huy', 'video'],
    ['a2', 'A2', '2030-03-04T02:00:00Z', 'hoanTat', 'trucTiep'],
    ['b1', 'B1', '2030-03-05T02:00:00Z', 'daXacNhan', 'video'],
    ['b2', 'B2', '2030-03-06T02:00:00Z', 'choXacNhan', 'trucTiep'],
  ])
    appt[key] = await one(
      "INSERT INTO appointments (patient_id, at, kind, mode, status, created_by) VALUES ($1, $2, 'taiKham', $3, $4, $1) RETURNING id",
      [p[pk].id, at, mode, status],
    )

  await staff('nurseA', 'nurse', teamA)
  await staff('doctorA', 'doctor', teamA)
  await staff('nurseB', 'nurse', teamB)
  await staff('doctorGrant', 'doctor')
  await staff('head', 'head')
  await staff('admin', 'admin')
  const grant = (patientKey, expiresAt, revokedAt = null) =>
    q(
      "INSERT INTO access_grants (staff_id, patient_id, kind, reason, expires_at, revoked_at) VALUES ($1, $2, 'breakGlass', 'Cấp cứu ngoài giờ, cần xem hồ sơ', $3, $4)",
      [who.doctorGrant.id, p[patientKey].id, expiresAt, revokedAt],
    )
  await grant('B1', new Date(Date.now() + 4 * HOUR))
  await grant('A1', new Date(Date.now() - HOUR))
  await grant('A2', new Date(Date.now() + HOUR), new Date(Date.now() - 60_000))

  await caregiver('mom', [['A1', 'full', 'active']])
  await caregiver('grandma', [['A1', 'view', 'active']])
  await caregiver('revoked', [['A1', 'full', 'revoked']])
  await caregiver('other', [['B1', 'full', 'active']])
})
afterAll(() => app?.close())

test('staff list: each role sees only in-scope appointments; caregiver and admin → 403', async () => {
  const expected = {
    nurseA: idsOf('a1x', 'a1y', 'a1z', 'a2'),
    doctorA: idsOf('a1x', 'a1y', 'a1z', 'a2'),
    nurseB: idsOf('b1', 'b2'),
    doctorGrant: idsOf('b1'),
    head: Object.values(appt).sort(),
  }
  for (const [key, want] of Object.entries(expected)) {
    const res = await get(`/appointments?${RANGE}&pageSize=100`, key)
    assert.equal(res.status, 200, key)
    const list = appointmentListSchema.parse(res.body)
    assert.deepEqual(ids(list), want, key)
    assert.equal(list.pagination.totalItems, want.length, key)
  }
  for (const key of ['mom', 'grandma', 'admin']) {
    const res = await get(`/appointments?${RANGE}`, key)
    assert.equal(res.status, 403, key)
    assert.equal(errorEnvelopeSchema.parse(res.body).code, 'SCOPE_DENIED', key)
  }
})

test("HZ-54: the staff list's SQL scope agrees with can('appointment:manage') for every staff member", async () => {
  const fixture = Object.entries(appt).map(([key, id]) => ({ id, patient: p[key.slice(0, 2).toUpperCase()] }))
  for (const key of ['nurseA', 'doctorA', 'nurseB', 'doctorGrant', 'head']) {
    const now = new Date()
    const me = { ...who[key], kind: 'staff', status: 'active', links: [], ...(await loadMe(db, who[key].id, now)) }
    const want = fixture.filter((a) => can(me, 'appointment:manage', a.patient, now)).map((a) => a.id)
    const list = appointmentListSchema.parse((await get(`/appointments?${RANGE}&pageSize=100`, key)).body)
    assert.deepEqual(ids(list), want.sort(), key)
  }
})

test('staff list items carry the patient from the patients facade, no more', async () => {
  const list = appointmentListSchema.parse((await get(`/appointments?${RANGE}&pageSize=100`, 'nurseA')).body)
  const row = list.data.find((a) => a.id === appt.a2)
  assert.deepEqual(row.patient, { id: p.A2.id, code: p.A2.code, displayName: p.A2.name })
  assert.equal(row.status, 'hoanTat')
  assert.equal(row.at, '2030-03-04T02:00:00.000Z')
  assert.deepEqual(Object.keys(row.patient).sort(), ['code', 'displayName', 'id'])
})

test('filters: status, `from` inclusive, `to` exclusive; pages ordered by time', async () => {
  const byStatus = appointmentListSchema.parse((await get(`/appointments?${RANGE}&status=huy`, 'nurseA')).body)
  assert.deepEqual(ids(byStatus), idsOf('a1z'))
  // a1y is at exactly 2030-03-02T02:00Z: included as `from`, excluded as `to`.
  const from = appointmentListSchema.parse(
    (await get('/appointments?from=2030-03-02T02:00:00Z&to=2030-03-03T02:00:00Z', 'nurseA')).body,
  )
  assert.deepEqual(ids(from), idsOf('a1y'))
  const before = appointmentListSchema.parse(
    (await get('/appointments?from=2030-03-01T02:00:00.001Z&to=2030-03-02T02:00:00Z', 'nurseA')).body,
  )
  assert.deepEqual(ids(before), [])
  const page2 = appointmentListSchema.parse((await get(`/appointments?${RANGE}&page=2&pageSize=3`, 'nurseA')).body)
  assert.deepEqual(page2.pagination, { page: 2, pageSize: 3, totalItems: 4, totalPages: 2 })
  assert.deepEqual(
    page2.data.map((a) => a.id),
    [appt.a2],
  )
})

test('query is strict: an unknown or malformed parameter → 400 VALIDATION_FAILED on both lists', async () => {
  for (const path of [
    `/appointments?${RANGE}&patientId=${p.B1.id}`,
    '/appointments?status=vangMat',
    '/appointments?from=2030-01-01',
    `/patients/${p.A1.id}/appointments?teamId=x`,
  ]) {
    const res = await get(path, 'nurseA')
    assert.equal(res.status, 400, path)
    assert.equal(errorEnvelopeSchema.parse(res.body).code, 'VALIDATION_FAILED', path)
  }
})

test('per-patient list: in-scope staff and active links (full or view) → 200; others → 404; admin → 403', async () => {
  for (const key of ['nurseA', 'doctorA', 'head', 'mom', 'grandma']) {
    const res = await get(`/patients/${p.A1.id}/appointments`, key)
    assert.equal(res.status, 200, key)
    assert.deepEqual(ids(patientAppointmentListSchema.parse(res.body)), idsOf('a1x', 'a1y', 'a1z'), key)
  }
  for (const key of ['nurseB', 'doctorGrant', 'revoked', 'other']) {
    const res = await get(`/patients/${p.A1.id}/appointments`, key)
    assert.equal(res.status, 404, key)
    assert.equal(errorEnvelopeSchema.parse(res.body).code, 'NOT_FOUND', key)
  }
  assert.equal((await get(`/patients/${p.B1.id}/appointments`, 'doctorGrant')).status, 200)
  assert.equal((await get(`/patients/${randomUUID()}/appointments`, 'head')).status, 404)
  assert.equal((await get(`/patients/${p.A1.id}/appointments`, 'admin')).status, 403)
})

test('detail: two identifiers (D-38) for anyone with record:read on its patient', async () => {
  for (const key of ['nurseA', 'head', 'mom', 'grandma']) {
    const res = await get(`/appointments/${appt.a1y}`, key)
    assert.equal(res.status, 200, key)
    const detail = appointmentDetailSchema.parse(res.body)
    assert.deepEqual(detail.patient, { id: p.A1.id, code: p.A1.code, fullName: p.A1.name, dateOfBirth: p.A1.dob })
    assert.equal(detail.mode, 'video')
    assert.equal(detail.version, 1)
  }
  assert.equal((await get(`/appointments/${appt.b1}`, 'doctorGrant')).status, 200)
})

test('detail IDOR (D-07): out of scope is 404 like a missing id, audited as denied; admin → 403', async () => {
  const cases = [
    ['nurseB', 'a1y'],
    ['other', 'a1y'],
    ['mom', 'b1'],
    ['revoked', 'a1x'],
    ['doctorGrant', 'a1x'], // grant expired
    ['doctorGrant', 'a2'], // grant revoked
  ]
  for (const [key, a] of cases) {
    const res = await get(`/appointments/${appt[a]}`, key)
    assert.equal(res.status, 404, `${key} ${a}`)
    assert.equal(errorEnvelopeSchema.parse(res.body).code, 'NOT_FOUND', `${key} ${a}`)
  }
  const missing = await get(`/appointments/${randomUUID()}`, 'head')
  assert.equal(missing.status, 404)
  assert.deepEqual(
    Object.keys(missing.body).sort(),
    Object.keys((await get(`/appointments/${appt.b1}`, 'nurseA')).body).sort(),
  )
  const [audit] = await q(
    "SELECT outcome, patient_id FROM audit_events WHERE action = 'appointment.read' AND actor_id = $1",
    [who.nurseB.id],
  )
  assert.deepEqual(audit, { outcome: 'denied', patient_id: p.A1.id })
  assert.equal((await get(`/appointments/${appt.a1y}`, 'admin')).status, 403)
  assert.equal((await get('/appointments/not-a-uuid', 'head')).status, 400)
})
