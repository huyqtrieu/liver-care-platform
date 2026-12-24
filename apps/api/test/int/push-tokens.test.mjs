// M5-L17a: which phones receive push (FR-1201, D-27; HZ-53, OQ-078, OQ-100). Server clock is faked. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, afterEach, beforeAll, inject, test, vi } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')

const T0 = Date.parse('2026-12-23T10:00:00.000Z')
const HOUR = 3_600_000
const DAY = 24 * HOUR
let app
let url
let db
let clock
let identity
let tokenService
const lines = []

const q = async (text, params) => (await db.$client.query(text, params)).rows
const at = (ms) => {
  clock.now = () => new Date(T0 + ms)
}
const call = async (method, path, token, body) => {
  const res = await fetch(`${url}/v1${path}`, {
    method,
    headers: {
      ...(token && { authorization: `Bearer ${token}` }),
      ...(body && { 'content-type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : undefined }
}
const phone = () => `ExponentPushToken[${randomUUID()}]`
const register = async (session, token) => {
  const res = await call('PUT', '/me/push-token', session.accessToken, { token, platform: 'android' })
  assert.equal(res.status, 200, JSON.stringify(res.body))
  return res.body.removeKey
}
const has = async (token) => (await q('SELECT 1 FROM push_tokens WHERE token = $1', [token])).length === 1
const sendsTo = async (id) =>
  ((await identity.pushTokensOf(db, [id], clock.now(), 90)).get(id) ?? []).map((d) => d.token)

const account = async (role = 'doctor') => {
  const [r] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`, role],
  )
  return r.id
}
const signIn = async (id) => ({ id, ...(await db.transaction((tx) => tokenService.startSession(tx, id, clock.now()))) })
const caregiver = async () => {
  const [u] = await q(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, 'active') RETURNING id",
    [`h_${randomUUID()}`],
  )
  return { id: u.id, ...(await db.transaction((tx) => tokenService.startPatientSession(tx, u.id, clock.now()))) }
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  ;({ clock } = require('../../dist/platform/clock.js'))
  const { DB } = require('../../dist/platform/db.js')
  identity = require('../../dist/modules/identity/index.js')
  const write = (...args) => lines.push(args.map(String).join(' '))
  const logger = { log: write, error: write, warn: write, debug: write, verbose: write, fatal: write }
  app = configureApp(await NestFactory.create(AppModule, { logger }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  tokenService = app.get(identity.TokenService)
  at(0)
})
afterEach(() => at(0))
afterAll(async () => {
  clock.now = () => new Date()
  await app?.close()
})

test('signing out removes the phone in the same step, for staff and for a caregiver', async () => {
  for (const s of [await signIn(await account()), await caregiver()]) {
    const token = phone()
    await register(s, token)
    assert.deepEqual(await sendsTo(s.id), [token])
    assert.equal((await call('POST', '/auth/logout', s.accessToken)).status, 204)
    assert.equal(await has(token), false)
  }
})

test('the phone changes hands: it follows the new account, the old one gets nothing on it', async () => {
  const token = phone()
  const [first, second] = [await caregiver(), await signIn(await account())]
  await register(first, token)
  await register(second, token)
  assert.deepEqual(await sendsTo(first.id), [])
  assert.deepEqual(await sendsTo(second.id), [token])
  // The first account's session ends later: the phone is not its any more.
  await call('POST', '/auth/logout', first.accessToken)
  assert.deepEqual(await sendsTo(second.id), [token])
})

test('sign-out without a network: the key removes that registration later, never the next sign-in', async () => {
  const token = phone()
  const first = await signIn(await account())
  const key = await register(first, token)
  const next = await signIn(await account())
  await register(next, token)
  assert.equal((await call('POST', '/push-tokens/remove', null, { removeKey: key })).status, 204)
  assert.deepEqual(await sendsTo(next.id), [token], 'the late one changes nothing')
  const other = phone()
  const otherKey = await register(first, other)
  assert.equal((await call('POST', '/push-tokens/remove', null, { removeKey: otherKey })).status, 204)
  assert.equal(await has(other), false)
  // Unknown key: the same answer, so it tells nobody anything.
  assert.equal((await call('POST', '/push-tokens/remove', null, { removeKey: 'x'.repeat(43) })).status, 204)
})

test('a registration whose answer got lost: the key of the one before still removes the phone', async () => {
  const s = await signIn(await account())
  const token = phone()
  const kept = await register(s, token)
  await register(s, token)
  assert.equal((await call('POST', '/push-tokens/remove', null, { removeKey: kept })).status, 204)
  assert.equal(await has(token), false)
})

test('signed out while a registration was on its way → it is refused, nothing is left behind', async () => {
  const id = await account()
  const s = await signIn(id)
  const [{ id: session }] = await q('SELECT id FROM staff_sessions WHERE staff_id = $1', [id])
  await call('POST', '/auth/logout', s.accessToken)
  const token = phone()
  const service = app.get(require('../../dist/modules/identity/push-tokens.js').PushTokenService)
  const me = { id, kind: 'staff', name: 'NV', role: 'doctor' }
  await assert.rejects(service.register(me, session, { token, platform: 'ios' }, clock.now()), { status: 401 })
  assert.equal(await has(token), false)
})

test('12 h cap reached → the session ends, the person on duty still gets push (D-27)', async () => {
  const s = await signIn(await account())
  const token = phone()
  await register(s, token)
  at(12 * HOUR)
  for (let i = 0; i < 2; i++)
    assert.equal((await call('POST', '/auth/refresh', null, { refreshToken: s.refreshToken })).status, 401)
  assert.deepEqual(await sendsTo(s.id), [token])
})

test('automatic lock by wrong passwords → sessions may end, push stays (HZ-53)', async () => {
  const { LockoutService } = require('../../dist/modules/identity/lockout.js')
  const s = await signIn(await account())
  const token = phone()
  await register(s, token)
  const env = app.get(require('../../dist/platform/env.js').ENV)
  const before = env.LOCKOUT_SESSIONS
  env.LOCKOUT_SESSIONS = 'revoke'
  const lockout = app.get(LockoutService)
  const { authPolicy } = require('@liver-care/core')
  for (let i = 0; i < authPolicy.failLock; i++) await lockout.recordFailure(s.id, clock.now())
  env.LOCKOUT_SESSIONS = before
  const [row] = await q('SELECT locked_until FROM staff_users WHERE id = $1', [s.id])
  assert.ok(row.locked_until, 'the account is locked')
  // The phone wakes up and refreshes: refused, and still no reason to silence it.
  assert.equal((await call('POST', '/auth/refresh', null, { refreshToken: s.refreshToken })).status, 401)
  assert.deepEqual(await sendsTo(s.id), [token])
})

test('locked or deactivated by an admin → every phone of that person goes, in the same step', async () => {
  const admin = await signIn(await account('admin'))
  for (const status of ['locked', 'deactivated']) {
    const id = await account('nurse')
    const tokens = [phone(), phone()]
    for (const token of tokens) await register(await signIn(id), token)
    const res = await call('POST', `/staff/${id}/status`, admin.accessToken, { status, reason: 'Kiểm thử tổng hợp' })
    assert.ok(res.status < 300, JSON.stringify(res.body))
    for (const token of tokens) assert.equal(await has(token), false, status)
  }
})

test('a used refresh token comes back → the session and its phone go (FR-1002)', async () => {
  for (const s of [await signIn(await account()), await caregiver()]) {
    const token = phone()
    await register(s, token)
    assert.equal((await call('POST', '/auth/refresh', null, { refreshToken: s.refreshToken })).status, 200)
    assert.equal(await has(token), true, 'an ordinary refresh keeps it')
    assert.equal((await call('POST', '/auth/refresh', null, { refreshToken: s.refreshToken })).status, 401)
    assert.equal(await has(token), false)
  }
})

test('a new token of the same install replaces the old; not registered or too old → no push', async () => {
  const s = await signIn(await account())
  const [old, fresh] = [phone(), phone()]
  await register(s, old)
  await register(s, fresh)
  assert.deepEqual(await sendsTo(s.id), [fresh])
  at(91 * DAY)
  assert.deepEqual(await sendsTo(s.id), [])
  await identity.purgePushTokens(db, clock.now(), 90)
  assert.equal(await has(fresh), false)
  at(0)
  await register(s, fresh)
  const [device] = (await identity.pushTokensOf(db, [s.id], clock.now(), 90)).get(s.id)
  await identity.dropPushToken(db, device.id)
  assert.deepEqual(await sendsTo(s.id), [])
})

test("only a token in the provider's form is taken; no token in any log line or audit row", async () => {
  const { PUSH_SENDER, expoPush } = require('../../dist/platform/push.js')
  vi.spyOn(app.get(PUSH_SENDER), 'takes').mockImplementation(expoPush().takes)
  const s = await signIn(await account())
  const token = phone()
  await register(s, token)
  const bad = 'https://example.test/khong-phai-token'
  const refused = await call('PUT', '/me/push-token', s.accessToken, { token: bad, platform: 'ios' })
  assert.equal(refused.status, 400)
  assert.ok(!JSON.stringify(refused.body).includes(bad))
  const audits = JSON.stringify(await q('SELECT * FROM audit_events WHERE actor_id = $1', [s.id]))
  assert.match(audits, /auth\.pushRegister/)
  for (const text of [audits, lines.join('\n')]) assert.ok(!/Expo(nent)?PushToken/.test(text))
})
