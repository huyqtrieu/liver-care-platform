// M1-L8: server-side idle (FR-1009, GAP-04 server part). Only interactive requests extend the session; requests with
// `X-Activity: passive` and /v1/auth/refresh do not. Server clock is faked (platform/clock). Synthetic accounts only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, afterEach, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')

const T0 = new Date('2026-12-23T10:00:00.000Z').getTime()
const MIN = 60_000
let app
let url
let clock
let db
let tokenService

const q = async (text, params) => (await db.$client.query(text, params)).rows
const at = (ms) => {
  clock.now = () => new Date(T0 + ms)
}
const patients = async (token, passive = false) => {
  const headers = { authorization: `Bearer ${token}`, ...(passive && { 'x-activity': 'passive' }) }
  const res = await fetch(`${url}/v1/patients`, { headers })
  return { status: res.status, body: await res.json() }
}
const refresh = async (refreshToken) => {
  const res = await fetch(`${url}/v1/auth/refresh`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
  return { status: res.status, body: await res.json() }
}
const reasonOf = (body) => body.details?.find((d) => d.path === 'reason')?.code
const lastActivity = async (staffId) =>
  (
    await q('SELECT last_activity_at FROM staff_sessions WHERE staff_id = $1', [staffId])
  )[0].last_activity_at.getTime() - T0

const signIn = async () => {
  at(0)
  const [staff] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, 'nurse', 'ĐD Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`],
  )
  return { staffId: staff.id, ...(await db.transaction((tx) => tokenService.startSession(tx, staff.id, clock.now()))) }
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  ;({ clock } = require('../../dist/platform/clock.js'))
  const { DB } = require('../../dist/platform/db.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  tokenService = app.get(TokenService)
})
afterEach(() => {
  clock.now = () => new Date()
})
afterAll(() => app?.close())

test('only passive requests and refreshes for 15 minutes → the next interactive request is 401 idle (BA-08)', async () => {
  const s = await signIn()
  at(5 * MIN)
  assert.equal((await patients(s.accessToken, true)).status, 200)
  at(10 * MIN)
  const r = await refresh(s.refreshToken)
  assert.equal(r.status, 200)
  assert.equal(r.body.idleExpiresAt, new Date(T0 + 15 * MIN).toISOString(), 'refresh does not extend idle')
  at(15 * MIN - 1)
  assert.equal((await patients(r.body.accessToken, true)).status, 200)
  assert.equal(await lastActivity(s.staffId), 0, 'passive requests never touched lastActivityAt')

  at(15 * MIN)
  const idle = await patients(r.body.accessToken)
  assert.equal(idle.status, 401)
  assert.equal(reasonOf(idle.body), 'idle')
  const idleRefresh = await refresh(r.body.refreshToken)
  assert.equal(idleRefresh.status, 401)
  assert.equal(reasonOf(idleRefresh.body), 'idle')
  // Idle is cured by reauth (M2), so the family is not revoked.
  const live = await q('SELECT count(*)::int AS n FROM refresh_tokens WHERE staff_id = $1 AND revoked_at IS NULL', [
    s.staffId,
  ])
  assert.equal(live[0].n, 1)
})

test('an interactive request within the window extends lastActivityAt and the idle deadline', async () => {
  const s = await signIn()
  at(10 * MIN)
  assert.equal((await patients(s.accessToken)).status, 200)
  assert.equal(await lastActivity(s.staffId), 10 * MIN)
  at(14 * MIN)
  const r = await refresh(s.refreshToken)
  assert.equal(r.body.idleExpiresAt, new Date(T0 + 25 * MIN).toISOString())
  at(24 * MIN)
  assert.equal((await patients(r.body.accessToken)).status, 200)
  assert.equal(await lastActivity(s.staffId), 24 * MIN)
  at(28 * MIN)
  assert.equal((await patients(r.body.accessToken)).status, 200, 'not idle: last interaction at +24 min')
})
