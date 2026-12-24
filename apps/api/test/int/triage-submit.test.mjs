// M5-L6b: POST /v1/patients/:id/symptoms (FR-201, FR-209, FR-1207; D-05, D-06, D-07, D-21, D-33; HZ-01, HZ-13, HZ-59,
// HZ-69, HZ-71). The whole file runs with Valkey unreachable: a danger report may not depend on it. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { errorEnvelopeSchema, symptomReportSchema } = require('@liver-care/contracts')

const REDIS_URL = process.env.REDIS_URL
const NOTE = 'Ghi chú tổng hợp không được lọt ra ngoài'

let app
let url
let db
let env
let audit
let tokenService
const p = {}
const who = {}

const q = async (text, params) => (await db.$client.query(text, params)).rows
const one = async (text, params) => (await q(text, params))[0].id
const send = async (as, patient, body, key = randomUUID()) => {
  const res = await fetch(`${url}/v1/patients/${p[patient] ?? patient}/symptoms`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(as && { authorization: `Bearer ${who[as].token}` }),
      ...(key && { 'idempotency-key': key }),
    },
    body: JSON.stringify({ symptoms: [], photoCount: 0, ...body }),
  })
  return { status: res.status, body: await res.json() }
}
const ok = (res, label) => {
  assert.equal(res.status, 200, `${label ?? ''} ${JSON.stringify(res.body)}`)
  return symptomReportSchema.parse(res.body)
}
const expectError = (res, status, code, label) => {
  assert.equal(res.status, status, label)
  assert.equal(errorEnvelopeSchema.parse(res.body).code, code, label)
}
const count = async (table, column, value) =>
  (await q(`SELECT count(*)::int n FROM ${table} WHERE ${column} = $1`, [value]))[0].n
const alertsOf = (reportId) => q('SELECT * FROM danger_alerts WHERE report_id = $1', [reportId])
const BREATHLESS = { symptoms: ['khoTho'] }

const staff = async (key, role, teamId) => {
  const id = await one(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`, role],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, id])
  who[key] = { id, token: (await db.transaction((tx) => tokenService.startSession(tx, id, new Date()))).accessToken }
}
const caregiver = async (key, links) => {
  const id = await one(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, 'active') RETURNING id",
    [`h_${randomUUID()}`],
  )
  for (const [patient, level, status] of links)
    await q(
      "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, 'Mẹ', 'guardian', $3, $4)",
      [id, p[patient], level, status],
    )
  who[key] = {
    id,
    token: (await db.transaction((tx) => tokenService.startPatientSession(tx, id, new Date()))).accessToken,
  }
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  process.env.REDIS_URL = 'redis://:none@127.0.0.1:1'
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB } = require('../../dist/platform/db.js')
  const { ENV } = require('../../dist/platform/env.js')
  const { AUDIT } = require('../../dist/platform/audit.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  env = app.get(ENV)
  audit = app.get(AUDIT)
  tokenService = app.get(TokenService)
  const team = await one("INSERT INTO care_teams (name) VALUES ('Nhóm (M5-L6b)') RETURNING id")
  for (const key of ['An', 'Binh', 'Cuong'])
    p[key] = await one(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, $2, '2023-03-15', 'nu', 'Teo đường mật', $3) RETURNING id",
      [`${key}-${randomUUID().slice(0, 8)}`, `Bé Tổng Hợp ${key}`, team],
    )
  await staff('nurse', 'nurse', team)
  await staff('head', 'head')
  await staff('admin', 'admin')
  // No consent row for anybody in this file.
  await caregiver('mom', [
    ['An', 'full', 'active'],
    ['Binh', 'full', 'active'],
  ])
  await caregiver('dad', [['An', 'full', 'active']])
  await caregiver('grandma', [['An', 'view', 'active']])
})
afterAll(async () => {
  process.env.REDIS_URL = REDIS_URL
  await app?.close()
})

test('danger: classified by the server, stored with one alert, one event; nobody has seen it yet', async () => {
  const r = ok(await send('mom', 'An', { ...BREATHLESS, note: NOTE }))
  assert.deepEqual([r.severity, r.reasons, r.callNow, r.rulesetVersion], ['danger', ['Khó thở'], false, 'tam-1'])
  assert.deepEqual([r.status, r.acknowledgedAt, r.handledAt, r.reportedBy], ['new', null, null, null])
  const [alert, ...more] = await alertsOf(r.id)
  assert.equal(more.length, 0)
  assert.deepEqual([alert.status, alert.patient_id], ['open', p.An])
  assert.equal(alert.received_at.toISOString(), r.receivedAt)
  const events = await q("SELECT envelope FROM outbox WHERE envelope->>'aggregateId' = $1", [alert.id])
  assert.equal(events.length, 1)
  const trail = await q('SELECT * FROM audit_events WHERE target_id = ANY($1)', [[r.id, alert.id]])
  assert.deepEqual(trail.map((a) => a.action).sort(), ['alert.raise', 'symptom.report'])
  const outside = JSON.stringify([events, trail])
  for (const secret of [NOTE, 'Khó thở', 'khoTho', 'danger']) assert.ok(!outside.includes(secret), secret)
})

test('caution, stable and "no symptoms" are stored without an alert', async () => {
  for (const [body, severity] of [
    [{ symptoms: ['nonOi'] }, 'caution'],
    [{ symptoms: ['ngua'] }, 'stable'],
    [{ noSymptoms: true }, 'stable'],
  ]) {
    const r = ok(await send('mom', 'An', body))
    assert.equal(r.severity, severity)
    assert.equal((await alertsOf(r.id)).length, 0)
  }
})

test('the alert and the report stand or fall together', async () => {
  const before = await count('symptom_reports', 'patient_id', p.Binh)
  const record = audit.record
  audit.record = (tx, entry) =>
    entry.action === 'alert.raise' ? Promise.reject(new Error('disk full')) : record(tx, entry)
  try {
    assert.equal((await send('mom', 'Binh', BREATHLESS)).status, 500)
  } finally {
    audit.record = record
  }
  assert.equal(await count('symptom_reports', 'patient_id', p.Binh), before)
})

test('sending exactly the same again, also five at once: one report, one alert, the same answer', async () => {
  const key = randomUUID()
  const body = { ...BREATHLESS, at: '2026-12-24T01:00:00.000Z' }
  const first = ok(await send('mom', 'An', body, key))
  assert.deepEqual(ok(await send('mom', 'An', body, key)), first)
  const together = randomUUID()
  const all = await Promise.all(Array.from({ length: 5 }, () => send('mom', 'An', body, together)))
  const ids = new Set(all.map((r) => ok(r).id))
  assert.equal(ids.size, 1)
  assert.equal((await alertsOf([...ids][0])).length, 1)
  assert.equal(await count('symptom_reports', 'idempotency_key', together), 1)
})

test('the same key with a new danger sign is a new report with its own alert (HZ-71)', async () => {
  const key = randomUUID()
  const mild = ok(await send('mom', 'An', { symptoms: ['vangDa'] }, key))
  const worse = ok(await send('mom', 'An', { symptoms: ['vangDa', 'khoTho'] }, key))
  assert.notEqual(worse.id, mild.id)
  assert.equal(worse.severity, 'danger')
  assert.equal((await alertsOf(worse.id)).length, 1)
})

test('the same key for another child, or from another parent, is another report (HZ-71)', async () => {
  const key = randomUUID()
  const an = ok(await send('mom', 'An', BREATHLESS, key))
  const binh = ok(await send('mom', 'Binh', BREATHLESS, key))
  const dad = ok(await send('dad', 'An', BREATHLESS, key))
  assert.deepEqual([an.patientId, binh.patientId, dad.patientId], [p.An, p.Binh, p.An])
  assert.equal(new Set([an.id, binh.id, dad.id]).size, 3)
})

test('who may send: a view link → 403; other record, revoked link, unknown id → 404; staff and admin → 403', async () => {
  expectError(await send('grandma', 'An', BREATHLESS), 403, 'SCOPE_DENIED')
  expectError(await send('dad', 'Binh', BREATHLESS), 404, 'NOT_FOUND')
  expectError(await send('mom', randomUUID(), BREATHLESS), 404, 'NOT_FOUND')
  for (const key of ['nurse', 'head', 'admin']) expectError(await send(key, 'An', BREATHLESS), 403, 'SCOPE_DENIED', key)
  expectError(await send(undefined, 'An', BREATHLESS), 401, 'AUTH_REQUIRED')
  await caregiver('aunt', [['Cuong', 'full', 'active']])
  const key = randomUUID()
  ok(await send('aunt', 'Cuong', BREATHLESS, key))
  await q("UPDATE patient_links SET status = 'revoked' WHERE user_id = $1", [who.aunt.id])
  expectError(await send('aunt', 'Cuong', BREATHLESS, key), 404, 'NOT_FOUND', 'not even the stored answer')
  const denied = await q(
    "SELECT 1 FROM audit_events WHERE action = 'symptom.report' AND outcome = 'denied' AND actor_id = $1",
    [who.aunt.id],
  )
  assert.equal(denied.length, 1)
})

test('a valid report is never refused for its clock or a missing consent (HZ-59, D-07)', async () => {
  for (const at of ['2025-01-01T00:00:00.000Z', '2028-01-01T00:00:00.000Z']) {
    const r = ok(await send('mom', 'An', { ...BREATHLESS, at }), at)
    assert.equal(r.at, at)
    assert.ok(Math.abs(Date.parse(r.receivedAt) - Date.now()) < 60_000, 'waiting time counts from the server')
  }
  const late = ok(await send('mom', 'An', { ...BREATHLESS, at: '2026-12-24T01:00:00.000Z' }))
  assert.equal((await alertsOf(late.id))[0].reported_at.toISOString(), late.at, 'staff see that it waited on the phone')
  assert.equal(ok(await send('mom', 'An', BREATHLESS)).at, null, 'the server does not make up a device time')
})

test('odd but valid content still gets through: a NUL in the note, the same sign ticked twice', async () => {
  const r = ok(await send('mom', 'An', { symptoms: ['khoTho', 'khoTho'], note: 'a\u0000b' }))
  assert.deepEqual([r.symptoms, r.note, r.severity], [['khoTho'], 'ab', 'danger'])
})

test('with a policy in force the alert gets its deadline when the report is sent', async () => {
  const { loadPolicy } = require('../../dist/modules/alerts/load-policy.js')
  const { createDb } = require('../../dist/platform/db.js')
  const [{ username }] = await q('SELECT username FROM staff_users WHERE id = $1', [who.head.id])
  const file = { chain: ['team', 'head'], ackTimeoutMin: 7, rota: [] }
  await loadPolicy(db, audit, { file, by: username, reason: 'Thử nghiệm tổng hợp', now: new Date() })
  try {
    const r = ok(await send('mom', 'An', BREATHLESS))
    const [alert] = await alertsOf(r.id)
    assert.equal(alert.escalate_at.getTime(), Date.parse(r.receivedAt) + 7 * 60_000)
  } finally {
    const owner = createDb(inject('migrationUrl'))
    await owner.$client.query('TRUNCATE escalation_policies')
    await owner.$client.end()
  }
})

test('what is refused: SRS 5.2 bodies, unknown keys, a missing or malformed Idempotency-Key', async () => {
  const bad = [
    {},
    { noSymptoms: true, symptoms: ['sot'] },
    { noSymptoms: true, stoolColor: 2 },
    { ...BREATHLESS, severity: 'stable' },
  ]
  for (const body of bad) expectError(await send('mom', 'An', body), 400, 'VALIDATION_FAILED', JSON.stringify(body))
  for (const key of [null, 'abc']) expectError(await send('mom', 'An', BREATHLESS, key), 400, 'VALIDATION_FAILED', key)
})

test('closed: production by default, or the flag; nothing is stored (D-33, HZ-69)', async () => {
  const { NODE_ENV, SYMPTOM_REPORTING_ENABLED } = env
  const key = randomUUID()
  const sent = ok(await send('mom', 'An', BREATHLESS, key))
  const before = await count('symptom_reports', 'submitted_by', who.mom.id)
  try {
    env.NODE_ENV = 'production'
    expectError(await send('mom', 'An', BREATHLESS), 503, 'SERVICE_UNAVAILABLE')
    Object.assign(env, { NODE_ENV, SYMPTOM_REPORTING_ENABLED: false })
    expectError(await send('mom', 'An', BREATHLESS), 503, 'SERVICE_UNAVAILABLE')
    assert.equal(await count('symptom_reports', 'submitted_by', who.mom.id), before)
    assert.equal(
      ok(await send('mom', 'An', BREATHLESS, key)).id,
      sent.id,
      'stored before it closed: not "not received"',
    )

    // Open in production without an approved rule set: stored, said to be unclassified, no alert (HZ-70).
    Object.assign(env, { NODE_ENV: 'production', SYMPTOM_REPORTING_ENABLED: true })
    const r = ok(await send('mom', 'An', BREATHLESS))
    assert.deepEqual([r.severity, r.reasons, r.rulesetVersion], [null, [], null])
    assert.equal((await alertsOf(r.id)).length, 0)
  } finally {
    Object.assign(env, { NODE_ENV, SYMPTOM_REPORTING_ENABLED })
  }
})
