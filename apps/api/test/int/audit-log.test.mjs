// M2-L12: GET /v1/audit-events (FR-904, FR-1006): head and admin read the log, filters, keyset cursor, no free text.
// Synthetic only. Rows of this file sit in 2099 so parallel test files writing audit rows never land in its pages.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { auditEventListSchema, errorEnvelopeSchema } = require('@liver-care/contracts')

const SINCE = '2099-01-01T00:00:00.000Z'
let app
let url
let db
let tokenService
let clock
let head
let admin
let author
let patient

const q = async (text, params) => (await db.$client.query(text, params)).rows
const list = async (token, query = '') => {
  const res = await fetch(`${url}/v1/audit-events${query}`, { headers: { authorization: `Bearer ${token}` } })
  return { status: res.status, body: await res.json() }
}
const staffWithSession = async (role) => {
  const name = `NV Tổng Hợp ${role}`
  const [staff] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, $3, 'active') RETURNING id",
    [`u_${randomUUID()}`, role, name],
  )
  const tokens = await db.transaction((tx) => tokenService.startSession(tx, staff.id, clock.now()))
  return { id: staff.id, name, token: tokens.accessToken }
}
const views = (actorId) =>
  q("SELECT count(*)::int AS n FROM audit_events WHERE action = 'audit.view' AND actor_id = $1", [actorId])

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
  head = await staffWithSession('head')
  admin = await staffWithSession('admin')
  author = await staffWithSession('doctor')
  const [{ id: teamId }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm L12 tổng hợp') RETURNING id")
  const code = `L12-${randomUUID().slice(0, 8)}`
  ;[patient] = await q(
    "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2024-01-01', 'nu', 'Teo đường mật', $2) RETURNING id, code",
    [code, teamId],
  )
  // 7 rows, two sharing one timestamp (keyset tie on `at`). actor_name left empty: the API looks the name up.
  const rows = [
    ['2099-01-01T00:00:01Z', 'auth', 'auth.login', 'denied'],
    ['2099-01-01T00:00:02Z', 'auth', 'auth.mfa', 'ok'],
    ['2099-01-01T00:00:03Z', 'access', 'access.denied', 'denied'],
    ['2099-01-01T00:00:04Z', 'view', 'record.read', 'ok'],
    ['2099-01-01T00:00:04Z', 'view', 'record.read', 'denied'],
    ['2099-01-01T00:00:05Z', 'admin', 'admin.staffUnlock', 'ok'],
    ['2099-01-01T00:00:06Z', 'access', 'access.breakGlass', 'ok'],
  ]
  for (const [at, category, action, outcome] of rows)
    await q(
      `INSERT INTO audit_events (at, actor_kind, actor_id, actor_role, category, action, outcome, patient_id, reason, detail)
       VALUES ($1, 'staff', $2, 'doctor', $3, $4, $5, $6, 'Bé sốt 39 độ, nôn ra máu', '{"fields":["address"],"count":2}')`,
      [at, author.id, category, action, outcome, patient.id],
    )
})
afterAll(() => app?.close())

test('head and admin read the log (200); nurse and doctor get 403 SCOPE_DENIED', async () => {
  for (const who of [head, admin]) assert.equal((await list(who.token, `?since=${SINCE}`)).status, 200)
  for (const role of ['nurse', 'doctor']) {
    const res = await list((await staffWithSession(role)).token)
    assert.equal(res.status, 403)
    assert.equal(errorEnvelopeSchema.parse(res.body).code, 'SCOPE_DENIED')
  }
})

test('rows: newest first, contract shape, names and record code resolved, no free-text reason', async () => {
  const res = await list(head.token, `?since=${SINCE}`)
  const page = auditEventListSchema.parse(res.body)
  assert.equal(page.data.length, 7)
  assert.equal(page.nextCursor, null)
  assert.deepEqual(
    page.data.map((r) => r.action),
    ['access.breakGlass', 'admin.staffUnlock', 'record.read', 'record.read', 'access.denied', 'auth.mfa', 'auth.login'],
  )
  const row = page.data[0]
  assert.deepEqual(row.actor, { kind: 'staff', id: author.id, name: author.name, role: 'doctor' })
  assert.equal(row.patientCode, patient.code)
  assert.deepEqual(row.detail, { fields: ['address'], count: 2 })
  const raw = JSON.stringify(res.body)
  assert.ok(!raw.includes('reason') && !raw.includes('sốt'), 'the reason column never leaves the API')
})

test('filters: several categories, outcome, since', async () => {
  const denied = auditEventListSchema.parse((await list(head.token, `?since=${SINCE}&outcome=denied`)).body)
  assert.deepEqual(
    denied.data.map((r) => r.action),
    ['record.read', 'access.denied', 'auth.login'],
  )
  const two = auditEventListSchema.parse((await list(head.token, `?since=${SINCE}&category=auth,access`)).body)
  assert.deepEqual(
    two.data.map((r) => r.action),
    ['access.breakGlass', 'access.denied', 'auth.mfa', 'auth.login'],
  )
  const later = auditEventListSchema.parse((await list(head.token, '?since=2099-01-01T00:00:05Z')).body)
  assert.deepEqual(
    later.data.map((r) => r.action),
    ['access.breakGlass', 'admin.staffUnlock'],
  )
})

test('cursor pages of 2 walk all 7 rows once, through the timestamp tie', async () => {
  const seen = []
  let cursor = ''
  for (let i = 0; i < 10; i++) {
    const page = auditEventListSchema.parse((await list(admin.token, `?since=${SINCE}&limit=2${cursor}`)).body)
    seen.push(...page.data.map((r) => r.id))
    if (!page.nextCursor) break
    cursor = `&cursor=${page.nextCursor}`
  }
  const all = auditEventListSchema.parse((await list(admin.token, `?since=${SINCE}`)).body)
  assert.deepEqual(
    seen,
    all.data.map((r) => r.id),
  )
})

test('reading the first page leaves one audit.view row; following pages do not', async () => {
  const before = (await views(head.id))[0].n
  const first = auditEventListSchema.parse((await list(head.token, `?since=${SINCE}&limit=2`)).body)
  assert.equal((await views(head.id))[0].n, before + 1)
  await list(head.token, `?since=${SINCE}&limit=2&cursor=${first.nextCursor}`)
  assert.equal((await views(head.id))[0].n, before + 1)
})

test('invalid category, outcome or cursor → 400 VALIDATION_FAILED', async () => {
  for (const query of ['?category=auth,nope', '?outcome=maybe', '?cursor=not-a-uuid', '?limit=101']) {
    const res = await list(head.token, query)
    assert.equal(res.status, 400, query)
    assert.equal(errorEnvelopeSchema.parse(res.body).code, 'VALIDATION_FAILED')
  }
})
