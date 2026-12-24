// M4-L7c: LiveKit room operations (FR-1302; D-11, D-20, D-33; OQ-091, OQ-093; HZ-51, HZ-63, HZ-64) against the HTTP
// stub of the LiveKit server API — second device deny/allow/rejoin/first device left, `listParticipants` down → 503,
// `deleteRoom` after `huy`/`hoanTat` and its failure path (still 200 + audit `video.roomCloseFailed` with the id only),
// and the `removeParticipant(patientId, accountId)` facade. Synthetic data only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, afterEach, beforeAll, inject, test } from 'vitest'
import { startLivekitStub } from './livekit-stub.mjs'

const livekit = await startLivekitStub()
// D-32: LiveKit vars per test file, after env.mjs (dev-only placeholders).
const LIVEKIT = {
  VIDEO_PROVIDER: 'livekit',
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
const { errorEnvelopeSchema } = require('@liver-care/contracts')

// Appointment time: real now to the second, so the window is open and `hoanTat` is allowed (not before the time).
const T0 = Math.floor(Date.now() / 1000) * 1000

let app
let url
let db
let env
let tokenService
let rooms
const p = {}
const who = {}

const q = async (text, params) => (await db.$client.query(text, params)).rows
const one = async (text, params) => (await q(text, params))[0].id
const tokenOf = async (key) => {
  const { id, kind } = who[key]
  const tokens = await db.transaction((tx) =>
    kind === 'staff'
      ? tokenService.startSession(tx, id, new Date())
      : tokenService.startPatientSession(tx, id, new Date()),
  )
  return tokens.accessToken
}
const post = async (path, as, body) => {
  const res = await fetch(`${url}/v1${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${await tokenOf(as)}` },
    body: JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}
const join = (aid, as, deviceId) => post(`/appointments/${aid}/video-token`, as, { deviceId })
const move = (aid, as, body) => post(`/appointments/${aid}/status`, as, body)
const appointment = (patientKey, mode = 'video') =>
  one(
    "INSERT INTO appointments (patient_id, at, kind, mode, status, created_by) VALUES ($1, $2, 'taiKham', $3, 'daXacNhan', $1) RETURNING id",
    [p[patientKey], new Date(T0), mode],
  )
const expectError = (res, status, code, label) => {
  assert.equal(res.status, status, label)
  assert.equal(errorEnvelopeSchema.parse(res.body).code, code, label)
}
const identityOf = async (res) =>
  (await new TokenVerifier(LIVEKIT.LIVEKIT_API_KEY, LIVEKIT.LIVEKIT_API_SECRET).verify(res.body.token)).sub
const calls = (method) => livekit.calls.filter((c) => c.method === method)
const closeFailures = (aid) =>
  q(
    "SELECT outcome, reason, patient_id, detail, actor_id FROM audit_events WHERE action = 'video.roomCloseFailed' AND target_id = $1",
    [aid],
  )

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB } = require('../../dist/platform/db.js')
  const { ENV } = require('../../dist/platform/env.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  const { VideoRooms } = require('../../dist/modules/appointments/index.js')
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  env = app.get(ENV)
  tokenService = app.get(TokenService)
  rooms = app.get(VideoRooms)

  const team = await one("INSERT INTO care_teams (name) VALUES ('Nhóm A (M4-L7c)') RETURNING id")
  const tag = randomUUID().slice(0, 8)
  for (const key of ['A1', 'A2'])
    p[key] = await one(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2023-03-15', 'nu', 'Teo đường mật', $2) RETURNING id",
      [`${key}-${tag}`, team],
    )
  const doctor = await one(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, 'doctor', 'BS Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`],
  )
  await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [team, doctor])
  who.doctor = { id: doctor, kind: 'staff' }
  const mom = await one(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, 'active') RETURNING id",
    [`h_${randomUUID()}`],
  )
  for (const pk of ['A1', 'A2'])
    await q(
      "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, 'Mẹ', 'guardian', 'full', 'active')",
      [mom, p[pk]],
    )
  who.mom = { id: mom, kind: 'patient' }
})
afterEach(() => {
  livekit.reset()
  Object.assign(env, LIVEKIT, { VIDEO_SECOND_DEVICE: 'deny' })
})
afterAll(async () => {
  await app?.close()
  await livekit.close()
})

test('D-20 deny (default): other device of the account in the room → 403 SCOPE_DENIED otherDevice, audited', async () => {
  assert.equal(env.VIDEO_SECOND_DEVICE, 'deny', 'default is deny (OQ-091 interim)')
  const aid = await appointment('A1')
  const [first, second] = [randomUUID(), randomUUID()]
  assert.equal((await join(aid, 'mom', first)).status, 200, 'empty room')
  livekit.join(aid, who.mom.id, first)

  const res = await join(aid, 'mom', second)
  expectError(res, 403, 'SCOPE_DENIED', 'second device')
  assert.deepEqual(
    res.body.details.map(({ path, code }) => ({ path, code })),
    [{ path: 'reason', code: 'otherDevice' }],
  )
  const [audit] = await q(
    "SELECT outcome, reason FROM audit_events WHERE action = 'appointment.videoToken' AND target_id = $1 ORDER BY at DESC, id DESC LIMIT 1",
    [aid],
  )
  assert.deepEqual({ ...audit }, { outcome: 'denied', reason: 'basis:caregiver:otherDevice' })
  assert.ok(
    calls('ListParticipants').every((c) => c.body.room === `appt-${aid}` && c.authorized),
    'asks LiveKit with a signed request for this room only',
  )

  // Same device may rejoin; another account is not affected.
  assert.equal(await identityOf(await join(aid, 'mom', first)), `${who.mom.id}:${first}`, 'same device rejoins')
  assert.equal((await join(aid, 'doctor', randomUUID())).status, 200, 'other account')
  // First device left → the other device may join.
  livekit.rooms.set(`appt-${aid}`, [])
  assert.equal(await identityOf(await join(aid, 'mom', second)), `${who.mom.id}:${second}`, 'first device left')
})

test('D-20 allow: both devices get a token with their own identity, nobody is removed', async () => {
  env.VIDEO_SECOND_DEVICE = 'allow'
  const aid = await appointment('A1')
  const [first, second] = [randomUUID(), randomUUID()]
  livekit.join(aid, who.mom.id, first)
  const res = await join(aid, 'mom', second)
  assert.equal(res.status, 200)
  assert.equal(await identityOf(res), `${who.mom.id}:${second}`)
  assert.equal(calls('RemoveParticipant').length, 0)
  assert.equal(livekit.rooms.get(`appt-${aid}`).length, 1, 'first device stays')
})

test('D-20: listParticipants fails → 503 SERVICE_UNAVAILABLE (closed), no token', async () => {
  const aid = await appointment('A1')
  livekit.fail.add('ListParticipants')
  expectError(await join(aid, 'mom', randomUUID()), 503, 'SERVICE_UNAVAILABLE', 'LiveKit down')
})

test('HZ-64: a token opens its room first, kept until the last token of the appointment expires', async () => {
  const aid = await appointment('A1')
  assert.equal((await join(aid, 'mom', randomUUID())).status, 200)
  const [{ body }] = calls('CreateRoom')
  assert.equal(body.name, `appt-${aid}`)
  // T0 + 60 min window + 60 min after it.
  const left = (T0 + 120 * 60_000 - Date.now()) / 1000
  for (const t of [body.emptyTimeout, body.departureTimeout]) assert.ok(t >= left && t < left + 60, `${t} vs ${left}`)

  livekit.fail.add('CreateRoom')
  expectError(await join(aid, 'mom', randomUUID()), 503, 'SERVICE_UNAVAILABLE', 'LiveKit down')
})

test('HZ-64: cancelled while a token is being issued → 403 notConfirmed, no token, room deleted again', async () => {
  for (const method of ['ListParticipants', 'CreateRoom']) {
    const aid = await appointment('A1')
    livekit.hooks[method] = async () => {
      delete livekit.hooks[method]
      assert.equal((await move(aid, 'doctor', { to: 'huy', version: 1, reason: 'Trùng lịch' })).status, 200)
    }
    const res = await join(aid, 'mom', randomUUID())
    expectError(res, 403, 'VIDEO_WINDOW_CLOSED', method)
    assert.equal(res.body.details[0].code, 'notConfirmed', method)
    assert.equal(livekit.rooms.has(`appt-${aid}`), false, `${method}: no room left`)
  }
})

test('ids in upper case mean the same appointment and device: normal token, identity the webhook can audit', async () => {
  const aid = await appointment('A1')
  const deviceId = randomUUID()
  const res = await join(aid.toUpperCase(), 'mom', deviceId.toUpperCase())
  assert.equal(res.status, 200, JSON.stringify(res.body))
  assert.equal(res.body.roomName, `appt-${aid}`)
  assert.equal(await identityOf(res), `${who.mom.id}:${deviceId}`)
})

test('D-11: huy and hoanTat delete room appt-{aid} after commit; in-person appointments make no LiveKit call', async () => {
  const cancelled = await appointment('A1')
  const done = await appointment('A1')
  livekit.join(cancelled, who.mom.id, randomUUID())
  livekit.join(done, who.mom.id, randomUUID())
  const res = await move(cancelled, 'doctor', { to: 'huy', version: 1, reason: 'Trùng lịch' })
  assert.equal(res.status, 200)
  assert.equal(res.body.status, 'huy')
  assert.equal((await move(done, 'doctor', { to: 'hoanTat', version: 1 })).status, 200)
  assert.deepEqual(
    calls('DeleteRoom').map((c) => c.body.room),
    [`appt-${cancelled}`, `appt-${done}`],
  )
  assert.equal(livekit.rooms.size, 0)
  assert.equal((await closeFailures(cancelled)).length, 0)

  // A room nobody opened: LiveKit answers not_found, which is the wanted state — no failure audit.
  const never = await appointment('A1')
  assert.equal((await move(never, 'doctor', { to: 'huy', version: 1, reason: 'Trùng lịch' })).status, 200)
  assert.equal((await closeFailures(never)).length, 0)

  livekit.reset()
  const inPerson = await appointment('A1', 'trucTiep')
  assert.equal((await move(inPerson, 'doctor', { to: 'huy', version: 1, reason: 'Trùng lịch' })).status, 200)
  assert.equal(livekit.calls.length, 0)
})

test('D-11: deleteRoom fails → still 200, status saved, audit video.roomCloseFailed with the id only', async () => {
  for (const [to, extra] of [
    ['huy', { reason: 'Trùng lịch' }],
    ['hoanTat', {}],
  ]) {
    const aid = await appointment('A1')
    livekit.join(aid, who.mom.id, randomUUID())
    livekit.fail.add('DeleteRoom')
    const res = await move(aid, 'doctor', { to, version: 1, ...extra })
    assert.equal(res.status, 200, to)
    assert.equal(res.body.status, to, to)
    const [row] = await q('SELECT status, version FROM appointments WHERE id = $1', [aid])
    assert.deepEqual({ ...row }, { status: to, version: 2 }, to)
    const audits = await closeFailures(aid)
    assert.equal(audits.length, 1, to)
    assert.deepEqual(
      { ...audits[0] },
      { outcome: 'denied', reason: null, patient_id: null, detail: null, actor_id: who.doctor.id },
      to,
    )
  }
})

test('D-33 facade removeParticipant(patientId, accountId): every device of that account in that patient only', async () => {
  const a1 = await appointment('A1')
  const a1b = await appointment('A1')
  const a2 = await appointment('A2')
  const [d1, d2, d3] = [randomUUID(), randomUUID(), randomUUID()]
  livekit.join(a1, who.mom.id, d1)
  livekit.join(a1, who.mom.id, d2)
  livekit.join(a1, who.doctor.id, randomUUID())
  livekit.join(a1b, who.mom.id, d3)
  livekit.join(a2, who.mom.id, randomUUID())

  assert.equal(await rooms.removeParticipant(p.A1, who.mom.id), 3)
  const ids = (aid) => livekit.rooms.get(`appt-${aid}`).map((x) => x.identity.split(':')[0])
  assert.deepEqual(ids(a1), [who.doctor.id], 'other account stays')
  assert.deepEqual(ids(a1b), [])
  assert.deepEqual(ids(a2), [who.mom.id], "other patient's room untouched")
  assert.ok(
    calls('ListRooms').every((c) => !c.body.names.includes(`appt-${a2}`)),
    "only this patient's rooms are looked up",
  )
  assert.equal(await rooms.removeParticipant(p.A1, who.mom.id), 0, 'nothing left to remove')

  await rooms.closeRoom(a2)
  assert.equal(livekit.rooms.has(`appt-${a2}`), false, 'closeRoom facade')
  await rooms.closeRoom(a2) // already gone: not an error
})
