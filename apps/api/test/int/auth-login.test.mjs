// M1-L5: staff login step 1 (FR-1001, FR-1008, SEC-09). Boots the compiled app on the throwaway DB + compose Valkey.
// Synthetic accounts and passwords only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { hash } = require('@node-rs/argon2')
const { NestFactory } = require('@nestjs/core')
const { errorEnvelopeSchema, mfaChallengeSchema } = require('@liver-care/contracts')

const PASSWORD = 'mat-khau-tong-hop-01'
let app
let url
let authService
let clock
const users = {}

const q = async (text, params) =>
  (await app.get(require('../../dist/platform/db.js').DB).$client.query(text, params)).rows
const login = (body) =>
  fetch(`${url}/v1/auth/staff/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
const auditFor = (actorId) =>
  q("SELECT outcome FROM audit_events WHERE action = 'auth.login' AND actor_id = $1 ORDER BY at", [actorId])

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  ;({ clock } = require('../../dist/platform/clock.js'))
  ;({ AuthService: authService } = require('../../dist/modules/identity/index.js'))
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  authService = app.get(authService)

  const passwordHash = await hash(PASSWORD)
  const add = async (key, status, withPassword = true) => {
    const username = `u_${randomUUID()}`
    const [row] = await q(
      "INSERT INTO staff_users (username, role, name, status, password_hash) VALUES ($1, 'doctor', 'BS. Tổng Hợp', $2, $3) RETURNING id",
      [username, status, withPassword ? passwordHash : null],
    )
    users[key] = { id: row.id, username }
  }
  await add('active', 'active')
  // Own account for the timing test: its repeated wrong passwords trip the M2-L2 lockout.
  await add('timing', 'active')
  await add('locked', 'locked')
  await add('deactivated', 'deactivated')
  await add('invited', 'invited', false)
})
afterAll(async () => {
  clock.now = () => new Date()
  await app?.close()
})

test('correct password → MFA challenge (no JWT), stored in Valkey, audited ok', async () => {
  const res = await login({ username: users.active.username, password: PASSWORD })
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.deepEqual(Object.keys(body).sort(), ['challengeToken', 'expiresAt'])
  mfaChallengeSchema.parse(body)
  assert.equal((await authService.challenge(body.challengeToken))?.staffId, users.active.id)
  assert.deepEqual(await auditFor(users.active.id), [{ outcome: 'ok' }])
})

test('wrong password, unknown user, locked/deactivated/invited account → one identical 401, each audited denied', async () => {
  const attempts = {
    wrongPassword: { username: users.active.username, password: 'sai-mat-khau' },
    unknownUser: { username: `nobody_${randomUUID()}`, password: PASSWORD },
    locked: { username: users.locked.username, password: PASSWORD },
    deactivated: { username: users.deactivated.username, password: PASSWORD },
    invited: { username: users.invited.username, password: PASSWORD },
  }
  const bodies = []
  for (const body of Object.values(attempts)) {
    const res = await login(body)
    assert.equal(res.status, 401)
    bodies.push(errorEnvelopeSchema.parse(await res.json()))
  }
  for (const b of bodies) assert.deepEqual(b, bodies[0])
  assert.equal(bodies[0].code, 'AUTH_REQUIRED')
  for (const key of ['locked', 'deactivated', 'invited'])
    assert.deepEqual(await auditFor(users[key].id), [{ outcome: 'denied' }])
  assert.deepEqual((await auditFor(users.active.id)).at(-1), { outcome: 'denied' })
  const unknown = await q(
    "SELECT count(*)::int AS n FROM audit_events WHERE action = 'auth.login' AND actor_id IS NULL",
  )
  assert.ok(unknown[0].n >= 1)
})

test('an unknown username still pays for an argon2 verify (SEC-09)', async () => {
  const median = async (body) => {
    const times = []
    for (let i = 0; i < 5; i++) {
      const t = performance.now()
      await login(body)
      times.push(performance.now() - t)
    }
    return times.sort((a, b) => a - b)[2]
  }
  const wrong = await median({ username: users.timing.username, password: 'sai-mat-khau' })
  const unknown = await median({ username: `nobody_${randomUUID()}`, password: 'sai-mat-khau' })
  // Without the dummy verify an unknown user answers in ~1 ms against tens of ms for argon2.
  assert.ok(unknown > wrong * 0.5, `unknown ${unknown.toFixed(1)} ms vs wrong password ${wrong.toFixed(1)} ms`)
})

test('the challenge expires after MFA_CHALLENGE_TTL_SEC (300 s) by the server clock', async () => {
  const res = await login({ username: users.active.username, password: PASSWORD })
  const { challengeToken, expiresAt } = await res.json()
  const issued = new Date(expiresAt).getTime() - 300_000
  try {
    clock.now = () => new Date(issued + 299_999)
    assert.ok(await authService.challenge(challengeToken))
    clock.now = () => new Date(issued + 300_000)
    assert.equal(await authService.challenge(challengeToken), null)
  } finally {
    clock.now = () => new Date()
  }
  assert.equal(await authService.challenge('not-a-token'), null)
})

test('a challenge token is not a credential: /v1/patients still answers 401', async () => {
  const { challengeToken } = await (await login({ username: users.active.username, password: PASSWORD })).json()
  const res = await fetch(`${url}/v1/patients`, { headers: { authorization: `Bearer ${challengeToken}` } })
  assert.equal(res.status, 401)
  assert.equal((await res.json()).code, 'AUTH_REQUIRED')
})

test('a malformed body → 400 VALIDATION_FAILED without echoing the input', async () => {
  const res = await login({ username: 'echo-me-not' })
  assert.equal(res.status, 400)
  const text = await res.text()
  assert.equal(JSON.parse(text).code, 'VALIDATION_FAILED')
  assert.ok(!text.includes('echo-me-not'))
})
