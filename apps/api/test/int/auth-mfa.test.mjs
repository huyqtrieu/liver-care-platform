// M1-L6: TOTP step, tokens, refresh rotation (FR-1001, FR-1002, FR-1008, NFR-013, NFR-014). Synthetic accounts only.

import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, afterEach, beforeAll, inject, test } from 'vitest'
import { TEST_ENV } from '../env.mjs'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { hash } = require('@node-rs/argon2')
const { generate, generateSecret } = require('otplib')
const { NestFactory } = require('@nestjs/core')
const { authTokensSchema, errorEnvelopeSchema } = require('@liver-care/contracts')

const PASSWORD = 'mat-khau-tong-hop-02'
const T0 = new Date('2026-12-23T08:00:00.000Z').getTime()
let app
let url
let clock
let crypto
let passwordHash

const q = async (text, params) =>
  (await app.get(require('../../dist/platform/db.js').DB).$client.query(text, params)).rows
const post = async (path, body) => {
  const res = await fetch(`${url}/v1${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}
const at = (ms) => {
  clock.now = () => new Date(T0 + ms)
}
const claimsOf = (jwt) => JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString())
const reasonOf = (body) => body.details?.find((d) => d.path === 'reason')?.code
const codeAt = (secret, ms, offset = 0) => generate({ secret, epoch: Math.floor((T0 + ms) / 1000) + offset })

/** An active doctor with a password and an encrypted TOTP secret; returns its id, username and plain secret. */
const makeStaff = async () => {
  const secret = generateSecret()
  const id = randomUUID()
  const username = `u_${randomUUID()}`
  await q(
    "INSERT INTO staff_users (id, username, role, name, status, mfa, password_hash, totp_secret_enc) VALUES ($1, $2, 'doctor', 'BS. Tổng Hợp', 'active', true, $3, $4)",
    [id, username, passwordHash, crypto.encrypt(secret, `staff_users.totp_secret_enc:${id}`)],
  )
  return { id, username, secret }
}
const challengeFor = async (staff) =>
  (await post('/auth/staff/login', { username: staff.username, password: PASSWORD })).body.challengeToken
const signIn = async (staff, ms = 0) => {
  at(ms)
  const challengeToken = await challengeFor(staff)
  const res = await post('/auth/staff/mfa', { challengeToken, code: await codeAt(staff.secret, ms) })
  assert.equal(res.status, 200, JSON.stringify(res.body))
  return res.body
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  ;({ clock } = require('../../dist/platform/clock.js'))
  const { fieldCrypto } = require('../../dist/platform/crypto.js')
  const { parseEnv } = require('../../dist/platform/env.js')
  crypto = fieldCrypto(parseEnv(TEST_ENV))
  passwordHash = await hash(PASSWORD)
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
})
afterEach(() => {
  clock.now = () => new Date()
})
afterAll(() => app?.close())

test('correct TOTP → token pair: minimal JWT claims, hashed refresh token, idle and session expiries, audit ok', async () => {
  const staff = await makeStaff()
  const tokens = authTokensSchema.parse(await signIn(staff))

  const claims = claimsOf(tokens.accessToken)
  assert.deepEqual(Object.keys(claims).sort(), ['exp', 'iat', 'jti', 'kind', 'sub'])
  assert.equal(claims.sub, staff.id)
  assert.equal(claims.kind, 'staff')
  const [session] = await q('SELECT id, started_at FROM staff_sessions WHERE staff_id = $1', [staff.id])
  assert.equal(claims.jti, session.id)
  assert.equal(tokens.accessExpiresAt, new Date(T0 + 15 * 60_000).toISOString())
  assert.equal(tokens.idleExpiresAt, new Date(T0 + 15 * 60_000).toISOString())
  assert.equal(tokens.sessionExpiresAt, new Date(T0 + 12 * 3_600_000).toISOString())

  const rows = await q('SELECT * FROM refresh_tokens WHERE staff_id = $1', [staff.id])
  assert.equal(rows.length, 1)
  assert.equal(rows[0].token_hash, crypto.hashToken(tokens.refreshToken))
  assert.ok(!JSON.stringify(rows).includes(tokens.refreshToken))

  const audit = await q("SELECT outcome FROM audit_events WHERE action = 'auth.mfa' AND actor_id = $1", [staff.id])
  assert.deepEqual(audit, [{ outcome: 'ok' }])
})

test('a challenge is single-use, expires after 5 minutes, and a used TOTP code never works twice', async () => {
  const staff = await makeStaff()
  at(0)
  const challengeToken = await challengeFor(staff)
  const code = await codeAt(staff.secret, 0)
  assert.equal((await post('/auth/staff/mfa', { challengeToken, code })).status, 200)
  assert.equal((await post('/auth/staff/mfa', { challengeToken, code })).status, 401)

  const second = await challengeFor(staff)
  assert.equal((await post('/auth/staff/mfa', { challengeToken: second, code })).status, 401, 'replayed code')

  const late = await challengeFor(staff)
  at(5 * 60_000)
  const res = await post('/auth/staff/mfa', { challengeToken: late, code: await codeAt(staff.secret, 5 * 60_000) })
  assert.equal(res.status, 401, 'expired challenge')
})

test('5 wrong codes → 401 each; the next try voids the challenge with 429 RATE_LIMITED (OQ-077 interim 5)', async () => {
  const staff = await makeStaff()
  at(0)
  const challengeToken = await challengeFor(staff)
  const good = await codeAt(staff.secret, 0)
  const wrong = good === '000000' ? '111111' : '000000'
  for (let i = 0; i < 5; i++) assert.equal((await post('/auth/staff/mfa', { challengeToken, code: wrong })).status, 401)
  const limited = await post('/auth/staff/mfa', { challengeToken, code: good })
  assert.equal(limited.status, 429)
  const envelope = errorEnvelopeSchema.parse(limited.body)
  assert.equal(envelope.code, 'RATE_LIMITED')
  assert.equal(typeof envelope.retryAfter, 'number')
  assert.equal((await post('/auth/staff/mfa', { challengeToken, code: good })).status, 401, 'challenge voided')
  const denied = await q(
    "SELECT count(*)::int AS n FROM audit_events WHERE action = 'auth.mfa' AND outcome = 'denied' AND actor_id = $1",
    [staff.id],
  )
  assert.equal(denied[0].n, 6)
})

test('refresh rotates; reusing a rotated token revokes the whole family and session (refreshReused)', async () => {
  const staff = await makeStaff()
  const first = await signIn(staff)
  at(60_000)
  const second = await post('/auth/refresh', { refreshToken: first.refreshToken })
  assert.equal(second.status, 200)
  assert.notEqual(second.body.refreshToken, first.refreshToken)
  assert.equal(second.body.idleExpiresAt, first.idleExpiresAt, 'refresh never extends the idle window')
  assert.equal(claimsOf(second.body.accessToken).jti, claimsOf(first.accessToken).jti)

  const reused = await post('/auth/refresh', { refreshToken: first.refreshToken })
  assert.equal(reused.status, 401)
  assert.equal(errorEnvelopeSchema.parse(reused.body).code, 'AUTH_REQUIRED')
  assert.equal(reasonOf(reused.body), 'refreshReused')
  assert.equal((await post('/auth/refresh', { refreshToken: second.body.refreshToken })).status, 401, 'family revoked')

  const [session] = await q('SELECT revoked_at FROM staff_sessions WHERE staff_id = $1', [staff.id])
  assert.ok(session.revoked_at)
  const live = await q('SELECT count(*)::int AS n FROM refresh_tokens WHERE staff_id = $1 AND revoked_at IS NULL', [
    staff.id,
  ])
  assert.equal(live[0].n, 0)
  const audit = await q("SELECT outcome FROM audit_events WHERE action = 'auth.refreshReuse' AND actor_id = $1", [
    staff.id,
  ])
  // Both presentations of a revoked token are audited: the rotated one and the one revoked with its family.
  assert.deepEqual(audit, [{ outcome: 'denied' }, { outcome: 'denied' }])
})

test('the staff session ends 12 hours after sign-in (sessionMax)', async () => {
  const staff = await makeStaff()
  const first = await signIn(staff)
  // Keep the session interactive near the cap, so idle (M1-L8) is not what ends it.
  await q('UPDATE staff_sessions SET last_activity_at = $1 WHERE staff_id = $2', [
    new Date(T0 + 12 * 3_600_000 - 60_000),
    staff.id,
  ])
  at(12 * 3_600_000 - 1)
  const before = await post('/auth/refresh', { refreshToken: first.refreshToken })
  assert.equal(before.status, 200)
  at(12 * 3_600_000)
  const after = await post('/auth/refresh', { refreshToken: before.body.refreshToken })
  assert.equal(after.status, 401)
  assert.equal(reasonOf(after.body), 'sessionMax')
})

test('a locked or deactivated account cannot refresh, and its family is revoked (FR-1008)', async () => {
  for (const status of ['locked', 'deactivated']) {
    const staff = await makeStaff()
    const tokens = await signIn(staff)
    await q('UPDATE staff_users SET status = $1 WHERE id = $2', [status, staff.id])
    const res = await post('/auth/refresh', { refreshToken: tokens.refreshToken })
    assert.equal(res.status, 401)
    const live = await q('SELECT count(*)::int AS n FROM refresh_tokens WHERE staff_id = $1 AND revoked_at IS NULL', [
      staff.id,
    ])
    assert.equal(live[0].n, 0)
  }
})

test('an unknown refresh token or a malformed TOTP body is refused without echoing input', async () => {
  assert.equal((await post('/auth/refresh', { refreshToken: 'nope' })).status, 401)
  const bad = await post('/auth/staff/mfa', { challengeToken: 'x', code: 'abc123' })
  assert.equal(bad.status, 400)
  assert.ok(!JSON.stringify(bad.body).includes('abc123'))
})

test('CP3 end to end: login → TOTP → refresh → in-scope patient list → audit has ok and denied rows', async () => {
  const staff = await makeStaff()
  const team = (await q("INSERT INTO care_teams (name) VALUES ('Nhóm CP3') RETURNING id"))[0].id
  await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [team, staff.id])
  const mine = randomUUID()
  await q(
    "INSERT INTO patients (id, code, name, dob, sex, diagnosis, team_id) VALUES ($1, $2, 'Bé Tổng Hợp', '2024-01-01', 'nam', 'Teo đường mật', $3)",
    [mine, `CP3-${mine.slice(0, 8)}`, team],
  )
  assert.equal((await post('/auth/staff/login', { username: staff.username, password: 'sai-mat-khau' })).status, 401)

  const first = await signIn(staff, 0)
  at(60_000)
  const { body: tokens } = await post('/auth/refresh', { refreshToken: first.refreshToken })
  const res = await fetch(`${url}/v1/patients?pageSize=100`, {
    headers: { authorization: `Bearer ${tokens.accessToken}` },
  })
  assert.equal(res.status, 200)
  const list = await res.json()
  assert.deepEqual(
    list.data.map((p) => p.id),
    [mine],
  )
  const audit = await q('SELECT action, outcome FROM audit_events WHERE actor_id = $1 ORDER BY at, action', [staff.id])
  const seen = audit.map((a) => `${a.action}:${a.outcome}`)
  for (const row of ['auth.login:denied', 'auth.login:ok', 'auth.mfa:ok', 'record.list:ok'])
    assert.ok(seen.includes(row), row)
})
