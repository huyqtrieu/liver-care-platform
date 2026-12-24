// M5-L12: on-call access from a danger alert (D-23, OQ-033 — proposal waiting khoa; HZ-44, HZ-51, HZ-54). Behind
// ONCALL_GRANT_ENABLED, off by default. The sweep clock is an argument; T and the rota are test values. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, beforeEach, inject, test } from 'vitest'
import { insertReport } from './report-fixture.mjs'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')

const T_MIN = 7
const MIN = 60_000
let app
let url
let db
let owner
let audit
let tokenService
let sweepAlerts
let loadPolicy
let patient
let other
let s

const q = async (text, params) => (await db.$client.query(text, params)).rows
const one = async (text, params) => (await q(text, params))[0].id
const call = async (method, path, who, body) => {
  const res = await fetch(`${url}/v1${path}`, {
    method,
    headers: { authorization: `Bearer ${who.token}`, ...(body && { 'content-type': 'application/json' }) },
    body: body && JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}
const staff = async (role, teamId) => {
  const username = `u_${randomUUID()}`
  const id = await one(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Trực Tổng Hợp', 'active') RETURNING id",
    [username, role],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, id])
  const tokens = await db.transaction((tx) => tokenService.startSession(tx, id, new Date()))
  return { id, username, token: tokens.accessToken }
}
const policy = (shifts) =>
  loadPolicy(db, audit, {
    file: {
      chain: ['team', 'onDuty', 'head'],
      ackTimeoutMin: T_MIN,
      rota: shifts.map(([from, to, person]) => ({
        from: new Date(from).toISOString(),
        to: new Date(to).toISOString(),
        staffIds: [person.id],
      })),
    },
    by: s.head.username,
    reason: 'Thử quyền trực tổng hợp',
    now: new Date(),
  })
/** An open alert whose level 1 has run out at `now`. */
const overdue = async (now) => {
  const reportId = await insertReport(q, patient)
  const id = await one(
    'INSERT INTO danger_alerts (report_id, patient_id, received_at, escalate_at) VALUES ($1, $2, $3, $4) RETURNING id',
    [reportId, patient, new Date(now - 10 * MIN), new Date(now - MIN)],
  )
  return { id, reportId }
}
const errors = []
const sweep = (now, onCall = true) => sweepAlerts(db, audit, new Date(now), (_, err) => errors.push(err), onCall)
const grants = (alertId) => q('SELECT * FROM access_grants WHERE alert_id = $1 ORDER BY granted_at, id', [alertId])
const steps = async (id) =>
  (
    await q('SELECT level, cause, recipient_count n FROM alert_escalations WHERE alert_id = $1 ORDER BY at, seq', [id])
  ).map((r) => `${r.level} ${r.cause} ${r.n}`)

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB, createDb } = require('../../dist/platform/db.js')
  const { AUDIT } = require('../../dist/platform/audit.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  ;({ sweepAlerts } = require('../../dist/modules/alerts/index.js'))
  ;({ loadPolicy } = require('../../dist/modules/alerts/load-policy.js'))
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  audit = app.get(AUDIT)
  tokenService = app.get(TokenService)
  owner = createDb(inject('migrationUrl'))
})
const clean = () => owner.$client.query('TRUNCATE escalation_policies, alert_escalations, access_grants, danger_alerts')
beforeEach(async () => {
  await clean()
  errors.length = 0
  await q("UPDATE staff_users SET status = 'deactivated' WHERE role = 'head'")
  const team = await one("INSERT INTO care_teams (name) VALUES ('Nhóm (M5-L12)') RETURNING id")
  const away = await one("INSERT INTO care_teams (name) VALUES ('Nhóm khác (M5-L12)') RETURNING id")
  const add = () =>
    one(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Trực Tổng Hợp', '2023-03-15', 'nu', 'Teo đường mật', $2) RETURNING id",
      [`P-${randomUUID().slice(0, 8)}`, team],
    )
  patient = await add()
  other = await add()
  s = {
    nurse: await staff('nurse', team),
    doctor: await staff('doctor', team),
    duty: await staff('doctor', away),
    next: await staff('doctor', away),
    head: await staff('head'),
  }
})
afterAll(async () => {
  await clean()
  await owner.$client.end()
  await app?.close()
})

test('level 2 reached: the on-duty doctor opens and acknowledges this patient only, and the audit says why', async () => {
  const now = Date.now()
  const end = now + 60 * MIN
  await policy([[now - 60 * MIN, end, s.duty]])
  const { id, reportId } = await overdue(now)
  assert.equal((await call('GET', `/alerts/${id}`, s.duty)).status, 404)
  assert.deepEqual(await sweep(now), { escalated: 1, failed: 0 })
  assert.deepEqual(await steps(id), ['2 timeout 1'])
  const [g] = await grants(id)
  assert.deepEqual([g.staff_id, g.patient_id, g.kind, g.expires_at.getTime()], [s.duty.id, patient, 'onCall', end])

  assert.equal((await call('GET', `/alerts/${id}`, s.duty)).status, 200)
  assert.equal((await call('GET', `/patients/${patient}`, s.duty)).status, 200)
  assert.equal((await call('GET', `/patients/${other}`, s.duty)).status, 404, 'another patient of the same team')
  assert.equal((await call('GET', `/alerts/${id}`, s.next)).status, 404, 'somebody not on duty')
  assert.equal((await call('POST', `/alerts/${id}/ack`, s.duty)).status, 200)

  const trail = async (target, action) =>
    (await q('SELECT actor_kind, reason FROM audit_events WHERE target_id = $1 AND action = $2', [target, action])).map(
      (a) => [a.actor_kind, a.reason],
    )
  assert.deepEqual(await trail(g.id, 'access.onCall'), [['system', `staff:${s.duty.id}`]])
  assert.match(JSON.stringify(await trail(id, 'alert.ack')), /onCall/)

  // Closed: the access ends in the same transaction, so on the next request.
  const review = await call('POST', `/symptom-reports/${reportId}/review`, s.duty, { outcome: 'daGoiGiaDinh' })
  assert.equal(review.status, 200, JSON.stringify(review.body))
  assert.equal((await call('GET', `/patients/${patient}`, s.duty)).status, 404)
  assert.deepEqual(await trail(g.id, 'access.onCallEnded'), [['staff', `staff:${s.duty.id}`]])
  assert.deepEqual(errors, [])
})

test('two alerts of one child: closing one leaves the access that belongs to the other', async () => {
  const now = Date.now()
  await policy([[now - 60 * MIN, now + 60 * MIN, s.duty]])
  const first = await overdue(now)
  await sweep(now)
  const second = await overdue(now + 1000)
  await sweep(now + 1000)
  assert.equal((await grants(second.id)).length, 1, 'its own grant, although the first one already opens the record')
  for (const { id } of [first, second]) assert.equal((await call('POST', `/alerts/${id}/ack`, s.duty)).status, 200)
  const review = (r) => call('POST', `/symptom-reports/${r.reportId}/review`, s.duty, { outcome: 'daGoiGiaDinh' })
  assert.equal((await review(first)).status, 200)
  assert.equal((await review(second)).status, 200)
  assert.equal((await call('GET', `/patients/${patient}`, s.duty)).status, 404)
})

test('the shift ends → no access; the next shift gets its own grant at the next pass, once', async () => {
  const now = Date.now()
  await policy([
    [now - 120 * MIN, now - 2 * MIN, s.duty],
    [now - 2 * MIN, now + 60 * MIN, s.next],
  ])
  const before = now - 3 * MIN
  const { id } = await overdue(before)
  await sweep(before)
  assert.deepEqual(
    (await grants(id)).map((g) => g.staff_id),
    [s.duty.id],
  )
  assert.equal((await call('GET', `/alerts/${id}`, s.duty)).status, 404, 'the shift is over by now')
  // Deadline of level 2 not reached yet: nothing escalates, the new shift gets access all the same.
  assert.deepEqual(await sweep(now), { escalated: 0, failed: 0 })
  await sweep(now + 1000)
  assert.deepEqual(
    (await grants(id)).map((g) => g.staff_id),
    [s.duty.id, s.next.id],
  )
  assert.equal((await call('GET', `/alerts/${id}`, s.next)).status, 200)
})

test('no grant for a team member on duty, a locked account, or an alert somebody already took', async () => {
  const now = Date.now()
  await policy([
    [now - MIN * 60, now + 60 * MIN, s.doctor],
    [now - MIN * 60, now + 60 * MIN, s.next],
  ])
  await q("UPDATE staff_users SET status = 'locked' WHERE id = $1", [s.next.id])
  const { id } = await overdue(now)
  await sweep(now)
  assert.deepEqual(await steps(id), ['2 timeout 1'])
  assert.deepEqual(await grants(id), [])
  await policy([[now - 60 * MIN, now + 60 * MIN, s.duty]])
  assert.equal((await call('POST', `/alerts/${id}/ack`, s.nurse)).status, 200)
  await sweep(now + 1000)
  assert.deepEqual(await grants(id), [])
})

test('on-call access is no break-glass: not in the daily limit, the review list, or the early end', async () => {
  const now = Date.now()
  await policy([[now - 60 * MIN, now + 60 * MIN, s.duty]])
  const { id } = await overdue(now)
  await sweep(now)
  const [g] = await grants(id)
  const list = await call('GET', '/access-grants?pending=true', s.head)
  assert.equal(list.status, 200, JSON.stringify(list.body))
  assert.ok(!JSON.stringify(list.body).includes(g.id))
  assert.equal((await call('POST', `/access-grants/${g.id}/revoke`, s.duty)).status, 404)
  assert.equal((await call('POST', `/access-grants/${g.id}/review`, s.head, {})).status, 404)
  assert.equal((await grants(id))[0].revoked_at, null)
})

test('flag off: an on-duty doctor outside the team is skipped and gets nothing, as before', async () => {
  const now = Date.now()
  await policy([[now - 60 * MIN, now + 60 * MIN, s.duty]])
  const { id } = await overdue(now)
  await sweep(now, false)
  assert.deepEqual(await steps(id), ['2 noRecipient 0', '3 timeout 1'])
  assert.deepEqual(await grants(id), [])
  assert.equal((await call('GET', `/alerts/${id}`, s.duty)).status, 404)
})
