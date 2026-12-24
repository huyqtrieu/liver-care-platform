// M2-L13: FR-1007 break-glass — reason ≥ 15, 4 h, ends early (GAP-22, HZ-51: the next request loses access), head
// review once, overdue after BREAK_GLASS_REVIEW_HOURS (72 h — proposal, OQ-045). Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const {
  accessGrantSchema,
  errorEnvelopeSchema,
  grantReviewListSchema,
  grantReviewSchema,
} = require('@liver-care/contracts')

const REASON = 'Cấp cứu đêm, BS phụ trách vắng'
let app
let url
let db
let env
let tokenService
let clock
let teamA
let teamB
let head
let admin

const q = async (text, params) => (await db.$client.query(text, params)).rows
const call = async (method, path, token, body) => {
  const res = await fetch(`${url}/v1${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body && { 'content-type': 'application/json' }) },
    body: body && JSON.stringify(body),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : undefined }
}
const codeOf = (res) => errorEnvelopeSchema.parse(res.body).code
const staff = async (role, teamId) => {
  const [s] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, $3, 'active') RETURNING id",
    [`u_${randomUUID()}`, role, `NV Tổng Hợp ${role}`],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, s.id])
  const tokens = await db.transaction((tx) => tokenService.startSession(tx, s.id, clock.now()))
  return { id: s.id, token: tokens.accessToken }
}
const patient = async (teamId) =>
  (
    await q(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2024-01-01', 'nu', 'Teo đường mật', $2) RETURNING id, code",
      [`L13-${randomUUID().slice(0, 8)}`, teamId],
    )
  )[0]
const breakGlass = (who, patientId, reason = REASON) => call('POST', '/access-grants', who.token, { patientId, reason })
/** A grant made `hoursAgo` in the past (4 h long, like a real one), straight in the DB. */
const oldGrant = async (staffId, patientId, hoursAgo) =>
  (
    await q(
      `INSERT INTO access_grants (staff_id, patient_id, kind, reason, granted_at, expires_at)
       VALUES ($1, $2, 'breakGlass', $3, now() - make_interval(hours => $4), now() - make_interval(hours => $4 - 4)) RETURNING id`,
      [staffId, patientId, REASON, hoursAgo],
    )
  )[0].id
const reviews = async (token, query = '?limit=100') =>
  grantReviewListSchema.parse((await call('GET', `/access-grants${query}`, token)).body).data

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  ;({ clock } = require('../../dist/platform/clock.js'))
  const { DB } = require('../../dist/platform/db.js')
  const { ENV } = require('../../dist/platform/env.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  env = app.get(ENV)
  tokenService = app.get(TokenService)
  ;[{ id: teamA }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm L13 A') RETURNING id")
  ;[{ id: teamB }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm L13 B') RETURNING id")
  head = await staff('head')
  admin = await staff('admin')
})
afterAll(() => app?.close())

test('create: 14 characters → 400; 15 → 201, 4 h, audit access.breakGlass without the reason', async () => {
  const doc = await staff('doctor', teamA)
  const p = await patient(teamB)
  const short = await breakGlass(doc, p.id, `  ${'x'.repeat(14)}  `)
  assert.equal(short.status, 400)
  assert.equal(codeOf(short), 'VALIDATION_FAILED')
  const res = await breakGlass(doc, p.id, 'x'.repeat(15))
  assert.equal(res.status, 201, JSON.stringify(res.body))
  const g = accessGrantSchema.parse(res.body)
  assert.equal(new Date(g.expiresAt) - new Date(g.grantedAt), 4 * 3_600_000)
  assert.equal(g.revokedAt, null)
  const audit = await q(
    "SELECT category, outcome, actor_id, patient_id, reason, detail FROM audit_events WHERE action = 'access.breakGlass' AND target_id = $1",
    [g.id],
  )
  assert.deepEqual(audit, [
    { category: 'access', outcome: 'ok', actor_id: doc.id, patient_id: p.id, reason: null, detail: null },
  ])
})

test('create: head and admin → 403 SCOPE_DENIED; unknown patient → 404', async () => {
  const p = await patient(teamB)
  for (const who of [head, admin]) {
    const res = await breakGlass(who, p.id)
    assert.equal(res.status, 403)
    assert.equal(codeOf(res), 'SCOPE_DENIED')
  }
  const missing = await breakGlass(await staff('nurse', teamA), randomUUID())
  assert.equal(missing.status, 404)
  assert.equal(codeOf(missing), 'NOT_FOUND')
})

test('HZ-51: the grant opens the record on the next request; ending it closes it on the next request', async () => {
  const nurse = await staff('nurse', teamA)
  const p = await patient(teamB)
  const read = () => call('GET', `/patients/${p.id}`, nurse.token)
  assert.equal((await read()).status, 404)
  const g = (await breakGlass(nurse, p.id)).body
  assert.equal((await read()).status, 200)

  const other = await staff('nurse', teamA)
  assert.equal((await call('POST', `/access-grants/${g.id}/revoke`, other.token)).status, 404, 'only the creator')
  const ended = await call('POST', `/access-grants/${g.id}/revoke`, nurse.token)
  assert.equal(ended.status, 200, JSON.stringify(ended.body))
  assert.ok(accessGrantSchema.parse(ended.body).revokedAt)
  assert.equal((await read()).status, 404)
  const again = await call('POST', `/access-grants/${g.id}/revoke`, nurse.token)
  assert.equal(again.status, 409)
  assert.equal(codeOf(again), 'INVALID_TRANSITION')
  const audit = await q(
    "SELECT actor_id FROM audit_events WHERE action = 'access.breakGlassRevoked' AND target_id = $1",
    [g.id],
  )
  assert.deepEqual(audit, [{ actor_id: nurse.id }])
})

test('an expired grant cannot be ended (409) and gives no access', async () => {
  const doc = await staff('doctor', teamA)
  const p = await patient(teamB)
  const id = await oldGrant(doc.id, p.id, 5)
  assert.equal((await call('GET', `/patients/${p.id}`, doc.token)).status, 404)
  assert.equal((await call('POST', `/access-grants/${id}/revoke`, doc.token)).status, 409)
})

test('BREAK_GLASS_DAILY_LIMIT: off by default; when set, the next grant in 24 h → 429 RATE_LIMITED', async () => {
  const doc = await staff('doctor', teamA)
  const p = await patient(teamB)
  assert.equal(env.BREAK_GLASS_DAILY_LIMIT, 0)
  assert.equal((await breakGlass(doc, p.id)).status, 201)
  assert.equal((await breakGlass(doc, p.id)).status, 201)
  env.BREAK_GLASS_DAILY_LIMIT = 2
  try {
    const res = await breakGlass(doc, p.id)
    assert.equal(res.status, 429)
    assert.equal(codeOf(res), 'RATE_LIMITED')
    assert.equal((await breakGlass(await staff('doctor', teamA), p.id)).status, 201, 'per staff member')
  } finally {
    env.BREAK_GLASS_DAILY_LIMIT = 0
  }
})

test('review list: head and admin read reason, code and names, overdue after 72 h; no record data', async () => {
  const doc = await staff('doctor', teamA)
  const p = await patient(teamB)
  const fresh = await oldGrant(doc.id, p.id, 71)
  const late = await oldGrant(doc.id, p.id, 73)
  for (const who of [head, admin]) {
    const rows = await reviews(who.token, '?pending=true&limit=100')
    const byId = new Map(rows.map((r) => [r.id, r]))
    assert.equal(byId.get(fresh).overdue, false)
    assert.equal(byId.get(late).overdue, true)
    assert.equal(byId.get(late).reason, REASON)
    assert.equal(byId.get(late).patientCode, p.code)
    assert.deepEqual(byId.get(late).staff, { id: doc.id, name: 'NV Tổng Hợp doctor' })
  }
  const raw = JSON.stringify((await call('GET', '/access-grants?limit=100', head.token)).body)
  assert.ok(!raw.includes('Bé Tổng Hợp') && !raw.includes('Teo đường mật'), 'no record data')
  const views = await q("SELECT detail FROM audit_events WHERE action = 'access.grantsView' AND actor_id = $1", [
    admin.id,
  ])
  assert.ok(views.length >= 1)
  for (const role of ['nurse', 'doctor']) {
    const res = await call('GET', '/access-grants', (await staff(role, teamA)).token)
    assert.equal(res.status, 403, role)
  }
})

test('review: head records it once (then 409); admin and nurse → 403; the note stays out of the audit row', async () => {
  const doc = await staff('doctor', teamA)
  const p = await patient(teamB)
  const id = await oldGrant(doc.id, p.id, 80)
  for (const who of [admin, await staff('nurse', teamA)]) {
    const res = await call('POST', `/access-grants/${id}/review`, who.token, {})
    assert.equal(res.status, 403)
    assert.equal(codeOf(res), 'SCOPE_DENIED')
  }
  const res = await call('POST', `/access-grants/${id}/review`, head.token, { note: 'Đã gọi xác nhận với BS trực' })
  assert.equal(res.status, 200, JSON.stringify(res.body))
  const r = grantReviewSchema.parse(res.body)
  assert.equal(r.reviewer.id, head.id)
  assert.equal(r.reviewNote, 'Đã gọi xác nhận với BS trực')
  assert.equal(r.overdue, false)
  assert.ok(!(await reviews(head.token, '?pending=true&limit=100')).some((x) => x.id === id))
  const again = await call('POST', `/access-grants/${id}/review`, head.token, {})
  assert.equal(again.status, 409)
  assert.equal(codeOf(again), 'INVALID_TRANSITION')
  assert.equal((await call('POST', `/access-grants/${randomUUID()}/review`, head.token, {})).status, 404)
  const audit = await q(
    "SELECT actor_id, reason, detail FROM audit_events WHERE action = 'access.breakGlassReviewed' AND target_id = $1",
    [id],
  )
  assert.deepEqual(audit, [{ actor_id: head.id, reason: null, detail: null }])
})

test('review: 40 parallel reviews on a pool of 10 all answer', async () => {
  const doc = await staff('doctor', teamA)
  const p = await patient(teamB)
  const ids = await Promise.all(Array.from({ length: 40 }, () => oldGrant(doc.id, p.id, 80)))
  const done = await Promise.all(ids.map((id) => call('POST', `/access-grants/${id}/review`, head.token, {})))
  assert.deepEqual([...new Set(done.map((r) => r.status))], [200])
})

test('FR-1006: admin still cannot open a clinical record', async () => {
  const p = await patient(teamB)
  const res = await call('GET', `/patients/${p.id}`, admin.token)
  assert.equal(res.status, 403)
})
