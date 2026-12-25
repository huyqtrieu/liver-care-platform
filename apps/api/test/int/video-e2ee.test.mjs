// M4-L13: E2EE room key behind VIDEO_E2EE_ENABLED (FR-1303 SRS deviation GAP-34; D-15, D-18 — ADR-018 proposal,
// OQ-029 open; HZ-65). Flag off → no `e2ee`, no key row. Flag on → one random 32-byte key per appointment, the same for
// every participant, different across appointments, stored only as `platform/crypto` cipher text, never in the LiveKit
// JWT, audit, outbox or log (captured below); destroyed on huy/hoanTat and by the worker purge after the last token.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { afterAll, afterEach, beforeAll, inject, test } from 'vitest'
import { startLivekitStub } from './livekit-stub.mjs'

const livekit = await startLivekitStub()
const LIVEKIT = {
  VIDEO_PROVIDER: 'livekit',
  LIVEKIT_URL: livekit.url,
  LIVEKIT_PUBLIC_URL: 'ws://192.168.1.10:7880',
  LIVEKIT_API_KEY: 'devkey',
  LIVEKIT_API_SECRET: 'test-only-livekit-secret-0123456789',
}
// Every log line the app writes (pino via sonic-boom on fd 1/2, Nest's console logger on process.stdout/stderr) is
// captured and kept off the terminal.
Object.assign(process.env, LIVEKIT, { VIDEO_E2EE_ENABLED: 'true', LOG_LEVEL: 'trace' })
let logs = ''
const writeSync = fs.writeSync
fs.writeSync = (fd, chunk, ...rest) => {
  if (fd !== 1 && fd !== 2) return writeSync(fd, chunk, ...rest)
  logs += String(chunk)
  return Buffer.byteLength(String(chunk))
}
for (const stream of [process.stdout, process.stderr])
  stream.write = (chunk, ...rest) => {
    logs += String(chunk)
    rest.find((a) => typeof a === 'function')?.()
    return true
  }

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { TokenVerifier } = require('livekit-server-sdk')
const { videoTokenSchema } = require('@liver-care/contracts')

const HOUR = 3_600_000
const T0 = Math.floor(Date.now() / 1000) * 1000

let app
let url
let db
let env
let tokenService
let clock
let crypto
let purgeVideoRoomKeys
let patientId
const who = {}

const q = async (text, params) => (await db.$client.query(text, params)).rows
const one = async (text, params) => (await q(text, params))[0].id
const tokenOf = async (key) => {
  const { id, kind } = who[key]
  const tokens = await db.transaction((tx) =>
    kind === 'staff'
      ? tokenService.startSession(tx, id, clock.now())
      : tokenService.startPatientSession(tx, id, clock.now()),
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
const join = async (aid, as) => {
  const res = await post(`/appointments/${aid}/video-token`, as, { deviceId: randomUUID() })
  assert.equal(res.status, 200, `${as} joins`)
  return videoTokenSchema.parse(res.body)
}
const appointment = () =>
  one(
    "INSERT INTO appointments (patient_id, at, kind, mode, status, created_by) VALUES ($1, $2, 'taiKham', 'video', 'daXacNhan', $1) RETURNING id",
    [patientId, new Date(T0)],
  )
const keyRow = async (aid) =>
  (await q('SELECT key_enc, expires_at FROM video_e2ee_keys WHERE appointment_id = $1', [aid]))[0]
const at = (offsetMs) => {
  clock.now = () => new Date(T0 + offsetMs)
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB } = require('../../dist/platform/db.js')
  const { ENV } = require('../../dist/platform/env.js')
  const { FIELD_CRYPTO } = require('../../dist/platform/crypto.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  ;({ purgeVideoRoomKeys } = require('../../dist/modules/appointments/index.js'))
  ;({ clock } = require('../../dist/platform/clock.js'))
  app = configureApp(await NestFactory.create(AppModule))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  env = app.get(ENV)
  crypto = app.get(FIELD_CRYPTO)
  tokenService = app.get(TokenService)

  const team = await one("INSERT INTO care_teams (name) VALUES ('Nhóm A (M4-L13)') RETURNING id")
  patientId = await one(
    "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp E2', '2023-03-15', 'nu', 'Teo đường mật', $2) RETURNING id",
    [`E2-${randomUUID().slice(0, 8)}`, team],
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
  await q(
    "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, 'Mẹ', 'guardian', 'full', 'active')",
    [mom, patientId],
  )
  who.mom = { id: mom, kind: 'patient' }
})
afterEach(() => {
  clock.now = () => new Date()
  env.VIDEO_E2EE_ENABLED = true
})
afterAll(async () => {
  await app?.close()
  await livekit.close()
})

test('D-15: flag off → no e2ee field and no key row (as L7a/L10)', async () => {
  env.VIDEO_E2EE_ENABLED = false
  at(0)
  const aid = await appointment()
  const body = await join(aid, 'doctor')
  assert.equal(body.e2ee, undefined)
  assert.equal(await keyRow(aid), undefined)
})

test('D-18: one 32-byte key per appointment, same for both participants, different across appointments', async () => {
  at(0)
  const [a, b] = [await appointment(), await appointment()]
  const doctorA = await join(a, 'doctor')
  const momA = await join(a, 'mom')
  at(10 * 60_000)
  const doctorAgain = await join(a, 'doctor')
  const momB = await join(b, 'mom')
  const key = doctorA.e2ee.key
  assert.match(key, /^[A-Za-z0-9_-]{43}$/, 'base64url of 32 bytes, no padding')
  assert.equal(Buffer.from(key, 'base64url').length, 32)
  assert.equal(momA.e2ee.key, key)
  assert.equal(doctorAgain.e2ee.key, key, 'no rotation within one appointment')
  assert.notEqual(momB.e2ee.key, key)

  // Stored encrypted, bound to this appointment; expiresAt follows the latest token.
  const row = await keyRow(a)
  assert.ok(!row.key_enc.includes(key))
  assert.equal(crypto.decrypt(row.key_enc, `video_e2ee_keys.key_enc:${a}`), key)
  assert.throws(() => crypto.decrypt(row.key_enc, `video_e2ee_keys.key_enc:${b}`))
  assert.equal(row.expires_at.toISOString(), doctorAgain.expiresAt)

  // Never in the LiveKit JWT, the audit rows, the outbox or any log line.
  const verifier = new TokenVerifier(LIVEKIT.LIVEKIT_API_KEY, LIVEKIT.LIVEKIT_API_SECRET)
  for (const res of [doctorA, momA, doctorAgain]) {
    const claims = await verifier.verify(res.token)
    assert.ok(!JSON.stringify(claims).includes(key), 'decoded JWT')
    assert.ok(!res.token.includes(key), 'raw JWT')
  }
  const audits = await q(
    "SELECT row_to_json(a)::text AS t FROM audit_events a WHERE target_id = $1 AND action = 'appointment.videoToken'",
    [a],
  )
  assert.ok(audits.length >= 3)
  for (const { t } of audits) assert.ok(!t.includes(key), 'audit row')
  const outbox = await q('SELECT row_to_json(o)::text AS t FROM outbox o')
  for (const { t } of outbox) assert.ok(!t.includes(key), 'outbox row')
  assert.match(logs, /"statusCode":200/, 'the log capture sees the request lines')
  for (const k of [key, momB.e2ee.key]) assert.ok(!logs.includes(k), 'log')
})

test('D-18 destroy: hoanTat/huy delete the key; the worker purge deletes expired keys; an expired key is never reused', async () => {
  at(0)
  for (const [to, extra] of [
    ['hoanTat', {}],
    ['huy', { reason: 'Trùng lịch' }],
  ]) {
    const aid = await appointment()
    await join(aid, 'mom')
    assert.ok(await keyRow(aid), to)
    assert.equal((await post(`/appointments/${aid}/status`, 'doctor', { to, version: 1, ...extra })).status, 200, to)
    assert.equal(await keyRow(aid), undefined, to)
  }

  const aid = await appointment()
  const first = await join(aid, 'mom')
  await q('UPDATE video_e2ee_keys SET expires_at = $2 WHERE appointment_id = $1', [aid, new Date(T0 - HOUR)])
  // Read before the purge ran: the expired key is replaced, not handed out again.
  const second = await join(aid, 'doctor')
  assert.notEqual(second.e2ee.key, first.e2ee.key)
  const { expires_at: expiresAt } = await keyRow(aid)
  assert.equal(expiresAt.toISOString(), second.expiresAt)
  // Worker purge: one millisecond before expiry the key stays; at expiry it goes.
  await purgeVideoRoomKeys(db, new Date(expiresAt.getTime() - 1))
  assert.ok(await keyRow(aid))
  assert.ok((await purgeVideoRoomKeys(db, expiresAt)) >= 1)
  assert.equal(await keyRow(aid), undefined)
})
