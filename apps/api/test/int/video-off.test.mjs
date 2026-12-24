// ADR-019, OQ-107: no VIDEO_PROVIDER → the API runs, video routes answer 503, no video visit can be
// booked and in-person visits work as before (FR-601, FR-1301; HZ-63). Synthetic data only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

delete process.env.VIDEO_PROVIDER

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { errorEnvelopeSchema } = require('@liver-care/contracts')

let app
let url
let db
let token
let patientId

const q = async (text, params) => (await db.$client.query(text, params)).rows
const post = async (path, body, headers = {}) => {
  const res = await fetch(`${url}/v1${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, ...headers },
    body: JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}
/** Booked while video was still on. */
const booked = async () =>
  (
    await q(
      "INSERT INTO appointments (patient_id, at, kind, mode, status, created_by) VALUES ($1, now(), 'taiKham', 'video', 'daXacNhan', $1) RETURNING id",
      [patientId],
    )
  )[0].id
const expectError = (res, status, code) => {
  assert.equal(res.status, status, JSON.stringify(res.body))
  assert.equal(errorEnvelopeSchema.parse(res.body).code, code)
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
  const [team] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm tắt video') RETURNING id")
  ;[{ id: patientId }] = await q(
    "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2023-03-15', 'nu', 'Teo đường mật', $2) RETURNING id",
    [`V-${randomUUID().slice(0, 8)}`, team.id],
  )
  const [doctor] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, 'doctor', 'BS Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`],
  )
  await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [team.id, doctor.id])
  const session = await db.transaction((tx) => app.get(TokenService).startSession(tx, doctor.id, new Date()))
  token = session.accessToken
})
afterAll(() => app?.close())

test('joining a room and the platform webhook → 503 SERVICE_UNAVAILABLE', async () => {
  expectError(
    await post(`/appointments/${await booked()}/video-token`, { deviceId: randomUUID() }),
    503,
    'SERVICE_UNAVAILABLE',
  )
  expectError(
    await post('/video/webhook', {}, { 'content-type': 'application/webhook+json' }),
    503,
    'SERVICE_UNAVAILABLE',
  )
})

test('GET /me says video is off', async () => {
  const res = await fetch(`${url}/v1/me`, { headers: { authorization: `Bearer ${token}` } })
  assert.equal((await res.json()).videoEnabled, false)
})

test('booking: video → 400 on `mode`, nothing saved; in person → booked, confirmed, cancelled', async () => {
  const count = async () =>
    (await q('SELECT count(*)::int AS n FROM appointments WHERE patient_id = $1', [patientId]))[0].n
  const before = await count()
  const body = { patientId, at: '2033-05-01T02:00:00Z', kind: 'taiKham' }
  const refused = await post('/appointments', { ...body, mode: 'video' })
  expectError(refused, 400, 'VALIDATION_FAILED')
  assert.deepEqual(
    refused.body.details.map(({ path, code }) => ({ path, code })),
    [{ path: 'mode', code: 'videoOff' }],
  )
  assert.equal(await count(), before)

  const { status, body: booked } = await post('/appointments', { ...body, mode: 'trucTiep' })
  assert.equal(status, 201, JSON.stringify(booked))
  const confirmed = await post(`/appointments/${booked.id}/status`, { to: 'daXacNhan', version: 1 })
  assert.equal(confirmed.body.status, 'daXacNhan')
  const cancelled = await post(`/appointments/${booked.id}/status`, { to: 'huy', version: 2, reason: 'Trùng lịch' })
  assert.equal(cancelled.body.status, 'huy')
})

test('a video appointment booked earlier is still completed and cancelled, with no failed room close', async () => {
  for (const body of [
    { to: 'hoanTat', version: 1 },
    { to: 'huy', version: 1, reason: 'Trùng lịch' },
  ]) {
    const id = await booked()
    const res = await post(`/appointments/${id}/status`, body)
    assert.equal(res.status, 200, JSON.stringify(res.body))
    assert.equal(res.body.status, body.to)
    assert.deepEqual(
      await q("SELECT 1 FROM audit_events WHERE action = 'video.roomCloseFailed' AND target_id = $1", [id]),
      [],
    )
  }
})
