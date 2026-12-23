// M2-L2: lockout counter, hard lock, admin unlock and the two session branches (FR-1003, FR-1008, HZ-53, OQ-077/078
// interim). Boots three apps on the throwaway DB + compose Valkey: LOCKOUT_SESSIONS=revoke (SRS default), =keep, and
// LOCKOUT_COUNT_TOTP=true. Synthetic accounts and passwords only.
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
const { errorEnvelopeSchema } = require('@liver-care/contracts')

const PASSWORD = 'mat-khau-tong-hop-02'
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
const post = async (mode, path, body, token) => {
  const res = await fetch(`${apps[mode].url}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : undefined }
}
const get = async (mode, path, token) => {
  const res = await fetch(`${apps[mode].url}${path}`, { headers: { authorization: `Bearer ${token}` } })
  return { status: res.status, body: await res.json() }
}
const login = (mode, user, password = PASSWORD) =>
  post(mode, '/v1/auth/staff/login', { username: user.username, password })
const failTimes = async (mode, user, n) => {
  for (let i = 0; i < n; i++) assert.equal((await login(mode, user, 'sai-mat-khau')).status, 401)
}
const lockOf = async (user) =>
  (await q('SELECT locked_until, lock_needs_admin, status FROM staff_users WHERE id = $1', [user.id]))[0]
const audits = (action, targetId) =>
  q('SELECT outcome, reason FROM audit_events WHERE action = $1 AND target_id = $2 ORDER BY at', [action, targetId])

/** Active staff member (doctor in the test team by default) with password + TOTP; optionally an open session. */
const addStaff = async (role = 'doctor') => {
  const id = randomUUID()
  const username = `u_${id}`
  const secret = generateSecret()
  await q(
    "INSERT INTO staff_users (id, username, role, name, status, mfa, password_hash, totp_secret_enc) VALUES ($1, $2, $3, 'NV Tổng Hợp', 'active', true, $4, $5)",
    [id, username, role, passwordHash, crypto.encrypt(secret, `staff_users.totp_secret_enc:${id}`)],
  )
  if (role === 'doctor') await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, id])
  return { id, username, secret }
}
const openSession = (mode, user) =>
  apps[mode].db.transaction((tx) => apps[mode].tokens.startSession(tx, user.id, clock.now()))
const wrongCode = async (secret) => {
  const code = await generate({ secret, epoch: Math.floor(clock.now().getTime() / 1000) })
  return String((Number(code) + 500_000) % 1_000_000).padStart(6, '0')
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  ;({ clock } = require('../../dist/platform/clock.js'))
  const { fieldCrypto } = require('../../dist/platform/crypto.js')
  const { parseEnv } = require('../../dist/platform/env.js')
  crypto = fieldCrypto(parseEnv(process.env))
  passwordHash = await hash(PASSWORD)
  apps.revoke = await boot({ LOCKOUT_SESSIONS: 'revoke', LOCKOUT_COUNT_TOTP: 'false' })
  apps.keep = await boot({ LOCKOUT_SESSIONS: 'keep', LOCKOUT_COUNT_TOTP: 'false' })
  apps.totp = await boot({ LOCKOUT_SESSIONS: 'revoke', LOCKOUT_COUNT_TOTP: 'true' })
  for (const key of ['LOCKOUT_SESSIONS', 'LOCKOUT_COUNT_TOTP']) delete process.env[key]
  teamId = (await q("INSERT INTO care_teams (name) VALUES ('Nhóm tổng hợp (L2)') RETURNING id"))[0].id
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

test('4 consecutive wrong passwords do not lock; a correct one resets the run', async () => {
  at(0)
  const user = await addStaff()
  await failTimes('revoke', user, 4)
  assert.equal((await login('revoke', user)).status, 200)
  await failTimes('revoke', user, 4)
  assert.equal((await login('revoke', user)).status, 200)
  assert.equal((await lockOf(user)).locked_until, null)
})

test('5th wrong password locks for 15 minutes, answered like a wrong password; 14:59 locked, 15:00 open', async () => {
  at(0)
  const user = await addStaff()
  await failTimes('revoke', user, 5)
  const lock = await lockOf(user)
  assert.equal(lock.locked_until.getTime(), T0 + 15 * MIN)
  assert.equal(lock.lock_needs_admin, false)
  assert.equal(lock.status, 'active')
  assert.deepEqual(await audits('auth.autoLock', user.id), [{ outcome: 'ok', reason: null }])

  // The right password during the lock gets the same 401 as a wrong one (OQ-070 default: no ACCOUNT_LOCKED).
  const res = await login('revoke', user)
  assert.equal(res.status, 401)
  assert.equal(errorEnvelopeSchema.parse(res.body).code, 'AUTH_REQUIRED')
  // A 6th wrong password during the lock does not count or extend it.
  await failTimes('revoke', user, 1)
  assert.equal((await lockOf(user)).locked_until.getTime(), T0 + 15 * MIN)

  at(15 * MIN - 1000)
  assert.equal((await login('revoke', user)).status, 401)
  at(15 * MIN)
  assert.equal((await login('revoke', user)).status, 200)
})

test('3rd automatic lock within 24 h is hard: still locked after 15 minutes, until an admin unlocks', async () => {
  const user = await addStaff()
  for (const start of [0, 1, 2].map((h) => h * 60 * MIN)) {
    at(start)
    await failTimes('revoke', user, 5)
  }
  assert.equal((await lockOf(user)).lock_needs_admin, true)
  assert.equal((await audits('auth.hardLock', user.id)).length, 1)
  at(2 * 60 * MIN + 16 * MIN)
  assert.equal((await login('revoke', user)).status, 401)
})

test('the 24 h window is strict: a lock exactly 24 h old no longer counts, 1 ms younger still does', async () => {
  const run = async (thirdAt) => {
    const user = await addStaff()
    for (const start of [0, 60 * MIN, thirdAt]) {
      at(start)
      await failTimes('revoke', user, 5)
    }
    return (await lockOf(user)).lock_needs_admin
  }
  assert.equal(await run(24 * 60 * MIN), false)
  assert.equal(await run(24 * 60 * MIN - 1), true)
})

test('admin unlock: reason required, audited with it; not for oneself, not without user:manage, 404 if unknown', async () => {
  at(0)
  const user = await addStaff()
  for (const start of [0, 1, 2].map((h) => h * 60 * MIN)) {
    at(start)
    await failTimes('revoke', user, 5)
  }
  const admin = await addStaff('admin')
  const head = await addStaff('head')
  const { accessToken: adminToken } = await openSession('revoke', admin)
  const { accessToken: headToken } = await openSession('revoke', head)
  const unlock = (id, body, token = adminToken) => post('revoke', `/v1/staff/${id}/unlock`, body, token)

  assert.equal((await unlock(user.id, {})).status, 400)
  assert.equal((await unlock(user.id, { reason: '   ' })).status, 400)
  const denied = await unlock(user.id, { reason: 'Xác minh qua điện thoại' }, headToken)
  assert.equal(denied.status, 403)
  assert.equal(denied.body.code, 'SCOPE_DENIED')
  assert.equal((await unlock(admin.id, { reason: 'Tự mở khóa' })).status, 403)
  assert.equal((await unlock(randomUUID(), { reason: 'Không có ai' })).status, 404)

  assert.equal((await unlock(user.id, { reason: 'Xác minh qua điện thoại' })).status, 204)
  assert.deepEqual(await audits('admin.staffUnlock', user.id), [{ outcome: 'ok', reason: 'Xác minh qua điện thoại' }])
  const lock = await lockOf(user)
  assert.deepEqual([lock.locked_until, lock.lock_needs_admin], [null, false])
  assert.equal((await login('revoke', user)).status, 200)
  // The 24 h history is cleared too: the next single lock is soft again.
  await failTimes('revoke', user, 5)
  assert.equal((await lockOf(user)).lock_needs_admin, false)
})

test('HZ-53, revoke mode (SRS default): locking the on-call doctor ends the open session → 401, refresh → 401', async () => {
  at(0)
  const doctor = await addStaff()
  const { accessToken, refreshToken } = await openSession('revoke', doctor)
  assert.equal((await get('revoke', `/v1/patients/${patientId}`, accessToken)).status, 200)
  await failTimes('revoke', doctor, 5)
  assert.equal((await get('revoke', `/v1/patients/${patientId}`, accessToken)).status, 401)
  assert.equal((await post('revoke', '/v1/auth/refresh', { refreshToken })).status, 401)
})

test('HZ-53, keep mode: the open session still reads its patient and refreshes; only new sign-ins wait', async () => {
  at(0)
  const doctor = await addStaff()
  const { accessToken, refreshToken } = await openSession('keep', doctor)
  await failTimes('keep', doctor, 5)
  assert.ok((await lockOf(doctor)).locked_until > clock.now())
  assert.equal((await get('keep', `/v1/patients/${patientId}`, accessToken)).status, 200)
  assert.equal((await post('keep', '/v1/auth/refresh', { refreshToken })).status, 200)
  assert.equal((await login('keep', doctor)).status, 401)
})

test('OQ-077 interim: wrong TOTP codes do not count by default; with LOCKOUT_COUNT_TOTP=true the 5th locks', async () => {
  at(0)
  for (const [mode, locks] of [
    ['revoke', false],
    ['totp', true],
  ]) {
    const user = await addStaff()
    const { body } = await login(mode, user)
    for (let i = 0; i < 5; i++) {
      const res = await post(mode, '/v1/auth/staff/mfa', {
        challengeToken: body.challengeToken,
        code: await wrongCode(user.secret),
      })
      assert.equal(res.status, 401)
    }
    assert.equal((await lockOf(user)).locked_until !== null, locks, mode)
  }
})

test('a lock after step 1 stops the open MFA challenge from issuing a session', async () => {
  at(0)
  const user = await addStaff()
  const { body } = await login('revoke', user)
  await failTimes('revoke', user, 5)
  const code = await generate({ secret: user.secret, epoch: Math.floor(clock.now().getTime() / 1000) })
  const res = await post('revoke', '/v1/auth/staff/mfa', { challengeToken: body.challengeToken, code })
  assert.equal(res.status, 401)
})

// Audit 2026-12-23: concurrency and the hard-lock invariant.
test('a burst of parallel wrong passwords locks once: one autoLock audit, no hard lock', async () => {
  at(0)
  const user = await addStaff()
  await Promise.all(Array.from({ length: 20 }, () => login('revoke', user, 'sai-mat-khau')))
  assert.deepEqual(await audits('auth.autoLock', user.id), [{ outcome: 'ok', reason: null }])
  assert.deepEqual(await audits('auth.hardLock', user.id), [])
  assert.equal((await lockOf(user)).lock_needs_admin, false)
})

test('parallel TOTP guesses on one challenge never get more than MFA_MAX_ATTEMPTS checks', async () => {
  at(0)
  const user = await addStaff()
  const { body } = await login('revoke', user)
  const code = await wrongCode(user.secret)
  const results = await Promise.all(
    Array.from({ length: 20 }, () =>
      post('revoke', '/v1/auth/staff/mfa', { challengeToken: body.challengeToken, code }),
    ),
  )
  // Each checked code and each 429 writes one denied auth.mfa row for this staff member; a voided challenge has no actor.
  const limited = results.filter((r) => r.status === 429).length
  const [{ n }] = await q(
    "SELECT count(*)::int AS n FROM audit_events WHERE action = 'auth.mfa' AND outcome = 'denied' AND actor_id = $1",
    [user.id],
  )
  assert.ok(limited >= 1)
  assert.ok(n - limited <= 5, `${n - limited} codes checked`)
})

test('LOCKOUT_COUNT_TOTP=true: a correct password between challenges does not wipe the TOTP failures', async () => {
  at(0)
  const user = await addStaff()
  const guess = async (n) => {
    const { body } = await login('totp', user)
    for (let i = 0; i < n; i++)
      await post('totp', '/v1/auth/staff/mfa', {
        challengeToken: body.challengeToken,
        code: await wrongCode(user.secret),
      })
  }
  await guess(4)
  assert.equal((await lockOf(user)).locked_until, null)
  await guess(1)
  assert.ok((await lockOf(user)).locked_until)
})

test('keep mode: wrong reauth attempts on a hard-locked account neither count nor clear the hard lock', async () => {
  at(0)
  const doctor = await addStaff()
  const { accessToken } = await openSession('keep', doctor)
  await q('UPDATE staff_users SET lock_needs_admin = true, locked_until = $2 WHERE id = $1', [
    doctor.id,
    new Date(T0 + 15 * MIN),
  ])
  at(30 * MIN)
  for (let i = 0; i < 5; i++)
    await post('keep', '/v1/auth/reauth', { password: 'sai-mat-khau', code: '000000' }, accessToken)
  const lock = await lockOf(doctor)
  assert.equal(lock.lock_needs_admin, true)
  assert.equal(lock.locked_until.getTime(), T0 + 15 * MIN)
  assert.deepEqual(await audits('auth.autoLock', doctor.id), [])
})

test('an access token issued near the 12 h cap expires with the session, not 15 minutes later', async () => {
  at(0)
  const doctor = await addStaff()
  const { refreshToken } = await openSession('revoke', doctor)
  at(12 * 60 * MIN - 5 * MIN)
  // Active a moment ago, so the refresh is not refused as idle.
  await q('UPDATE staff_sessions SET last_activity_at = $2 WHERE staff_id = $1', [doctor.id, clock.now()])
  const { status, body } = await post('revoke', '/v1/auth/refresh', { refreshToken })
  assert.equal(status, 200)
  assert.equal(body.accessExpiresAt, body.sessionExpiresAt)
  at(12 * 60 * MIN)
  assert.equal((await get('revoke', `/v1/patients/${patientId}`, body.accessToken)).status, 401)
})
