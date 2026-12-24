// M4-L6: POST /v1/appointments and /v1/appointments/:id/status — SRS 4.1a through the core state machine (D-08), per
// role; denial → HTTP mapping; stale `version` → 409 (HZ-37); staff cancel needs a reason; caregiver booker-only cancel
// (D-22) and cancel deadline (D-23, default 0 — chưa duyệt); audit + `appointment.statusChanged.v1` in the same
// transaction (D-10, HZ-66). Fixture times in 2032 (outside appointments-read's 2030 range) unless the test is about
// "now". Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { appointmentSchema, errorEnvelopeSchema, patientAppointmentListSchema } = require('@liver-care/contracts')
const { appointmentStatusChangedEvent } = require('@liver-care/contracts/events')

const HOUR = 3_600_000

let app
let url
let db
let tokenService
const p = {}
const who = {}

const q = async (text, params) => (await db.$client.query(text, params)).rows
const one = async (text, params) => (await q(text, params))[0].id
const post = async (path, as, body) => {
  const res = await fetch(`${url}/v1${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${who[as].token}` },
    body: JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}
const book = (as, patientKey, extra = {}) =>
  post('/appointments', as, {
    patientId: p[patientKey].id,
    at: '2032-05-01T02:00:00Z',
    kind: 'taiKham',
    mode: 'trucTiep',
    ...extra,
  })
const move = (id, as, body) => post(`/appointments/${id}/status`, as, body)
/** Fixture row; `at` is SQL so "now" tests use the DB clock the server decides with. */
const insert = (patientKey, status, { at = "'2032-06-01T02:00:00Z'", createdBy } = {}) =>
  one(
    `INSERT INTO appointments (patient_id, at, kind, mode, status, created_by) VALUES ($1, ${at}, 'taiKham', 'video', $2, $3) RETURNING id`,
    [p[patientKey].id, status, createdBy ?? who.nurseA.id],
  )
const events = async (id) =>
  (
    await q(
      "SELECT envelope FROM outbox WHERE type = 'appointment.statusChanged.v1' AND envelope->>'aggregateId' = $1 ORDER BY created_at",
      [id],
    )
  ).map((r) => appointmentStatusChangedEvent.parse(r.envelope))
const audits = (id) =>
  q('SELECT action, outcome, reason, actor_id, patient_id FROM audit_events WHERE target_id = $1 ORDER BY at, id', [id])
const expectError = (res, status, code, label) => {
  assert.equal(res.status, status, label)
  assert.equal(errorEnvelopeSchema.parse(res.body).code, code, label)
}

const staff = async (key, role, teamId = null) => {
  const id = await one(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`, role],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, id])
  const tokens = await db.transaction((tx) => tokenService.startSession(tx, id, new Date()))
  who[key] = { id, token: tokens.accessToken }
}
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
  who[key] = { id, token: tokens.accessToken }
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB } = require('../../dist/platform/db.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  tokenService = app.get(TokenService)

  const teamA = await one("INSERT INTO care_teams (name) VALUES ('Nhóm A (M4-L6)') RETURNING id")
  const teamB = await one("INSERT INTO care_teams (name) VALUES ('Nhóm B (M4-L6)') RETURNING id")
  const tag = randomUUID().slice(0, 8)
  for (const [key, teamId] of [
    ['A1', teamA],
    ['B1', teamB],
  ])
    p[key] = {
      id: await one(
        "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, $2, '2023-03-15', 'nu', 'Teo đường mật', $3) RETURNING id",
        [`${key}-${tag}`, `Bé Tổng Hợp ${key}`, teamId],
      ),
    }
  await staff('nurseA', 'nurse', teamA)
  await staff('doctorA', 'doctor', teamA)
  await staff('nurseB', 'nurse', teamB)
  await staff('doctorGrant', 'doctor')
  await staff('head', 'head')
  await staff('admin', 'admin')
  await q(
    "INSERT INTO access_grants (staff_id, patient_id, kind, reason, expires_at) VALUES ($1, $2, 'breakGlass', 'Cấp cứu ngoài giờ, cần xem hồ sơ', $3)",
    [who.doctorGrant.id, p.A1.id, new Date(Date.now() + 4 * HOUR)],
  )
  await caregiver('mom', [['A1', 'full', 'active']])
  await caregiver('dad', [['A1', 'full', 'active']])
  await caregiver('grandma', [['A1', 'view', 'active']])
  await caregiver('revoked', [['A1', 'full', 'revoked']])
})
afterAll(() => app?.close())

test('create: the same booking sent again (lost answer, double tap) returns the first one, no second row or event', async () => {
  const at = '2027-03-01T02:00:00.000Z'
  const same = { at, reason: 'Gửi lại' }
  const [a, b] = await Promise.all([book('mom', 'A1', same), book('mom', 'A1', same)])
  const again = await book('mom', 'A1', same)
  assert.deepEqual([a.status, b.status, again.status], [201, 201, 201])
  assert.deepEqual([b.body.id, again.body.id], [a.body.id, a.body.id])
  // Another person, or another time, is another booking.
  const dad = await book('dad', 'A1', same)
  const later = await book('mom', 'A1', { ...same, at: '2027-03-01T03:00:00.000Z' })
  assert.equal(new Set([a, dad, later].map((r) => r.body.id)).size, 3)
  const [{ n }] = await q('SELECT count(*)::int AS n FROM appointments WHERE patient_id = $1 AND at = $2', [
    p.A1.id,
    at,
  ])
  assert.equal(n, 2)
  const [{ events }] = await q(
    "SELECT count(*)::int AS events FROM outbox WHERE type = 'appointment.statusChanged.v1' AND envelope->>'aggregateId' = $1",
    [a.body.id],
  )
  assert.equal(events, 1)
  // After a cancel the same slot may be booked again.
  assert.equal((await move(a.body.id, 'mom', { to: 'huy', version: 1, reason: 'Bận' })).status, 200)
  assert.notEqual((await book('mom', 'A1', same)).body.id, a.body.id)
})

test('create: caregiver (full link) and in-scope staff → 201 choXacNhan, version 1, event from null, audit', async () => {
  for (const key of ['mom', 'nurseA', 'doctorA', 'doctorGrant', 'head']) {
    const res = await book(key, 'A1', { reason: 'Tái khám định kỳ' })
    assert.equal(res.status, 201, key)
    const a = appointmentSchema.parse(res.body)
    assert.equal(a.status, 'choXacNhan', key)
    assert.equal(a.version, 1, key)
    assert.equal(a.patientId, p.A1.id, key)
    const [created] = await q('SELECT created_by FROM appointments WHERE id = $1', [a.id])
    assert.equal(created.created_by, who[key].id, key)
    const [event] = await events(a.id)
    assert.deepEqual(event.payload, { appointmentId: a.id, from: null, to: 'choXacNhan' }, key)
    assert.equal(event.aggregateVersion, 1)
    assert.equal(event.actor.id, who[key].id)
    assert.deepEqual(await audits(a.id), [
      {
        action: 'appointment.create',
        outcome: 'ok',
        reason: 'status:null>choXacNhan',
        actor_id: who[key].id,
        patient_id: p.A1.id,
      },
    ])
  }
})

test('create denials: view link → 403; out of scope or revoked link → 404; admin → 403; nothing written', async () => {
  const before = (await q('SELECT count(*)::int AS n FROM appointments WHERE patient_id = $1', [p.A1.id]))[0].n
  expectError(await book('grandma', 'A1'), 403, 'SCOPE_DENIED', 'grandma')
  expectError(await book('nurseB', 'A1'), 404, 'NOT_FOUND', 'nurseB')
  expectError(await book('revoked', 'A1'), 404, 'NOT_FOUND', 'revoked')
  expectError(await book('mom', 'B1'), 404, 'NOT_FOUND', 'mom B1')
  expectError(await book('head', 'A1', { patientId: randomUUID() }), 404, 'NOT_FOUND', 'missing patient')
  expectError(await book('admin', 'A1'), 403, 'SCOPE_DENIED', 'admin')
  expectError(await book('nurseA', 'A1', { status: 'daXacNhan' }), 400, 'VALIDATION_FAILED', 'extra field')
  expectError(await book('nurseA', 'A1', { mode: 'phone' }), 400, 'VALIDATION_FAILED', 'bad mode')
  assert.equal((await q('SELECT count(*)::int AS n FROM appointments WHERE patient_id = $1', [p.A1.id]))[0].n, before)
  const [denied] = await q(
    "SELECT outcome, reason, patient_id FROM audit_events WHERE action = 'appointment.create' AND actor_id = $1",
    [who.grandma.id],
  )
  assert.deepEqual(denied, { outcome: 'denied', reason: 'status:null>choXacNhan:noPermission', patient_id: p.A1.id })
})

test('staff confirm → 200, version + 1, event and audit carry old → new', async () => {
  const id = await insert('A1', 'choXacNhan')
  const res = await move(id, 'nurseA', { to: 'daXacNhan', version: 1 })
  assert.equal(res.status, 200)
  const a = appointmentSchema.parse(res.body)
  assert.equal(a.status, 'daXacNhan')
  assert.equal(a.version, 2)
  const [event] = await events(id)
  assert.deepEqual(event.payload, { appointmentId: id, from: 'choXacNhan', to: 'daXacNhan' })
  assert.equal(event.aggregateVersion, 2)
  assert.deepEqual(await audits(id), [
    {
      action: 'appointment.transition',
      outcome: 'ok',
      reason: 'status:choXacNhan>daXacNhan',
      actor_id: who.nurseA.id,
      patient_id: p.A1.id,
    },
  ])
  for (const key of ['doctorA', 'doctorGrant', 'head']) {
    const other = await insert('A1', 'choXacNhan')
    assert.equal((await move(other, key, { to: 'daXacNhan', version: 1 })).status, 200, key)
  }
})

test('every denial: caregiver confirm/complete → 403; terminal or skipped move → 409; out of scope → 404', async () => {
  const pending = await insert('A1', 'choXacNhan')
  const confirmed = await insert('A1', 'daXacNhan', { at: "now() - interval '1 hour'" })
  expectError(await move(pending, 'mom', { to: 'daXacNhan', version: 1 }), 403, 'SCOPE_DENIED', 'mom confirm')
  expectError(await move(confirmed, 'mom', { to: 'hoanTat', version: 1 }), 403, 'SCOPE_DENIED', 'mom complete')
  expectError(await move(pending, 'grandma', { to: 'huy', version: 1 }), 403, 'SCOPE_DENIED', 'view link cancel')
  expectError(await move(pending, 'nurseA', { to: 'hoanTat', version: 1 }), 409, 'INVALID_TRANSITION', 'skip')
  for (const status of ['hoanTat', 'huy']) {
    const done = await insert('A1', status, { at: "now() - interval '1 hour'" })
    for (const to of ['daXacNhan', 'hoanTat', 'huy'])
      expectError(
        await move(done, 'head', { to, version: 1, reason: 'Khoa đổi lịch' }),
        409,
        'INVALID_TRANSITION',
        `${status}>${to}`,
      )
  }
  expectError(await move(pending, 'nurseB', { to: 'daXacNhan', version: 1 }), 404, 'NOT_FOUND', 'other team')
  expectError(await move(pending, 'revoked', { to: 'huy', version: 1 }), 404, 'NOT_FOUND', 'revoked link')
  expectError(await move(randomUUID(), 'head', { to: 'daXacNhan', version: 1 }), 404, 'NOT_FOUND', 'missing')
  expectError(await move(pending, 'admin', { to: 'daXacNhan', version: 1 }), 403, 'SCOPE_DENIED', 'admin')
  expectError(await move(pending, 'nurseA', { to: 'choXacNhan', version: 1 }), 400, 'VALIDATION_FAILED', 'to enum')
  expectError(await move(pending, 'nurseA', { to: 'daXacNhan' }), 400, 'VALIDATION_FAILED', 'no version')
  const [row] = await q('SELECT status, version FROM appointments WHERE id = $1', [pending])
  assert.deepEqual(row, { status: 'choXacNhan', version: 1 })
  assert.deepEqual(await events(pending), [])
  const denied = await audits(pending)
  assert.ok(denied.length > 0 && denied.every((r) => r.outcome === 'denied'))
  assert.ok(denied.some((r) => r.reason === 'status:choXacNhan>daXacNhan:noPermission'))
})

test('HZ-37: stale version → 409 VERSION_CONFLICT, nothing changes; the fresh version wins', async () => {
  const id = await insert('A1', 'choXacNhan')
  assert.equal((await move(id, 'nurseA', { to: 'daXacNhan', version: 1 })).status, 200)
  expectError(
    await move(id, 'doctorA', { to: 'huy', version: 1, reason: 'Trùng lịch' }),
    409,
    'VERSION_CONFLICT',
    'stale',
  )
  expectError(
    await move(id, 'doctorA', { to: 'huy', version: 3, reason: 'Trùng lịch' }),
    409,
    'VERSION_CONFLICT',
    'ahead',
  )
  assert.deepEqual((await q('SELECT status, version FROM appointments WHERE id = $1', [id]))[0], {
    status: 'daXacNhan',
    version: 2,
  })
  assert.equal((await events(id)).length, 1)
  assert.equal((await move(id, 'doctorA', { to: 'huy', version: 2, reason: 'Trùng lịch' })).status, 200)
})

test('HZ-37: two concurrent moves on one version → exactly one wins', async () => {
  const id = await insert('A1', 'choXacNhan')
  const results = await Promise.all([
    move(id, 'nurseA', { to: 'daXacNhan', version: 1 }),
    move(id, 'doctorA', { to: 'huy', version: 1, reason: 'Trùng lịch' }),
  ])
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
  assert.equal((await events(id)).length, 1)
  assert.equal((await q('SELECT version FROM appointments WHERE id = $1', [id]))[0].version, 2)
})

test('hoanTat edge: before the appointment time → 409 INVALID_TRANSITION; at or after it → 200', async () => {
  const early = await insert('A1', 'daXacNhan', { at: "now() + interval '3 seconds'" })
  expectError(await move(early, 'nurseA', { to: 'hoanTat', version: 1 }), 409, 'INVALID_TRANSITION', 'early')
  // `at` = the insert's DB instant, so the request's DB now is the same instant or later (exact second: core L2 tests).
  const onTime = await insert('A1', 'daXacNhan', { at: 'now()' })
  const res = await move(onTime, 'nurseA', { to: 'hoanTat', version: 1 })
  assert.equal(res.status, 200)
  assert.equal(res.body.status, 'hoanTat')
})

test('staff cancel needs a reason: missing or blank → 400; with one → cancelledBy + cancelReason, not in audit', async () => {
  const id = await insert('A1', 'daXacNhan')
  expectError(await move(id, 'nurseA', { to: 'huy', version: 1 }), 400, 'VALIDATION_FAILED', 'missing')
  expectError(await move(id, 'nurseA', { to: 'huy', version: 1, reason: '   ' }), 400, 'VALIDATION_FAILED', 'blank')
  const res = await move(id, 'nurseA', { to: 'huy', version: 1, reason: 'Bác sĩ nghỉ phép' })
  assert.equal(res.status, 200)
  const a = appointmentSchema.parse(res.body)
  assert.equal(a.cancelledBy, who.nurseA.id)
  assert.equal(a.cancelReason, 'Bác sĩ nghỉ phép')
  const rows = await audits(id)
  assert.ok(rows.every((r) => !r.reason.includes('nghỉ')))
  assert.ok(rows.some((r) => r.outcome === 'denied' && r.reason === 'status:daXacNhan>huy:reasonRequired'))
  const [event] = await events(id)
  assert.deepEqual(Object.keys(event.payload).sort(), ['appointmentId', 'from', 'to'])
})

test('D-22: only the booking caregiver cancels choXacNhan; no reason needed', async () => {
  const booked = appointmentSchema.parse((await book('mom', 'A1')).body)
  // M4-L9: the per-patient list tells the app who booked, so it hides the cancel the API would refuse.
  for (const [as, mine] of [
    ['mom', true],
    ['dad', false],
  ]) {
    const res = await fetch(`${url}/v1/patients/${p.A1.id}/appointments?pageSize=100`, {
      headers: { authorization: `Bearer ${who[as].token}` },
    })
    const row = patientAppointmentListSchema.parse(await res.json()).data.find((a) => a.id === booked.id)
    assert.equal(row.bookedByMe, mine, as)
  }
  expectError(await move(booked.id, 'dad', { to: 'huy', version: 1 }), 403, 'SCOPE_DENIED', 'not booker')
  const res = await move(booked.id, 'mom', { to: 'huy', version: 1 })
  assert.equal(res.status, 200)
  assert.equal(res.body.cancelledBy, who.mom.id)
  assert.equal(res.body.cancelReason, null)
  const staffBooked = await insert('A1', 'choXacNhan')
  expectError(await move(staffBooked, 'mom', { to: 'huy', version: 1 }), 403, 'SCOPE_DENIED', 'staff booked')
})

test('D-23: any full-link caregiver cancels daXacNhan before the appointment time (lead 0, chưa duyệt), not after', async () => {
  const future = await insert('A1', 'daXacNhan', { at: "now() + interval '1 hour'" })
  assert.equal((await move(future, 'dad', { to: 'huy', version: 1 })).status, 200)
  const past = await insert('A1', 'daXacNhan', { at: "now() - interval '1 second'" })
  expectError(await move(past, 'dad', { to: 'huy', version: 1 }), 403, 'SCOPE_DENIED', 'past deadline')
  const [denied] = (await audits(past)).filter((r) => r.outcome === 'denied')
  assert.equal(denied.reason, 'status:daXacNhan>huy:pastCancelDeadline')
})

test('40 parallel transitions on a pool of 10 all answer', async () => {
  const ids = await Promise.all(Array.from({ length: 40 }, () => insert('A1', 'choXacNhan')))
  const done = await Promise.all(ids.map((id) => move(id, 'nurseA', { to: 'daXacNhan', version: 1 })))
  assert.deepEqual([...new Set(done.map((r) => r.status))], [200])
})
