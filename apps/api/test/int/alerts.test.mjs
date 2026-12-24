// M5-L3: danger alerts — `raiseAlert` in the caller's transaction, list by scope, acknowledge, resolve (FR-1207, SRS
// 4.1e; HZ-01, HZ-54, HZ-68). The whole file runs with Valkey unreachable: none of this may depend on it. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'
import { insertReport } from './report-fixture.mjs'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { alertListSchema, alertSchema, errorEnvelopeSchema } = require('@liver-care/contracts')
const { alertRaisedEvent } = require('@liver-care/contracts/events')

const HOUR = 3_600_000
const NAME = 'Bé Cảnh Báo Tổng Hợp'
const REDIS_URL = process.env.REDIS_URL

let app
let url
let db
let audit
let alerts
let tokenService
const p = {}
const who = {}

const q = async (text, params) => (await db.$client.query(text, params)).rows
const one = async (text, params) => (await q(text, params))[0].id
const call = async (method, path, as, headers = {}) => {
  const res = await fetch(`${url}/v1${path}`, {
    method,
    headers: { ...(as && { authorization: `Bearer ${who[as].token}` }), ...headers },
  })
  return { status: res.status, body: await res.json() }
}
const ack = (id, as) => call('POST', `/alerts/${id}/ack`, as)
const expectError = (res, status, code, label) => {
  assert.equal(res.status, status, label)
  assert.equal(errorEnvelopeSchema.parse(res.body).code, code, label)
}
const reporter = () => ({ id: who.mom.id, kind: 'patient', name: 'Mẹ Tổng Hợp', role: 'caregiver' })
/** Raises an alert the way `triage` will: inside its own transaction. */
const raise = async (patient = 'A1', { reportId = randomUUID(), receivedAt = new Date() } = {}) => {
  await insertReport(q, p[patient].id, reportId)
  return db.transaction((tx) =>
    alerts.raiseAlert(tx, audit, { reportId, patientId: p[patient].id, receivedAt, reporter: reporter() }),
  )
}
const row = async (id) => (await q('SELECT * FROM danger_alerts WHERE id = $1', [id]))[0]
const audits = (id) =>
  q('SELECT action, outcome, reason, actor_id, category FROM audit_events WHERE target_id = $1 ORDER BY at, id', [id])
const principal = async (key) => ({ id: who[key].id, kind: 'staff', name: 'NV Tổng Hợp', role: who[key].role })

const staff = async (key, role, teamId = null) => {
  const id = await one(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, $3, 'active') RETURNING id",
    [`u_${randomUUID()}`, role, `NV ${key}`],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, id])
  const tokens = await db.transaction((tx) => tokenService.startSession(tx, id, new Date()))
  who[key] = { id, role, token: tokens.accessToken }
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  process.env.REDIS_URL = 'redis://:none@127.0.0.1:1'
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB } = require('../../dist/platform/db.js')
  const { AUDIT } = require('../../dist/platform/audit.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  alerts = require('../../dist/modules/alerts/index.js')
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  audit = app.get(AUDIT)
  tokenService = app.get(TokenService)

  const teamA = await one("INSERT INTO care_teams (name) VALUES ('Nhóm A (M5-L3)') RETURNING id")
  const teamB = await one("INSERT INTO care_teams (name) VALUES ('Nhóm B (M5-L3)') RETURNING id")
  for (const [key, teamId] of [
    ['A1', teamA],
    ['A2', teamA],
    ['B1', teamB],
  ])
    p[key] = {
      teamId,
      id: await one(
        "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, $2, '2023-03-15', 'nu', 'Teo đường mật', $3) RETURNING id",
        [`${key}-${randomUUID().slice(0, 8)}`, NAME, teamId],
      ),
    }
  await staff('nurseA', 'nurse', teamA)
  await staff('doctorA', 'doctor', teamA)
  await staff('nurseB', 'nurse', teamB)
  await staff('granted', 'doctor')
  await staff('expired', 'doctor')
  await staff('head', 'head')
  await staff('admin', 'admin')
  for (const [key, ms] of [
    ['granted', 4 * HOUR],
    ['expired', -HOUR],
  ])
    await q(
      "INSERT INTO access_grants (staff_id, patient_id, kind, reason, granted_at, expires_at) VALUES ($1, $2, 'breakGlass', 'Cấp cứu ngoài giờ, cần xem hồ sơ', now() - interval '5 hours', $3)",
      [who[key].id, p.A1.id, new Date(Date.now() + ms)],
    )
  const mom = await one(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, 'active') RETURNING id",
    [`h_${randomUUID()}`],
  )
  await q(
    "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, 'Mẹ', 'guardian', 'full', 'active')",
    [mom, p.A1.id],
  )
  who.mom = {
    id: mom,
    token: (await db.transaction((tx) => tokenService.startPatientSession(tx, mom, new Date()))).accessToken,
  }
})
afterAll(async () => {
  process.env.REDIS_URL = REDIS_URL
  await app?.close()
})

test('raise: alert, audit and one event in the caller transaction; ids and level only, no patient name', async () => {
  const reportId = randomUUID()
  const receivedAt = new Date('2032-01-01T02:00:00Z')
  const id = await raise('A1', { reportId, receivedAt })
  const r = await row(id)
  assert.deepEqual([r.status, r.level, r.report_id, r.escalate_at], ['open', 1, reportId, null])
  assert.equal(r.received_at.getTime(), receivedAt.getTime())
  const events = await q("SELECT envelope FROM outbox WHERE envelope->>'aggregateId' = $1", [id])
  assert.equal(events.length, 1)
  assert.deepEqual(alertRaisedEvent.parse(events[0].envelope).payload, { alertId: id, level: 1 })
  assert.deepEqual(
    (await audits(id)).map((a) => [a.category, a.action, a.outcome]),
    [['alert', 'alert.raise', 'ok']],
  )
  const everything = JSON.stringify([events, await q('SELECT * FROM audit_events WHERE target_id = $1', [id])])
  assert.ok(!everything.includes(NAME))
})

test('raise: a rollback of the caller leaves no alert, no event, no audit row', async () => {
  const reportId = await insertReport(q, p.A1.id)
  let id
  await assert.rejects(
    db.transaction(async (tx) => {
      const input = { reportId, patientId: p.A1.id, receivedAt: new Date(), reporter: reporter() }
      id = await alerts.raiseAlert(tx, audit, input)
      throw new Error('report insert failed')
    }),
  )
  assert.ok(id)
  assert.equal(await row(id), undefined)
  assert.equal((await q("SELECT 1 FROM outbox WHERE envelope->>'aggregateId' = $1", [id])).length, 0)
  assert.equal((await audits(id)).length, 0)
})

test('raise: a second alert for the same report is refused, the first stays', async () => {
  const reportId = randomUUID()
  await raise('A1', { reportId })
  await assert.rejects(raise('A1', { reportId }))
  assert.equal((await q('SELECT 1 FROM danger_alerts WHERE report_id = $1', [reportId])).length, 1)
})

test('list: only the caller scope, open first and longest wait first; opening is audited, polling once in a while', async () => {
  const late = await raise('A2', { receivedAt: new Date('2031-01-02T00:00:00Z') })
  const early = await raise('A2', { receivedAt: new Date('2031-01-01T00:00:00Z') })
  const other = await raise('B1')
  const taken = await raise('A2', { receivedAt: new Date('2030-01-01T00:00:00Z') })
  assert.equal((await ack(taken, 'nurseA')).status, 200)

  const res = await call('GET', '/alerts?pageSize=100', 'nurseA')
  assert.equal(res.status, 200)
  const list = alertListSchema.parse(res.body)
  const ids = list.data.map((a) => a.id)
  assert.ok(ids.indexOf(early) < ids.indexOf(late))
  assert.ok(ids.indexOf(late) < ids.indexOf(taken), 'acknowledged after every open one')
  assert.ok(!ids.includes(other))
  const [{ n }] = await q(
    'SELECT count(*)::int n FROM danger_alerts a JOIN patients p ON p.id = a.patient_id WHERE p.team_id = $1',
    [p.A1.teamId],
  )
  assert.equal(list.pagination.totalItems, n)
  assert.ok((await call('GET', '/alerts?pageSize=100', 'head')).body.data.some((a) => a.id === other))
  const open = await call('GET', '/alerts?status=open&pageSize=100', 'nurseA')
  assert.ok(open.body.data.every((a) => a.status === 'open'))
  expectError(await call('GET', '/alerts?patientId=x', 'nurseA'), 400, 'VALIDATION_FAILED')

  const views = async () =>
    (
      await q("SELECT count(*)::int n FROM audit_events WHERE action = 'alert.list' AND actor_id = $1", [
        who.doctorA.id,
      ])
    )[0].n
  for (let i = 0; i < 3; i++) await call('GET', '/alerts', 'doctorA', { 'x-activity': 'passive' })
  assert.equal(await views(), 1, 'the header cannot switch the trail off')
  await call('GET', '/alerts', 'doctorA')
  assert.equal(await views(), 2)
})

test('ack by role: team nurse and doctor, head, live break-glass → 200', async () => {
  for (const key of ['nurseA', 'doctorA', 'head', 'granted']) {
    const res = await ack(await raise('A1'), key)
    assert.equal(res.status, 200, key)
    const a = alertSchema.parse(res.body)
    assert.deepEqual([a.status, a.escalateAt, a.version], ['acknowledged', null, 2], key)
    assert.deepEqual([a.acknowledgement.by, a.acknowledgement.stillResponsible], [`NV ${key}`, true], key)
  }
})

test('ack refused: caregiver, admin → 403; other team, expired grant, unknown id → 404, audited as denied', async () => {
  const id = await raise('A1')
  for (const key of ['mom', 'admin']) expectError(await ack(id, key), 403, 'SCOPE_DENIED', key)
  for (const key of ['nurseB', 'expired']) {
    expectError(await ack(id, key), 404, 'NOT_FOUND', key)
    assert.ok(
      (await audits(id)).some((a) => a.outcome === 'denied' && a.actor_id === who[key].id),
      key,
    )
  }
  expectError(await ack(randomUUID(), 'nurseA'), 404, 'NOT_FOUND')
  expectError(await call('POST', `/alerts/${id}/ack`), 401, 'AUTH_REQUIRED')
  assert.equal((await row(id)).status, 'open')
})

test('the audit row of an acknowledgement says by what right it was given (OQ-105)', async () => {
  for (const [key, basis] of [
    ['nurseA', 'team'],
    ['head', 'head'],
    ['granted', 'breakGlass'],
  ]) {
    const id = await raise('A1')
    await ack(id, key)
    assert.equal((await audits(id)).at(-1).reason, `level:1:basis:${basis}`, key)
  }
})

test('acknowledged, then nobody responsible: lock, deactivation, expired grant are shown and counted (HZ-68)', async () => {
  const { loadMe } = require('../../dist/modules/access/index.js')
  const head = {
    ...(await principal('head')),
    status: 'active',
    links: [],
    ...(await loadMe(db, who.head.id, new Date())),
  }
  const unattended = async () => (await alerts.alertSummary(db, head, new Date())).unattended
  const cases = {
    'automatic lock': "UPDATE staff_users SET locked_until = now() + interval '10 minutes' WHERE id = $1",
    'hard lock': 'UPDATE staff_users SET lock_needs_admin = true WHERE id = $1',
    deactivated: "UPDATE staff_users SET status = 'deactivated' WHERE id = $1",
    'grant expired': "UPDATE access_grants SET expires_at = now() - interval '1 minute' WHERE staff_id = $1",
  }
  for (const [label, change] of Object.entries(cases)) {
    const key = `gone ${label}`
    await staff(key, 'doctor', label === 'grant expired' ? null : p.A1.teamId)
    if (label === 'grant expired')
      await q(
        "INSERT INTO access_grants (staff_id, patient_id, kind, reason, expires_at) VALUES ($1, $2, 'breakGlass', 'Cấp cứu ngoài giờ, cần xem hồ sơ', now() + interval '1 hour')",
        [who[key].id, p.A1.id],
      )
    const id = await raise('A1')
    assert.equal((await ack(id, key)).body.acknowledgement.stillResponsible, true, label)
    const before = await unattended()
    await q(change, [who[key].id])
    const detail = await alerts.alertDetail(db, head, new Date(), id)
    assert.equal(detail.alert.acknowledgement.stillResponsible, false, label)
    assert.equal(await unattended(), before + 1, label)
  }
})

test('two people acknowledge at once: one is recorded, both get 200 with that person', async () => {
  const id = await raise('A1')
  const both = await Promise.all([ack(id, 'nurseA'), ack(id, 'doctorA')])
  assert.deepEqual(
    both.map((r) => r.status),
    [200, 200],
  )
  assert.equal(both[0].body.acknowledgement.by, both[1].body.acknowledgement.by)
  assert.equal((await audits(id)).filter((a) => a.action === 'alert.ack' && a.outcome === 'ok').length, 1)
  assert.equal((await row(id)).version, 2)
})

test('the acknowledger who leaves the team or the hospital is no longer shown as responsible (HZ-68)', async () => {
  await staff('leaver', 'nurse', p.A1.teamId)
  const id = await raise('A1')
  await ack(id, 'leaver')
  const shown = async () =>
    (await call('GET', '/alerts?status=acknowledged&pageSize=100', 'head')).body.data.find((a) => a.id === id)
      .acknowledgement
  assert.equal((await shown()).stillResponsible, true)
  await q('DELETE FROM team_members WHERE staff_id = $1', [who.leaver.id])
  assert.deepEqual([(await shown()).by, (await shown()).stillResponsible], ['NV leaver', false])
})

test('resolve: needs an acknowledgement first (409), then closes; an ack after that is 409', async () => {
  const reportId = randomUUID()
  const id = await raise('A1', { reportId })
  const me = await principal('nurseA')
  const resolve = () => db.transaction((tx) => alerts.resolveAlert(tx, audit, { reportId, me, now: new Date() }))
  await assert.rejects(resolve(), (e) => e.getStatus() === 409 && e.getResponse().code === 'INVALID_TRANSITION')
  assert.equal((await row(id)).status, 'open')
  await ack(id, 'nurseA')
  await resolve()
  const r = await row(id)
  assert.deepEqual([r.status, r.resolved_by, r.version], ['resolved', who.nurseA.id, 3])
  expectError(await ack(id, 'doctorA'), 409, 'INVALID_TRANSITION')
  // A report that never had an alert is not an error.
  await db.transaction((tx) => alerts.resolveAlert(tx, audit, { reportId: randomUUID(), me, now: new Date() }))
})

test('the database itself refuses closing an alert nobody acknowledged and rewriting an escalation step', async () => {
  const id = await raise('A1')
  await assert.rejects(
    q("UPDATE danger_alerts SET status = 'resolved', resolved_by = $2, resolved_at = now() WHERE id = $1", [
      id,
      who.nurseA.id,
    ]),
  )
  await q(
    "INSERT INTO alert_escalations (alert_id, level, target, cause, recipient_count, at, seq) VALUES ($1, 2, 'onDuty', 'timeout', 1, now(), 0)",
    [id],
  )
  await assert.rejects(
    q('UPDATE alert_escalations SET recipient_count = 9 WHERE alert_id = $1', [id]),
    /permission denied/,
  )
})

test('summary and detail parts: counts in scope, flags the missing policy, hides other teams', async () => {
  const { loadMe } = require('../../dist/modules/access/index.js')
  const me = async (key) => ({
    ...(await principal(key)),
    status: 'active',
    links: [],
    ...(await loadMe(db, who[key].id, new Date())),
  })
  const s = await alerts.alertSummary(db, await me('nurseB'), new Date())
  const [{ n }] = await q("SELECT count(*)::int n FROM danger_alerts WHERE patient_id = $1 AND status = 'open'", [
    p.B1.id,
  ])
  assert.deepEqual(s, {
    policyConfigured: false,
    rotaCoversNow: false,
    open: n,
    overdue: 0,
    noDeadline: n,
    exhausted: 0,
    stalled: 0,
    acknowledged: 0,
    unattended: 0,
  })
  const id = await raise('B1')
  assert.equal((await alerts.alertDetail(db, await me('nurseB'), new Date(), id)).alert.id, id)
  assert.equal(await alerts.alertDetail(db, await me('nurseA'), new Date(), id), undefined)
})
