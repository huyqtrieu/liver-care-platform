// M5-L15: who is told about a danger alert (FR-1205, FR-1207, D-24, D-25; HZ-48, HZ-49, HZ-50, HZ-53). Merge waits for
// gate G1. The consumers run through the worker's own processor; T and the rota are test values. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, beforeEach, inject, test } from 'vitest'
import { insertReport } from './report-fixture.mjs'

const require = createRequire(import.meta.url)
const { createDb } = require('../../dist/platform/db.js')
const { createAudit } = require('../../dist/platform/audit.js')
const { processorFor } = require('../../dist/platform/subscribe.js')
const { raiseAlert, sweepAlerts } = require('../../dist/modules/alerts/index.js')
const { loadPolicy } = require('../../dist/modules/alerts/load-policy.js')
const { notifyAlerts, notifyMissed } = require('../../dist/modules/notifications/index.js')

const MIN = 60_000
const NAME = 'Bé Thông Báo Tổng Hợp'
let db
let owner
let audit
let deps
let patient
let team
let s

const q = async (text, params) => (await db.$client.query(text, params)).rows
const one = async (text, params) => (await q(text, params))[0].id
const staff = async (role, teamId) => {
  const username = `u_${randomUUID()}`
  const id = await one(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Tổng Hợp', 'active') RETURNING id",
    [username, role],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, id])
  return { id, username }
}
const policy = () =>
  loadPolicy(db, audit, {
    file: { chain: ['team', 'head'], ackTimeoutMin: 7, rota: [] },
    by: s.head.username,
    reason: 'Thử thông báo tổng hợp',
    now: new Date(),
  })
const raise = async (receivedAt = new Date()) => {
  const reportId = await insertReport(q, patient)
  return db.transaction((tx) =>
    raiseAlert(tx, audit, {
      reportId,
      patientId: patient,
      receivedAt,
      reporter: { id: s.nurse.id, kind: 'staff', name: 'NV', role: 'nurse' },
    }),
  )
}
const events = async (alertId, type) =>
  (
    await q("SELECT envelope FROM outbox WHERE type = $2 AND envelope->>'aggregateId' = $1 ORDER BY created_at", [
      alertId,
      type,
    ])
  ).map((r) => r.envelope)
/** What the worker does with one job of the queue. */
const deliver = (event) => {
  const consumer = notifyAlerts(deps).find((c) => c.type === event.type)
  return processorFor(db, audit, consumer)({ data: event })
}
const told = async (alertId) =>
  (
    await q(
      "SELECT source, level, staff_id FROM notifications WHERE target_id = $1 AND source NOT LIKE 'sms:%' ORDER BY created_at, level",
      [alertId],
    )
  ).map((n) => ({ level: n.level, who: n.staff_id, source: n.source.split(':')[0] }))
const who = (rows) => rows.map((r) => r.who).sort()
const ack = (id) =>
  q("UPDATE danger_alerts SET status = 'acknowledged', ack_by = $2, ack_at = now(), escalate_at = null WHERE id = $1", [
    id,
    s.nurse.id,
  ])

beforeAll(() => {
  db = createDb(inject('databaseUrl'))
  owner = createDb(inject('migrationUrl'))
  audit = createAudit(db)
  deps = { db, env: { ONCALL_GRANT_ENABLED: false } }
})
const clean = () => owner.$client.query('TRUNCATE escalation_policies, alert_escalations, access_grants, danger_alerts')
beforeEach(async () => {
  await clean()
  await q("UPDATE staff_users SET status = 'deactivated' WHERE role = 'head'")
  team = await one("INSERT INTO care_teams (name) VALUES ('Nhóm (M5-L15)') RETURNING id")
  patient = await one(
    "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, $2, '2023-03-15', 'nu', 'Teo đường mật', $3) RETURNING id",
    [`P-${randomUUID().slice(0, 8)}`, NAME, team],
  )
  s = { nurse: await staff('nurse', team), doctor: await staff('doctor', team), head: await staff('head') }
})
afterAll(async () => {
  await clean()
  await owner.$client.end()
  await db.$client.end()
})

test('raised: one notification and one push delivery for each of the team; delivered again, or replayed, adds none', async () => {
  await policy()
  const id = await raise()
  const [event] = await events(id, 'alert.raised.v1')
  await deliver(event)
  await deliver(event)
  // The queue and its markers are gone, then the outbox is played again (runbook #5).
  await q('DELETE FROM processed_events WHERE event_id = $1', [event.id])
  await deliver(event)
  assert.deepEqual(who(await told(id)), [s.nurse.id, s.doctor.id].sort())
  const deliveries = await q(
    'SELECT d.channel, d.status FROM notification_deliveries d JOIN notifications n ON n.id = d.notification_id WHERE n.target_id = $1',
    [id],
  )
  assert.deepEqual(deliveries, [
    { channel: 'push', status: 'pending' },
    { channel: 'push', status: 'pending' },
  ])
})

test('escalated: the next level is told; each repeat at the end of the chain tells them again (D-13)', async () => {
  await policy()
  const start = Date.now()
  const id = await raise(new Date(start - 8 * MIN))
  for (const min of [0, 8, 16]) await sweepAlerts(db, audit, new Date(start + min * MIN))
  const steps = await events(id, 'alert.escalated.v1')
  assert.equal(steps.length, 3)
  for (const e of steps) await deliver(e)
  assert.deepEqual(
    (await told(id)).map((n) => [n.level, n.who]),
    Array(3).fill([2, s.head.id]),
  )
})

test('acknowledged before the consumer ran → nobody is told, and that is audited', async () => {
  const id = await raise()
  await ack(id)
  const [event] = await events(id, 'alert.raised.v1')
  await deliver(event)
  assert.deepEqual(await told(id), [])
  const [skip] = await q("SELECT outcome FROM audit_events WHERE action = 'event.skipPrecheck' AND target_id = $1", [
    event.id,
  ])
  assert.equal(skip.outcome, 'denied')
})

test('Valkey was down while it moved up: the first notification still reaches level 1 (C-09)', async () => {
  await policy()
  const start = Date.now()
  const id = await raise(new Date(start - 8 * MIN))
  await sweepAlerts(db, audit, new Date(start))
  const [first] = await events(id, 'alert.raised.v1')
  const [second] = await events(id, 'alert.escalated.v1')
  assert.ok(second.aggregateVersion > first.aggregateVersion)
  await deliver(first)
  await deliver(second)
  assert.deepEqual(who((await told(id)).filter((n) => n.level === 1)), [s.nurse.id, s.doctor.id].sort())
  assert.deepEqual(who((await told(id)).filter((n) => n.level === 2)), [s.head.id])
})

test('without any event: a pass tells about open alerts nobody was told of, once; taken ones are left alone', async () => {
  await policy()
  const start = Date.now()
  const id = await raise(new Date(start - 8 * MIN))
  const taken = await raise()
  await ack(taken)
  await sweepAlerts(db, audit, new Date(start))
  // Two at level 1, the head by push, then SMS to all three.
  assert.equal(await notifyMissed(deps, new Date(start)), 6)
  assert.equal(await notifyMissed(deps, new Date(start)), 0)
  assert.deepEqual(who(await told(id)), [s.nurse.id, s.doctor.id, s.head.id].sort())
  assert.deepEqual(await told(taken), [])
  // The queue comes back and delivers what was waiting: nothing twice.
  for (const type of ['alert.raised.v1', 'alert.escalated.v1']) for (const e of await events(id, type)) await deliver(e)
  assert.equal((await told(id)).length, 3)
})

test('no policy loaded: the care team is told all the same (D-09)', async () => {
  const id = await raise()
  const [event] = await events(id, 'alert.raised.v1')
  await deliver(event)
  assert.deepEqual(who(await told(id)), [s.nurse.id, s.doctor.id].sort())
})

test('locked and deactivated staff are not told; looked up when it is handled (HZ-53, HZ-58)', async () => {
  await policy()
  const id = await raise()
  await q("UPDATE staff_users SET locked_until = now() + interval '15 minutes' WHERE id = $1", [s.doctor.id])
  const newcomer = await staff('nurse', team)
  await deliver((await events(id, 'alert.raised.v1'))[0])
  assert.deepEqual(who(await told(id)), [s.nurse.id, newcomer.id].sort())
})

test('a payload off its schema is refused for good and nothing is written (HZ-50)', async () => {
  const id = await raise()
  const [event] = await events(id, 'alert.raised.v1')
  await assert.rejects(deliver({ ...event, payload: { alertId: id, level: 'một' } }), { name: 'UnrecoverableError' })
  assert.deepEqual(await told(id), [])
})
