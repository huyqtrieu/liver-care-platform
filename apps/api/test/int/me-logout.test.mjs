// M2-L4a: GET /v1/me and POST /v1/auth/logout (FR-1006, FR-1002; audit FR-1008). Synthetic accounts only.
// BR-1 me = 4 keys, BR-2 per-role (c) test, BR-3 logout revokes the family + audit, BR-4 refresh after logout → 401.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { errorEnvelopeSchema, meSchema } = require('@liver-care/contracts')

let app
let url
let db
let tokenService
let clock

const q = async (text, params) => (await db.$client.query(text, params)).rows
const call = async (method, path, { token, body } = {}) => {
  const headers = {
    ...(token && { authorization: `Bearer ${token}` }),
    ...(body && { 'content-type': 'application/json' }),
  }
  const res = await fetch(`${url}/v1${path}`, { method, headers, body: body && JSON.stringify(body) })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : undefined }
}
const getMe = (token) => call('GET', '/me', { token })
const logout = (token) => call('POST', '/auth/logout', { token })
const refresh = (refreshToken) => call('POST', '/auth/refresh', { body: { refreshToken } })
const auditOf = (action, actorId) =>
  q('SELECT outcome, actor_kind, actor_id FROM audit_events WHERE action = $1 AND actor_id = $2 ORDER BY at', [
    action,
    actorId,
  ])

/** Active staff member (optionally in a team) + a live session; returns ids and the issued tokens. */
const staffWithSession = async (role, { teamId } = {}) => {
  const name = `NV Tổng Hợp ${role}`
  const [staff] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, $3, 'active') RETURNING id",
    [`u_${randomUUID()}`, role, name],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, staff.id])
  return { staffId: staff.id, name, ...(await newSession(staff.id)) }
}
const newSession = async (staffId) => {
  const tokens = await db.transaction((tx) => tokenService.startSession(tx, staffId, clock.now()))
  const claims = JSON.parse(Buffer.from(tokens.accessToken.split('.')[1], 'base64url').toString())
  return { sessionId: claims.jti, ...tokens }
}

let teamId
let patientId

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
  ;[{ id: teamId }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm L4a tổng hợp') RETURNING id")
  ;[{ id: patientId }] = await q(
    "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2024-01-01', 'nam', 'Teo đường mật', $2) RETURNING id",
    [`L4A-${randomUUID().slice(0, 8)}`, teamId],
  )
})
afterAll(() => app?.close())

test('BR-1: GET /v1/me returns exactly id (M3.14), role, status, name, teamIds, videoEnabled (and patientCodes, M2-L8a) of the caller', async () => {
  const nurse = await staffWithSession('nurse', { teamId })
  const res = await getMe(nurse.accessToken)
  assert.equal(res.status, 200, JSON.stringify(res.body))
  assert.deepEqual(Object.keys(res.body).sort(), [
    'id',
    'name',
    'patientCodes',
    'role',
    'status',
    'teamIds',
    'videoEnabled',
  ])
  assert.deepEqual(res.body, {
    id: nurse.staffId,
    role: 'nurse',
    status: 'active',
    name: nurse.name,
    teamIds: [teamId],
    patientCodes: [],
    videoEnabled: false,
  })
  meSchema.parse(res.body)
})

test('BR-1: a live break-glass grant and an empty teamIds never leak into /v1/me', async () => {
  const doctor = await staffWithSession('doctor')
  await q(
    "INSERT INTO access_grants (staff_id, patient_id, kind, reason, expires_at) VALUES ($1, $2, 'breakGlass', 'Cấp cứu ngoài giờ, cần xem hồ sơ', $3)",
    [doctor.staffId, patientId, new Date(Date.now() + 3_600_000)],
  )
  const res = await getMe(doctor.accessToken)
  assert.equal(res.status, 200, JSON.stringify(res.body))
  assert.deepEqual(Object.keys(res.body).sort(), [
    'id',
    'name',
    'patientCodes',
    'role',
    'status',
    'teamIds',
    'videoEnabled',
  ])
  assert.deepEqual(res.body.teamIds, [])
  const text = JSON.stringify(res.body)
  assert.ok(!text.includes(patientId), 'grant patientId leaked')
  assert.ok(!text.includes('Cấp cứu'), 'grant reason leaked')
})

test('BR-2: every staff role gets its own /v1/me (200) and can log out (204); caregiver comes with L8a', async () => {
  for (const role of ['nurse', 'doctor', 'head', 'admin']) {
    const s = await staffWithSession(role, role === 'nurse' || role === 'doctor' ? { teamId } : {})
    const me = await getMe(s.accessToken)
    assert.equal(me.status, 200, `${role}: ${JSON.stringify(me.body)}`)
    assert.equal(me.body.role, role)
    assert.equal(me.body.name, s.name)
    assert.deepEqual(me.body.teamIds, role === 'nurse' || role === 'doctor' ? [teamId] : [])
    const out = await logout(s.accessToken)
    assert.equal(out.status, 204, `${role}: ${JSON.stringify(out.body)}`)
    assert.equal(out.body, undefined)
  }
})

test('BR-2: without a token both routes answer 401 AUTH_REQUIRED', async () => {
  for (const res of [await getMe(undefined), await logout(undefined)]) {
    assert.equal(res.status, 401)
    assert.equal(errorEnvelopeSchema.parse(res.body).code, 'AUTH_REQUIRED')
  }
})

test('BR-3: logout revokes the current family and session only, audits auth.logout ok once, old access → 401', async () => {
  const s = await staffWithSession('doctor', { teamId })
  const other = await newSession(s.staffId)
  // A rotated token in the family too, so "every token of the family" is more than one row.
  const rotated = await refresh(s.refreshToken)
  assert.equal(rotated.status, 200)

  const out = await logout(rotated.body.accessToken)
  assert.equal(out.status, 204, JSON.stringify(out.body))

  const family = await q('SELECT revoked_at FROM refresh_tokens WHERE family_id = $1', [s.sessionId])
  assert.ok(family.length >= 2)
  for (const row of family) assert.ok(row.revoked_at, 'every refresh token of the family is revoked')
  const [session] = await q('SELECT revoked_at FROM staff_sessions WHERE id = $1', [s.sessionId])
  assert.ok(session.revoked_at)

  const [otherSession] = await q('SELECT revoked_at FROM staff_sessions WHERE id = $1', [other.sessionId])
  assert.equal(otherSession.revoked_at, null, 'another session of the same staff member is untouched')
  const otherLive = await q(
    'SELECT count(*)::int AS n FROM refresh_tokens WHERE family_id = $1 AND revoked_at IS NULL',
    [other.sessionId],
  )
  assert.equal(otherLive[0].n, 1)
  assert.equal((await getMe(other.accessToken)).status, 200)

  assert.deepEqual(await auditOf('auth.logout', s.staffId), [
    { outcome: 'ok', actor_kind: 'staff', actor_id: s.staffId },
  ])

  const again = await getMe(rotated.body.accessToken)
  assert.equal(again.status, 401)
  assert.equal(errorEnvelopeSchema.parse(again.body).code, 'AUTH_REQUIRED')
  assert.equal((await logout(rotated.body.accessToken)).status, 401)
  assert.equal((await auditOf('auth.logout', s.staffId)).length, 1, 'a second logout is not audited again')
})

// Reason and audit after logout stay as SRS FR-1002 has them (owner decision at approve-trd); only the 401 is checked.
test('BR-4: after logout the current and an older refresh token → 401 AUTH_REQUIRED', async () => {
  const s = await staffWithSession('nurse', { teamId })
  const rotated = await refresh(s.refreshToken)
  assert.equal(rotated.status, 200)
  assert.equal((await logout(rotated.body.accessToken)).status, 204)
  for (const token of [rotated.body.refreshToken, s.refreshToken]) {
    const res = await refresh(token)
    assert.equal(res.status, 401)
    assert.equal(errorEnvelopeSchema.parse(res.body).code, 'AUTH_REQUIRED')
  }
})

// OQ-086: the idle guard stays on logout; the client deletes its tokens locally and the family is left to expire.
test('OQ-086: logout on an idle session → 401 idle, family not revoked, no auth.logout audit', async () => {
  const MIN = 60_000
  const t0 = Date.now()
  const at = (ms) => {
    clock.now = () => new Date(t0 + ms)
  }
  try {
    at(0)
    const s = await staffWithSession('nurse', { teamId })
    at(10 * MIN)
    const r = await refresh(s.refreshToken)
    assert.equal(r.status, 200)
    at(15 * MIN)
    const out = await logout(r.body.accessToken)
    assert.equal(out.status, 401)
    assert.equal(out.body.details?.find((d) => d.path === 'reason')?.code, 'idle')
    const live = await q('SELECT count(*)::int AS n FROM refresh_tokens WHERE family_id = $1 AND revoked_at IS NULL', [
      s.sessionId,
    ])
    assert.equal(live[0].n, 1, 'idle logout revokes nothing')
    assert.deepEqual(await auditOf('auth.logout', s.staffId), [])
  } finally {
    clock.now = () => new Date()
  }
})
