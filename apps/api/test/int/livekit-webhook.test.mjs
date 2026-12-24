// M4-L7b: POST /v1/video/livekit-webhook (FR-1302; D-32, D-36; C-20; HZ-64) — no access token, LiveKit's signature
// (JWT with claim `sha256` of the raw body, signed as LiveKit does) instead: joined/left of `appt-{id}` → one audit row
// each, a resend writes nothing more, other rooms/events ignored, bad or missing signature → 401 `webhookSignature`
// with nothing written, 503 without LiveKit env. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, afterEach, beforeAll, inject, test } from 'vitest'

// D-32: LiveKit vars per test file, after env.mjs (dev-only placeholders).
const LIVEKIT = {
  LIVEKIT_URL: 'http://livekit:7880',
  LIVEKIT_PUBLIC_URL: 'ws://192.168.1.10:7880',
  LIVEKIT_API_KEY: 'devkey',
  LIVEKIT_API_SECRET: 'test-only-livekit-secret-0123456789',
}
Object.assign(process.env, LIVEKIT)

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { AccessToken } = require('livekit-server-sdk')
const { errorEnvelopeSchema } = require('@liver-care/contracts')

let app
let url
let db
let env
let patientId
let apptId
let nurseId
const DEVICE = randomUUID()

const q = async (text, params) => (await db.$client.query(text, params)).rows
/** What LiveKit sends: `Authorization` = JWT signed with the API key/secret, claim `sha256` = base64 SHA-256 of the body. */
const sign = async (body, secret = LIVEKIT.LIVEKIT_API_SECRET) => {
  const token = new AccessToken(LIVEKIT.LIVEKIT_API_KEY, secret, { ttl: '5m' })
  token.sha256 = createHash('sha256').update(body).digest('base64')
  return token.toJwt()
}
const post = async (body, authorization) => {
  const res = await fetch(`${url}/v1/video/livekit-webhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/webhook+json', ...(authorization && { authorization }) },
    body,
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : undefined }
}
const eventOf = (event, { room = `appt-${apptId}`, identity, id = `EV_${randomUUID()}` } = {}) =>
  JSON.stringify({
    id,
    event,
    createdAt: String(Math.floor(Date.now() / 1000)),
    room: { sid: 'RM_test', name: room },
    participant: {
      sid: 'PA_test',
      identity: identity ?? `${nurseId}:${DEVICE}`,
      name: 'NV Tổng Hợp',
      attributes: { accountId: nurseId, role: 'nurse', accessBasis: 'team' },
    },
  })
const audits = () =>
  q(
    "SELECT action, outcome, actor_kind, actor_id, actor_role, patient_id, target_id, reason, device FROM audit_events WHERE action LIKE 'video.participant%' ORDER BY at, id",
  )
const expect401 = (res, label) => {
  assert.equal(res.status, 401, label)
  const body = errorEnvelopeSchema.parse(res.body)
  assert.equal(body.code, 'AUTH_REQUIRED', label)
  assert.deepEqual(
    body.details?.map((d) => d.code),
    ['webhookSignature'],
    label,
  )
}
beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB } = require('../../dist/platform/db.js')
  const { ENV } = require('../../dist/platform/env.js')
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  env = app.get(ENV)
  const [team] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm (M4-L7b)') RETURNING id")
  ;[{ id: patientId }] = await q(
    "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp W1', '2023-03-15', 'nu', 'Teo đường mật', $2) RETURNING id",
    [`W1-${randomUUID().slice(0, 8)}`, team.id],
  )
  ;[{ id: apptId }] = await q(
    "INSERT INTO appointments (patient_id, at, kind, mode, status, created_by) VALUES ($1, now(), 'taiKham', 'video', 'daXacNhan', $1) RETURNING id",
    [patientId],
  )
  ;[{ id: nurseId }] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, 'nurse', 'NV Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`],
  )
})
afterEach(async () => {
  Object.assign(env, LIVEKIT)
  await q("DELETE FROM video_webhook_events WHERE event_id LIKE 'EV_%'")
})
afterAll(() => app?.close())

test('D-36: signed joined then left → one audit row each with account, device, appointment, patient and basis', async () => {
  const before = (await audits()).length
  for (const event of ['participant_joined', 'participant_left']) {
    const body = eventOf(event)
    assert.equal((await post(body, await sign(body))).status, 200, event)
  }
  const rows = (await audits()).slice(before)
  assert.deepEqual(
    rows.map((r) => r.action),
    ['video.participantJoined', 'video.participantLeft'],
  )
  for (const r of rows)
    assert.deepEqual(r, {
      ...r,
      outcome: 'ok',
      actor_kind: 'staff',
      actor_id: nurseId,
      actor_role: 'nurse',
      patient_id: patientId,
      target_id: apptId,
      reason: 'basis:team',
      device: DEVICE,
    })
})

test('D-36: a caregiver identity is audited as patientUser', async () => {
  const before = (await audits()).length
  const caregiverId = randomUUID()
  const body = JSON.stringify({
    ...JSON.parse(eventOf('participant_joined')),
    participant: {
      identity: `${caregiverId}:${DEVICE}`,
      attributes: { accountId: caregiverId, role: 'caregiver', accessBasis: 'caregiver' },
    },
  })
  assert.equal((await post(body, await sign(body))).status, 200)
  const [row] = (await audits()).slice(before)
  assert.equal(row.actor_kind, 'patientUser')
  assert.equal(row.actor_id, caregiverId)
  assert.equal(row.reason, 'basis:caregiver')
})

test('LiveKit resends: the same event id twice (also concurrently) writes one audit row', async () => {
  const before = (await audits()).length
  const body = eventOf('participant_joined')
  const auth = await sign(body)
  assert.equal((await post(body, auth)).status, 200)
  assert.equal((await post(body, auth)).status, 200)
  const racing = eventOf('participant_left')
  const racingAuth = await sign(racing)
  const statuses = await Promise.all([post(racing, racingAuth), post(racing, racingAuth)])
  assert.deepEqual(
    statuses.map((r) => r.status),
    [200, 200],
  )
  assert.equal((await audits()).length, before + 2)
})

test('other rooms, malformed identities and other events → 200, nothing written', async () => {
  const before = (await audits()).length
  for (const body of [
    eventOf('participant_joined', { room: 'lobby' }),
    eventOf('participant_joined', { room: `appt-${apptId}-x` }),
    eventOf('participant_joined', { room: 'appt-not-a-uuid' }),
    eventOf('participant_joined', { identity: nurseId }),
    eventOf('participant_left', { identity: `${nurseId}:phone` }),
    eventOf('room_started'),
    eventOf('track_published'),
  ])
    assert.equal((await post(body, await sign(body))).status, 200, body)
  assert.equal((await audits()).length, before)
})

test('C-20: missing, wrong-secret, tampered or non-raw signature → 401 webhookSignature, nothing written', async () => {
  const before = (await audits()).length
  const body = eventOf('participant_joined')
  const other = eventOf('participant_joined')
  expect401(await post(body), 'missing')
  expect401(await post(body, 'not-a-jwt'), 'garbage')
  expect401(await post(body, await sign(body, 'wrong-secret-wrong-secret-0123456789')), 'wrong secret')
  expect401(await post(body, await sign(other)), 'signature of another body')
  // A token without the body hash (an ordinary LiveKit join token) is not a webhook signature.
  expect401(
    await post(body, await new AccessToken(LIVEKIT.LIVEKIT_API_KEY, LIVEKIT.LIVEKIT_API_SECRET).toJwt()),
    'no sha256',
  )
  // Signed, but sent as application/json: the body is not the raw bytes LiveKit signed.
  const res = await fetch(`${url}/v1/video/livekit-webhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: await sign(body) },
    body,
  })
  expect401({ status: res.status, body: await res.json() }, 'application/json')
  assert.equal((await audits()).length, before)
  assert.equal((await q("SELECT count(*)::int AS n FROM video_webhook_events WHERE event_id LIKE 'EV_%'"))[0].n, 0)
})

test('D-32: LiveKit env missing → 503 SERVICE_UNAVAILABLE before any signature check', async () => {
  const body = eventOf('participant_joined')
  const auth = await sign(body)
  for (const name of Object.keys(LIVEKIT)) {
    env[name] = undefined
    for (const authorization of [auth, undefined]) {
      const res = await post(body, authorization)
      assert.equal(res.status, 503, name)
      assert.equal(errorEnvelopeSchema.parse(res.body).code, 'SERVICE_UNAVAILABLE', name)
    }
    Object.assign(env, LIVEKIT)
  }
})
