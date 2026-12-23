// M2-L3: POST /v1/auth/reauth after idle (FR-1009, FR-1002, FR-1003, HZ-53, HZ-60). Boots LOCKOUT_SESSIONS=revoke
// (SRS default) and =keep on the throwaway DB + compose Valkey. Synthetic accounts and passwords only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, afterEach, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { hash } = require('@node-rs/argon2')
const { generate, generateSecret } = require('otplib')
const { NestFactory } = require('@nestjs/core')
const { authTokensSchema, errorEnvelopeSchema } = require('@liver-care/contracts')

const PASSWORD = 'mat-khau-tong-hop-03'
const MIN = 60_000
const T0 = new Date('2026-12-23T09:00:00.000Z').getTime()
const apps = {}
let clock
let crypto
let passwordHash
let teamId
let patientId

const at = (ms) => {
  clock.now = () => new Date(T0 + ms)
}
const boot = async (env) => {
  Object.assign(process.env, env)
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  const { DB } = require('../../dist/platform/db.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  return { app, url: await app.getUrl(), db: app.get(DB), tokens: app.get(TokenService) }
}
const q = (text, params) => apps.revoke.db.$client.query(text, params).then((r) => r.rows)
const call = async (mode, method, path, { token, body } = {}) => {
  const res = await fetch(`${apps[mode].url}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    ...(body && { body: JSON.stringify(body) }),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : undefined }
}
const reasonOf = (body) => body?.details?.find((d) => d.path === 'reason')?.code
const codeFor = (user) => generate({ secret: user.secret, epoch: Math.floor(clock.now().getTime() / 1000) })
const wrongCode = async (user) => String((Number(await codeFor(user)) + 500_000) % 1_000_000).padStart(6, '0')
const reauth = async (mode, token, user, { password = PASSWORD, code } = {}) =>
  call(mode, 'POST', '/v1/auth/reauth', { token, body: { password, code: code ?? (await codeFor(user)) } })
const readPatient = (mode, token) => call(mode, 'GET', `/v1/patients/${patientId}`, { token })
const audits = (action, staffId) =>
  q('SELECT outcome FROM audit_events WHERE action = $1 AND actor_id = $2 ORDER BY at', [action, staffId])

/** Active doctor of the test team with password + TOTP and an open session started at the current fake clock. */
const doctorWithSession = async (mode) => {
  const id = randomUUID()
  const secret = generateSecret()
  await q(
    "INSERT INTO staff_users (id, username, role, name, status, mfa, password_hash, totp_secret_enc) VALUES ($1, $2, 'doctor', 'BS. Tổng Hợp', 'active', true, $3, $4)",
    [id, `u_${id}`, passwordHash, crypto.encrypt(secret, `staff_users.totp_secret_enc:${id}`)],
  )
  await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, id])
  const tokens = await apps[mode].db.transaction((tx) => apps[mode].tokens.startSession(tx, id, clock.now()))
  return { id, username: `u_${id}`, secret, ...tokens }
}
const failLogins = async (mode, user, n) => {
  for (let i = 0; i < n; i++)
    await call(mode, 'POST', '/v1/auth/staff/login', { body: { username: user.username, password: 'sai-mat-khau' } })
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  ;({ clock } = require('../../dist/platform/clock.js'))
  const { fieldCrypto } = require('../../dist/platform/crypto.js')
  const { parseEnv } = require('../../dist/platform/env.js')
  crypto = fieldCrypto(parseEnv(process.env))
  passwordHash = await hash(PASSWORD)
  apps.revoke = await boot({ LOCKOUT_SESSIONS: 'revoke', REAUTH_MAX_ATTEMPTS: '5' })
  apps.keep = await boot({ LOCKOUT_SESSIONS: 'keep', REAUTH_MAX_ATTEMPTS: '5' })
  for (const key of ['LOCKOUT_SESSIONS', 'REAUTH_MAX_ATTEMPTS']) delete process.env[key]
  teamId = (await q("INSERT INTO care_teams (name) VALUES ('Nhóm tổng hợp (L3)') RETURNING id"))[0].id
  patientId = (
    await q(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2024-01-01', 'nu', 'Teo đường mật', $2) RETURNING id",
      [`T-${randomUUID()}`, teamId],
    )
  )[0].id
})
afterEach(() => {
  clock.now = () => new Date()
})
afterAll(async () => {
  for (const { app } of Object.values(apps)) await app.close()
})

test('idle → reauth with the expired token of that session → new pair, fresh idle window, same session cap', async () => {
  at(0)
  const doctor = await doctorWithSession('revoke')
  at(40 * MIN)
  const blocked = await readPatient('revoke', doctor.accessToken)
  assert.equal(blocked.status, 401)
  assert.equal(reasonOf(blocked.body), 'accessExpired')

  const res = await reauth('revoke', doctor.accessToken, doctor)
  assert.equal(res.status, 200)
  const tokens = authTokensSchema.parse(res.body)
  assert.equal(tokens.idleExpiresAt, new Date(T0 + 55 * MIN).toISOString())
  assert.equal(tokens.sessionExpiresAt, new Date(T0 + 12 * 60 * MIN).toISOString())
  assert.equal((await readPatient('revoke', tokens.accessToken)).status, 200)
  assert.equal(
    (await call('revoke', 'POST', '/v1/auth/refresh', { body: { refreshToken: tokens.refreshToken } })).status,
    200,
  )
  assert.deepEqual(await audits('auth.reauth', doctor.id), [{ outcome: 'ok' }])
})

test('the waiver is for reauth only: the same expired token elsewhere → 401 accessExpired; idle → 401 idle', async () => {
  at(0)
  const doctor = await doctorWithSession('revoke')
  at(14 * MIN)
  const { body: refreshed } = await call('revoke', 'POST', '/v1/auth/refresh', {
    body: { refreshToken: doctor.refreshToken },
  })
  at(15 * MIN)
  // Unexpired token (issued at 14 min) but idle since 0 → idle, not a pass.
  assert.equal(reasonOf((await readPatient('revoke', refreshed.accessToken)).body), 'idle')
  assert.equal(reasonOf((await call('revoke', 'GET', '/v1/me', { token: doctor.accessToken })).body), 'accessExpired')
})

test('a bad token signature, a revoked session or a non-active account cannot reauth', async () => {
  at(0)
  const doctor = await doctorWithSession('revoke')
  assert.equal((await reauth('revoke', `${doctor.accessToken.slice(0, -2)}xx`, doctor)).status, 401)
  await call('revoke', 'POST', '/v1/auth/logout', { token: doctor.accessToken })
  assert.equal((await reauth('revoke', doctor.accessToken, doctor)).status, 401)

  const other = await doctorWithSession('revoke')
  await q("UPDATE staff_users SET status = 'deactivated' WHERE id = $1", [other.id])
  assert.equal((await reauth('revoke', other.accessToken, other)).status, 401)
})

test('session cap: reauth 1 ms before staffMaxHours → 200; at the cap → 401 sessionMax and the family is revoked', async () => {
  at(0)
  const early = await doctorWithSession('revoke')
  const late = await doctorWithSession('revoke')
  at(12 * 60 * MIN - 1)
  assert.equal((await reauth('revoke', early.accessToken, early)).status, 200)
  at(12 * 60 * MIN)
  const res = await reauth('revoke', late.accessToken, late)
  assert.equal(res.status, 401)
  assert.equal(errorEnvelopeSchema.parse(res.body).code, 'AUTH_REQUIRED')
  assert.equal(reasonOf(res.body), 'sessionMax')
  const [session] = await q('SELECT revoked_at FROM staff_sessions WHERE staff_id = $1', [late.id])
  assert.ok(session.revoked_at)
})

test('attempt limit (REAUTH_MAX_ATTEMPTS=5): 4 wrong then right → 200; 5 wrong → session revoked, right → 401', async () => {
  at(0)
  // keep mode, so the 5 wrong passwords' automatic lock does not end the session itself.
  const four = await doctorWithSession('keep')
  at(20 * MIN)
  for (let i = 0; i < 4; i++)
    assert.equal((await reauth('keep', four.accessToken, four, { password: 'sai-mat-khau' })).status, 401)
  assert.equal((await reauth('keep', four.accessToken, four)).status, 200)

  const five = await doctorWithSession('keep')
  at(40 * MIN)
  for (let i = 0; i < 5; i++)
    assert.equal((await reauth('keep', five.accessToken, five, { code: await wrongCode(five) })).status, 401)
  assert.equal((await reauth('keep', five.accessToken, five)).status, 401)
  const [session] = await q('SELECT revoked_at FROM staff_sessions WHERE staff_id = $1', [five.id])
  assert.ok(session.revoked_at)
  assert.deepEqual((await audits('auth.reauth', five.id)).at(-1), { outcome: 'denied' })
})

test('wrong reauth passwords count toward the FR-1003 lockout (5th locks the account)', async () => {
  at(0)
  const doctor = await doctorWithSession('keep')
  at(20 * MIN)
  for (let i = 0; i < 5; i++) await reauth('keep', doctor.accessToken, doctor, { password: 'sai-mat-khau' })
  const [row] = await q('SELECT locked_until FROM staff_users WHERE id = $1', [doctor.id])
  assert.equal(row.locked_until.getTime(), T0 + 35 * MIN)
})

test('HZ-53 keep mode: on-call doctor auto-locked by someone else, idle → reauth 200 → reads the patient', async () => {
  at(0)
  const doctor = await doctorWithSession('keep')
  await failLogins('keep', doctor, 5)
  at(20 * MIN)
  assert.equal(reasonOf((await readPatient('keep', doctor.accessToken)).body), 'accessExpired')
  const res = await reauth('keep', doctor.accessToken, doctor)
  assert.equal(res.status, 200)
  assert.equal((await readPatient('keep', res.body.accessToken)).status, 200)
})

test('HZ-53 revoke mode (SRS default): the automatic lock already ended the session, so reauth → 401', async () => {
  at(0)
  const doctor = await doctorWithSession('revoke')
  await failLogins('revoke', doctor, 5)
  at(20 * MIN)
  assert.equal((await reauth('revoke', doctor.accessToken, doctor)).status, 401)
})

test('validation: missing code or a non-6-digit code → 400 before any check', async () => {
  at(0)
  const doctor = await doctorWithSession('revoke')
  const res = await call('revoke', 'POST', '/v1/auth/reauth', {
    token: doctor.accessToken,
    body: { password: PASSWORD },
  })
  assert.equal(res.status, 400)
  assert.equal((await reauth('revoke', doctor.accessToken, doctor, { code: '12345' })).status, 400)
})
