// M4-L7a: POST /v1/appointments/:id/video-token (FR-1302; D-04, D-05, D-06, D-32, D-35; HZ-63, HZ-64) — `video:join`
// per role incl. break-glass and `head` of another team, out of scope → 404, window edges on the server clock
// (`platform/clock`, exact to the second), TTL on both sides of the `min`, decoded token (identity, room, attributes,
// no `canUpdateOwnMetadata`, no patient data), audit with the access basis, 503 without LiveKit env. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, afterEach, beforeAll, inject, test } from 'vitest'
import { startLivekitStub } from './livekit-stub.mjs'
import { insertReport } from './report-fixture.mjs'

// M4-L7c: the token flow now asks LiveKit who is in the room (D-20), so LIVEKIT_URL points at the stub.
const livekit = await startLivekitStub()
// D-32: LiveKit vars per test file, after env.mjs (dev-only placeholders).
const LIVEKIT = {
  LIVEKIT_URL: livekit.url,
  LIVEKIT_PUBLIC_URL: 'ws://192.168.1.10:7880',
  LIVEKIT_API_KEY: 'devkey',
  LIVEKIT_API_SECRET: 'test-only-livekit-secret-0123456789',
}
Object.assign(process.env, LIVEKIT)

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { TokenVerifier } = require('livekit-server-sdk')
const { errorEnvelopeSchema, videoTokenSchema } = require('@liver-care/contracts')

const MIN = 60_000
const HOUR = 60 * MIN
// Appointment time: real now to the second, so break-glass grants (DB clock) and the window clock agree.
const T0 = Math.floor(Date.now() / 1000) * 1000

let app
let url
let db
let env
let tokenService
let clock
const p = {}
const appt = {}
const who = {}

const q = async (text, params) => (await db.$client.query(text, params)).rows
const one = async (text, params) => (await q(text, params))[0].id
/** A fresh session at the current fake clock per call, so access expiry and idle never get in the way. */
const tokenOf = async (key) => {
  const { id, kind } = who[key]
  const tokens = await db.transaction((tx) =>
    kind === 'staff'
      ? tokenService.startSession(tx, id, clock.now())
      : tokenService.startPatientSession(tx, id, clock.now()),
  )
  return tokens.accessToken
}
const join = async (apptKey, as, body = { deviceId: randomUUID() }) => {
  const res = await fetch(`${url}/v1/appointments/${appt[apptKey] ?? apptKey}/video-token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${await tokenOf(as)}` },
    body: JSON.stringify(body),
  })
  return { status: res.status, headers: res.headers, body: await res.json() }
}
const at = (offsetMs) => {
  clock.now = () => new Date(T0 + offsetMs)
}
const expectError = (res, status, code, label) => {
  assert.equal(res.status, status, label)
  assert.equal(errorEnvelopeSchema.parse(res.body).code, code, label)
}
const lastAudit = async (apptKey) =>
  (
    await q(
      "SELECT outcome, reason, actor_id, patient_id, category FROM audit_events WHERE action = 'appointment.videoToken' AND target_id = $1 ORDER BY at DESC, id DESC LIMIT 1",
      [appt[apptKey] ?? apptKey],
    )
  )[0]
const verify = (token) => new TokenVerifier(LIVEKIT.LIVEKIT_API_KEY, LIVEKIT.LIVEKIT_API_SECRET).verify(token)

const staff = async (key, role, teamId = null) => {
  const id = await one(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`, role],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, id])
  who[key] = { id, role, kind: 'staff' }
}
/** Caregiver with `[[patientKey, level, status, relation]]` links; the account name is the child's on purpose. */
const caregiver = async (key, links) => {
  const id = await one(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Bé Tổng Hợp A1', 'x', $1, 'active') RETURNING id",
    [`h_${randomUUID()}`],
  )
  for (const [pk, level, status, relation = 'Mẹ'] of links)
    await q(
      "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, $3, 'guardian', $4, $5)",
      [id, p[pk].id, relation, level, status],
    )
  who[key] = { id, role: 'caregiver', kind: 'patient' }
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB } = require('../../dist/platform/db.js')
  const { ENV } = require('../../dist/platform/env.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  ;({ clock } = require('../../dist/platform/clock.js'))
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  env = app.get(ENV)
  tokenService = app.get(TokenService)

  const teamA = await one("INSERT INTO care_teams (name) VALUES ('Nhóm A (M4-L7a)') RETURNING id")
  const teamB = await one("INSERT INTO care_teams (name) VALUES ('Nhóm B (M4-L7a)') RETURNING id")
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
      code: `${key}-${tag}`,
      name: `Bé Tổng Hợp ${key}`,
    }
  for (const [key, pk, status, mode] of [
    ['ok', 'A1', 'daXacNhan', 'video'],
    ['pending', 'A1', 'choXacNhan', 'video'],
    ['cancelled', 'A1', 'huy', 'video'],
    ['done', 'A1', 'hoanTat', 'video'],
    ['inPerson', 'A1', 'daXacNhan', 'trucTiep'],
    ['b1', 'B1', 'daXacNhan', 'video'],
  ])
    appt[key] = await one(
      "INSERT INTO appointments (patient_id, at, kind, mode, status, created_by) VALUES ($1, $2, 'taiKham', $3, $4, $1) RETURNING id",
      [p[pk].id, new Date(T0), mode, status],
    )

  await staff('nurseA', 'nurse', teamA)
  await staff('doctorA', 'doctor', teamA)
  await staff('headA', 'head', teamA)
  await staff('head', 'head')
  await staff('nurseB', 'nurse', teamB)
  await staff('doctorGrant', 'doctor')
  await staff('doctorExpired', 'doctor')
  await staff('doctorRevoked', 'doctor')
  await staff('admin', 'admin')
  const grant = (key, expiresAt, revokedAt = null) =>
    q(
      "INSERT INTO access_grants (staff_id, patient_id, kind, reason, expires_at, revoked_at) VALUES ($1, $2, 'breakGlass', 'Cấp cứu ngoài giờ, cần xem hồ sơ', $3, $4)",
      [who[key].id, p.A1.id, expiresAt, revokedAt],
    )
  await grant('doctorGrant', new Date(Date.now() + 4 * HOUR))
  await grant('doctorExpired', new Date(Date.now() - HOUR))
  await grant('doctorRevoked', new Date(Date.now() + HOUR), new Date(Date.now() - MIN))

  await caregiver('mom', [['A1', 'full', 'active']])
  await caregiver('self', [['A1', 'full', 'active', 'Bản thân']])
  await caregiver('grandma', [['A1', 'view', 'active', 'Bà']])
  await caregiver('revoked', [['A1', 'full', 'revoked']])
  await caregiver('other', [['B1', 'full', 'active']])
})
afterEach(() => {
  clock.now = () => new Date()
  Object.assign(env, LIVEKIT)
})
afterAll(async () => {
  await app?.close()
  await livekit.close()
})

test('SRS 6.7 / D-35: each role with video:join → 200, token carries identity, room, role and access basis', async () => {
  at(0)
  const cases = {
    nurseA: 'team',
    doctorA: 'team',
    headA: 'team',
    head: 'head',
    doctorGrant: 'breakGlass',
    mom: 'caregiver',
    self: 'caregiver',
    grandma: 'caregiver',
  }
  for (const [key, basis] of Object.entries(cases)) {
    const deviceId = randomUUID()
    const res = await join('ok', key, { deviceId })
    assert.equal(res.status, 200, key)
    assert.equal(res.headers.get('cache-control'), 'no-store', key)
    const body = videoTokenSchema.parse(res.body)
    assert.equal(body.url, LIVEKIT.LIVEKIT_PUBLIC_URL, key)
    assert.equal(body.roomName, `appt-${appt.ok}`, key)
    assert.equal(body.e2ee, undefined, `${key}: e2ee absent while the flag is off (D-15)`)
    assert.equal(body.expiresAt, new Date(T0 + 2 * HOUR).toISOString(), key)

    const claims = await verify(body.token)
    assert.equal(claims.sub, `${who[key].id}:${deviceId}`, key)
    assert.equal(claims.iss, LIVEKIT.LIVEKIT_API_KEY, key)
    assert.equal(claims.video.room, `appt-${appt.ok}`, key)
    assert.equal(claims.video.roomJoin, true, key)
    assert.notEqual(claims.video.canUpdateOwnMetadata, true, `${key}: never canUpdateOwnMetadata (D-04)`)
    // FR-1301 / M4-L15: no recording/egress or admin rights in a room token (recording is P2, FR-1304).
    for (const g of ['roomRecord', 'roomAdmin', 'roomCreate', 'roomList', 'ingressAdmin'])
      assert.notEqual(claims.video[g], true, `${key}: no ${g}`)
    assert.deepEqual(claims.attributes, { accountId: who[key].id, role: who[key].role, accessBasis: basis }, key)
    assert.equal(claims.metadata, undefined, key)
    // No patient data anywhere in the signed payload (D-04), even when the caregiver account is named after the child.
    const payload = JSON.stringify(claims)
    for (const phi of [p.A1.name, p.A1.code, '2023-03-15', p.A1.id]) assert.ok(!payload.includes(phi), `${key}: ${phi}`)

    const audit = await lastAudit('ok')
    assert.deepEqual(
      { ...audit },
      { outcome: 'ok', reason: `basis:${basis}`, actor_id: who[key].id, patient_id: p.A1.id, category: 'view' },
      key,
    )
  }
  assert.equal((await verify((await join('ok', 'self')).body.token)).name, 'Bản thân')
  assert.equal((await verify((await join('ok', 'nurseA')).body.token)).name, 'NV Tổng Hợp')
})

test('admin → 403; outside the team, expired or revoked break-glass, revoked link, other patient, unknown id → 404', async () => {
  at(0)
  expectError(await join('ok', 'admin'), 403, 'SCOPE_DENIED', 'admin')
  for (const key of ['nurseB', 'doctorExpired', 'doctorRevoked', 'revoked', 'other']) {
    expectError(await join('ok', key), 404, 'NOT_FOUND', key)
    const audit = await lastAudit('ok')
    assert.equal(audit.outcome, 'denied', key)
    assert.equal(audit.actor_id, who[key].id, key)
  }
  expectError(await join('b1', 'nurseA'), 404, 'NOT_FOUND', 'IDOR: other team appointment')
  const missing = randomUUID()
  expectError(await join(missing, 'nurseA'), 404, 'NOT_FOUND', 'unknown id')
  assert.equal((await lastAudit(missing)).patient_id, null)
})

test('D-05 window edges on the server clock: −10:00 and +60:00 open, −10:01 early, +60:01 late', async () => {
  const cases = [
    [-10 * MIN, 200],
    [-10 * MIN - 1000, 'early'],
    [60 * MIN, 200],
    [60 * MIN + 1000, 'late'],
  ]
  for (const [offset, want] of cases) {
    at(offset)
    const res = await join('ok', 'doctorA')
    if (want === 200) {
      assert.equal(res.status, 200, String(offset))
      continue
    }
    expectError(res, 403, 'VIDEO_WINDOW_CLOSED', String(offset))
    assert.deepEqual(
      res.body.details.map(({ path, code }) => ({ path, code })),
      [{ path: 'reason', code: want }],
    )
    assert.equal((await lastAudit('ok')).reason, `basis:team:${want}`)
  }
})

test('D-05: not daXacNhan → notConfirmed, not video → notVideo, even inside the window', async () => {
  at(0)
  for (const [key, reason] of [
    ['pending', 'notConfirmed'],
    ['cancelled', 'notConfirmed'],
    ['done', 'notConfirmed'],
    ['inPerson', 'notVideo'],
  ]) {
    const res = await join(key, 'mom')
    expectError(res, 403, 'VIDEO_WINDOW_CLOSED', key)
    assert.equal(res.body.details[0].code, reason, key)
    assert.equal((await lastAudit(key)).reason, `basis:caregiver:${reason}`, key)
  }
})

test('D-06 TTL on both sides of the min (chưa duyệt — OQ-090); a second call in the window issues a new token', async () => {
  const ttlOf = async (offset) => {
    at(offset)
    const res = await join('ok', 'nurseA')
    assert.equal(res.status, 200, String(offset))
    const claims = await verify(res.body.token)
    return { expiresAt: res.body.expiresAt, ttl: claims.exp - claims.nbf }
  }
  // −10 min: issue + 2 h wins.
  const early = await ttlOf(-10 * MIN)
  assert.equal(early.expiresAt, new Date(T0 + 110 * MIN).toISOString())
  assert.ok(Math.abs(early.ttl - 7200) <= 1, `ttl ${early.ttl}`)
  // +30 min: appointment + 60 + 60 min wins.
  const late = await ttlOf(30 * MIN)
  assert.equal(late.expiresAt, new Date(T0 + 120 * MIN).toISOString())
  assert.ok(Math.abs(late.ttl - 5400) <= 1, `ttl ${late.ttl}`)
  const oks = await q(
    "SELECT count(*)::int AS n FROM audit_events WHERE action = 'appointment.videoToken' AND target_id = $1 AND actor_id = $2 AND outcome = 'ok'",
    [appt.ok, who.nurseA.id],
  )
  assert.ok(oks[0].n >= 2)
})

test('FR-1007: a break-glass token ends with the grant; other roles keep the D-06 expiry', async () => {
  const [{ expires_at: before }] = await q('SELECT expires_at FROM access_grants WHERE staff_id = $1', [
    who.doctorGrant.id,
  ])
  const end = new Date(T0 + 5 * MIN)
  await q('UPDATE access_grants SET expires_at = $1 WHERE staff_id = $2', [end, who.doctorGrant.id])
  at(0)
  const res = await join('ok', 'doctorGrant')
  assert.equal(res.status, 200, JSON.stringify(res.body))
  assert.equal(res.body.expiresAt, end.toISOString())
  assert.equal((await join('ok', 'doctorA')).body.expiresAt, new Date(T0 + 2 * HOUR).toISOString())
  assert.equal((await lastAudit('ok')).reason, 'basis:team')
  // M5-L12: an on-call grant opens the room no longer than a break-glass one, and the audit names it.
  const [{ patient_id: patientId, id: grantId }] = await q('SELECT * FROM access_grants WHERE staff_id = $1', [
    who.doctorGrant.id,
  ])
  const reportId = await insertReport(q, patientId)
  const [{ id: alertId }] = await q(
    `INSERT INTO danger_alerts (report_id, patient_id, received_at, status, ack_by, ack_at)
     VALUES ($1, $2, now(), 'acknowledged', $3, now()) RETURNING id`,
    [reportId, patientId, who.doctorGrant.id],
  )
  await q("UPDATE access_grants SET kind = 'onCall', alert_id = $1 WHERE id = $2", [alertId, grantId])
  const duty = await join('ok', 'doctorGrant')
  assert.equal(duty.body.expiresAt, end.toISOString())
  assert.equal((await lastAudit('ok')).reason, 'basis:onCall')
  await q("UPDATE access_grants SET kind = 'breakGlass', alert_id = null WHERE id = $1", [grantId])
  await q('UPDATE access_grants SET expires_at = $1 WHERE staff_id = $2', [before, who.doctorGrant.id])
})

test('D-32: LiveKit env missing → 503 SERVICE_UNAVAILABLE; body is strict uuid', async () => {
  at(0)
  for (const name of Object.keys(LIVEKIT)) {
    env[name] = undefined
    expectError(await join('ok', 'nurseA'), 503, 'SERVICE_UNAVAILABLE', name)
    Object.assign(env, LIVEKIT)
  }
  for (const body of [{}, { deviceId: 'abc' }, { deviceId: randomUUID(), extra: 1 }])
    expectError(await join('ok', 'nurseA', body), 400, 'VALIDATION_FAILED', JSON.stringify(body))
})
