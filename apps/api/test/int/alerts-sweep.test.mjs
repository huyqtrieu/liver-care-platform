// M5-L5: escalation sweep (FR-1207, ADR-012; D-09, D-10, D-12, D-13; HZ-43, HZ-49, HZ-67). The clock is an argument, so no
// test waits for T. T is a test value. The last test runs the real worker with Valkey unreachable. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, beforeEach, inject, test } from 'vitest'
import { insertReport } from './report-fixture.mjs'

const require = createRequire(import.meta.url)
const { alertEscalatedEvent } = require('@liver-care/contracts/events')
const { createDb } = require('../../dist/platform/db.js')
const { createAudit } = require('../../dist/platform/audit.js')
const { alertSummary, raiseAlert, sweepAlerts } = require('../../dist/modules/alerts/index.js')
const { loadPolicy } = require('../../dist/modules/alerts/load-policy.js')

const T = 7 * 60_000
const START = Date.parse('2031-05-01T18:00:00Z')
const NAME = 'Bé Leo Thang Tổng Hợp'

let db
let owner
let audit
let team
let patient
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
const deactivate = (...people) =>
  q("UPDATE staff_users SET status = 'deactivated' WHERE id = ANY($1)", [people.map((x) => x.id)])
const policy = (extra = {}) =>
  loadPolicy(db, audit, {
    file: {
      chain: ['team', 'onDuty', 'head'],
      ackTimeoutMin: T / 60_000,
      rota: [{ from: '2020-01-01T00:00:00Z', to: '2040-01-01T00:00:00Z', staffIds: [s.onDuty.id] }],
      ...extra,
    },
    by: s.head.username,
    reason: 'Thử nghiệm tổng hợp',
    now: new Date(),
  })
const raise = async (receivedAt = START) => {
  const reportId = await insertReport(q, patient)
  return db.transaction((tx) =>
    raiseAlert(tx, audit, {
      reportId,
      patientId: patient,
      receivedAt: new Date(receivedAt),
      reporter: { id: s.nurse.id, kind: 'staff', name: 'NV', role: 'nurse' },
    }),
  )
}
const errors = []
const sweep = (at) => sweepAlerts(db, audit, new Date(at), (id) => errors.push(id))
const row = async (id) => (await q('SELECT * FROM danger_alerts WHERE id = $1', [id]))[0]
const steps = async (id) =>
  (
    await q('SELECT level, cause, recipient_count n FROM alert_escalations WHERE alert_id = $1 ORDER BY at, seq', [id])
  ).map((r) => `${r.level} ${r.cause} ${r.n}`)
const events = async (id) =>
  (
    await q(
      "SELECT envelope FROM outbox WHERE type = 'alert.escalated.v1' AND envelope->>'aggregateId' = $1 ORDER BY created_at",
      [id],
    )
  ).map((r) => alertEscalatedEvent.parse(r.envelope))
const acknowledge = (id) =>
  q("UPDATE danger_alerts SET status = 'acknowledged', ack_by = $2, ack_at = now(), escalate_at = null WHERE id = $1", [
    id,
    s.nurse.id,
  ])

beforeAll(() => {
  db = createDb(inject('databaseUrl'))
  owner = createDb(inject('migrationUrl'))
  audit = createAudit(db)
})
beforeEach(async () => {
  errors.length = 0
  // Only this file's alerts, heads and policies may take part in a sweep of the shared database.
  await owner.$client.query('TRUNCATE escalation_policies, alert_escalations, access_grants, danger_alerts')
  await q("UPDATE staff_users SET status = 'deactivated' WHERE role = 'head'")
  team = await one("INSERT INTO care_teams (name) VALUES ('Nhóm (M5-L5)') RETURNING id")
  patient = await one(
    "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, $2, '2023-03-15', 'nu', 'Teo đường mật', $3) RETURNING id",
    [`P-${randomUUID().slice(0, 8)}`, NAME, team],
  )
  s = { nurse: await staff('nurse', team), onDuty: await staff('doctor', team), head: await staff('head') }
})
afterAll(async () => {
  await owner.$client.query('TRUNCATE escalation_policies, alert_escalations, access_grants, danger_alerts')
  await owner.$client.end()
  await db.$client.end()
})

test('1 ms before the deadline nothing moves; at the deadline it goes up one level, with step, audit and event', async () => {
  await policy()
  const id = await raise()
  await sweep(START + T - 1)
  assert.equal((await row(id)).level, 1)
  assert.deepEqual(await sweep(START + T), { escalated: 1, failed: 0 })
  const r = await row(id)
  assert.deepEqual([r.status, r.level, r.version, r.exhausted_at], ['open', 2, 2, null])
  assert.equal(r.escalate_at.getTime(), START + 2 * T)
  assert.deepEqual(await steps(id), ['2 timeout 1'])
  const [step] = await q('SELECT id FROM alert_escalations WHERE alert_id = $1', [id])
  const [event, ...more] = await events(id)
  assert.equal(more.length, 0)
  assert.deepEqual(event.payload, { alertId: id, level: 2, escalationId: step.id })
  assert.equal(event.aggregateVersion, 2)
  const trail = await q("SELECT * FROM audit_events WHERE target_id = $1 AND action = 'alert.escalate'", [id])
  assert.deepEqual([trail.length, trail[0].actor_kind, trail[0].reason], [1, 'system', 'level:2:timeout'])
  assert.ok(!JSON.stringify([event, trail]).includes(NAME))
})

test('two sweeps at the same moment move each alert once', async () => {
  await policy()
  const ids = await Promise.all([raise(), raise(), raise(), raise()])
  const both = await Promise.all([sweep(START + T), sweep(START + T)])
  assert.equal(both[0].escalated + both[1].escalated, ids.length)
  for (const id of ids) {
    assert.equal((await row(id)).level, 2)
    assert.equal((await events(id)).length, 1)
  }
})

test('an acknowledged alert never moves, also when the acknowledgement lands while the sweep is on its way', async () => {
  await policy()
  const before = await raise()
  await acknowledge(before)
  const during = await raise()
  const client = await db.$client.connect()
  try {
    // The nurse's transaction holds the row, so the sweep has to leave it alone.
    await client.query('BEGIN')
    await client.query(
      "UPDATE danger_alerts SET status = 'acknowledged', ack_by = $2, ack_at = now(), escalate_at = null WHERE id = $1",
      [during, s.nurse.id],
    )
    assert.deepEqual(await sweep(START + T), { escalated: 0, failed: 0 })
    await client.query('COMMIT')
  } finally {
    client.release()
  }
  await sweep(START + 9 * T)
  for (const id of [before, during]) {
    assert.equal((await row(id)).level, 1)
    assert.deepEqual(await steps(id), [])
  }
})

test('a worker that was down for three T moves one level and gives the next people a full T', async () => {
  await policy()
  const id = await raise()
  await sweep(START + 3 * T)
  const r = await row(id)
  assert.deepEqual([r.level, r.escalate_at.getTime()], [2, START + 4 * T])
})

test('the whole chain, then the last level every T; the first time it ran out is kept', async () => {
  await policy()
  const id = await raise()
  for (const n of [1, 2]) await sweep(START + n * T)
  assert.equal((await row(id)).exhausted_at, null)
  for (const n of [3, 4]) await sweep(START + n * T)
  const r = await row(id)
  assert.deepEqual([r.level, r.exhausted_at.getTime()], [3, START + 3 * T])
  assert.deepEqual(await steps(id), ['2 timeout 1', '3 timeout 1', '3 repeat 1', '3 repeat 1'])
  assert.equal((await events(id)).length, 4)
})

test('empty levels are recorded and passed at once, from an empty team onwards (HZ-67)', async () => {
  await policy({ rota: [] })
  await deactivate(s.nurse, s.onDuty)
  const id = await raise()
  await sweep(START)
  assert.equal((await row(id)).level, 3)
  assert.deepEqual(await steps(id), ['1 noRecipient 0', '2 noRecipient 0', '3 passedOn 1'])
})

test('the head cannot be reached: repeats go to the highest level that still has someone', async () => {
  await policy()
  await deactivate(s.head)
  const id = await raise()
  await sweep(START + T)
  await sweep(START + 2 * T)
  const r = await row(id)
  assert.deepEqual([r.level, r.exhausted_at.getTime()], [3, START + 2 * T])
  assert.deepEqual((await events(id)).at(-1).payload.level, 2)
  assert.deepEqual(await steps(id), ['2 timeout 1', '3 noRecipient 0', '2 repeat 1'])
})

test('nobody at all: on record once, tried again at every pass, and told as soon as a lock ends (HZ-53)', async () => {
  await policy({ rota: [] })
  await deactivate(s.nurse, s.onDuty, s.head)
  const id = await raise()
  await sweep(START)
  const r = await row(id)
  assert.deepEqual([r.status, r.level, r.exhausted_at.getTime()], ['open', 3, START])
  const recorded = ['1 noRecipient 0', '2 noRecipient 0', '3 noRecipient 0', '3 repeat 0']
  assert.deepEqual(await steps(id), recorded)
  await sweep(START + 60_000)
  assert.deepEqual(await steps(id), recorded, 'no new rows while nothing changed')
  await q("UPDATE staff_users SET status = 'active' WHERE id = $1", [s.nurse.id])
  await sweep(START + 120_000)
  assert.deepEqual((await steps(id)).slice(recorded.length), ['3 noRecipient 0', '1 repeat 1'])
  assert.equal((await row(id)).escalate_at.getTime(), START + 120_000 + T)
})

test('no policy: nothing escalates; loading one later starts T for the alerts already open (D-09)', async () => {
  const id = await raise()
  assert.deepEqual(await sweep(START + 99 * T), { escalated: 0, failed: 0 })
  assert.equal((await row(id)).escalate_at, null)
  await policy()
  const now = START + 100 * T
  await sweep(now)
  assert.deepEqual([(await row(id)).level, (await row(id)).escalate_at.getTime()], [1, now + T])
  await sweep(now + T)
  assert.equal((await row(id)).level, 2)
})

test('raised before any policy for an empty team: moves on at the first pass, not after T (D-12)', async () => {
  await deactivate(s.nurse, s.onDuty)
  const id = await raise()
  await policy({ rota: [] })
  await sweep(START + 5 * T)
  assert.equal((await row(id)).level, 3)
})

test('a mistyped long T is corrected: open alerts stop waiting for the old deadline', async () => {
  await policy({ ackTimeoutMin: 1440 })
  const id = await raise()
  await policy()
  await sweep(START + 60_000)
  const r = await row(id)
  assert.deepEqual([r.level, r.escalate_at.getTime()], [1, START + 60_000 + T])
})

test('summary: overdue survives a longer T, a clock that stopped shows as stalled (HZ-43, HZ-52)', async () => {
  const head = {
    id: s.head.id,
    kind: 'staff',
    name: 'NV',
    role: 'head',
    status: 'active',
    teamIds: [],
    grants: [],
    links: [],
  }
  const summary = async (at) => {
    const { overdue, stalled, rotaCoversNow } = await alertSummary(db, head, new Date(at))
    return { overdue, stalled, rotaCoversNow }
  }
  await policy()
  await raise()
  assert.deepEqual(await summary(START + T - 1), { overdue: 0, stalled: 0, rotaCoversNow: true })
  assert.deepEqual(await summary(START + T), { overdue: 1, stalled: 0, rotaCoversNow: true })
  assert.deepEqual(await summary(START + T + 5 * 60_000), { overdue: 1, stalled: 1, rotaCoversNow: true })
  await sweep(START + T)
  await policy({ ackTimeoutMin: 600 })
  assert.deepEqual(await summary(START + T + 1), { overdue: 1, stalled: 0, rotaCoversNow: true })
})

test('the lock of a sweep on a dead machine ends by itself, on this transaction only (M5-R3, HZ-52)', async () => {
  await policy()
  const id = await raise()
  const timeout = async (tx) => (await tx.execute('SHOW idle_in_transaction_session_timeout')).rows[0]
  let inside
  const spy = {
    ...audit,
    record: async (tx, entry) => {
      inside = await timeout(tx)
      return audit.record(tx, entry)
    },
  }
  await sweepAlerts(db, spy, new Date(START + T))
  assert.equal((await row(id)).level, 2)
  assert.deepEqual(inside, { idle_in_transaction_session_timeout: '1min' })
  assert.deepEqual(await timeout(db), { idle_in_transaction_session_timeout: '0' })
})

test('PostgreSQL ends a connection in use: that work fails, the process and the pool go on (M5-R3)', async () => {
  const work = db.transaction(async (tx) => {
    const { rows } = await tx.execute('SELECT pg_backend_pid() AS pid')
    await owner.$client.query('SELECT pg_terminate_backend($1)', [rows[0].pid])
    await sleep(200)
    await tx.execute('SELECT 1')
  })
  await assert.rejects(work)
  assert.equal((await q('SELECT 1 AS n'))[0].n, 1)
})

test('one alert that cannot be moved does not hold up the next', async () => {
  await policy()
  const broken = await raise(START - 1)
  const fine = await raise()
  // The audit row of `broken` fails, so its whole step rolls back.
  const picky = {
    record: (tx, entry) =>
      entry.targetId === broken ? Promise.reject(new Error('disk full')) : audit.record(tx, entry),
  }
  const failed = []
  const result = await sweepAlerts(db, picky, new Date(START + T), (id) => failed.push(id))
  assert.deepEqual([result, failed], [{ escalated: 1, failed: 1 }, [broken]])
  assert.equal((await row(fine)).level, 2)
  assert.deepEqual([(await row(broken)).level, await steps(broken), await events(broken)], [1, [], []])
  await sweep(START + T)
  assert.equal((await row(broken)).level, 2, 'the next pass picks it up')
})

/** The real worker process with Valkey unreachable. */
const startWorker = (env = {}) =>
  spawn(process.execPath, [fileURLToPath(new URL('../../dist/worker.js', import.meta.url))], {
    cwd: tmpdir(),
    stdio: 'ignore',
    env: {
      ...process.env,
      DATABASE_URL: inject('databaseUrl'),
      REDIS_URL: 'redis://:none@127.0.0.1:1',
      ALERT_SWEEP_INTERVAL_SEC: '1',
      ...env,
    },
  })

test('a pass that never ends stops the worker with an error, so it gets restarted (HZ-52)', async () => {
  const client = await owner.$client.connect()
  await client.query('BEGIN')
  await client.query('LOCK TABLE escalation_policies IN ACCESS EXCLUSIVE MODE')
  const worker = startWorker({ ALERT_SWEEP_DEADLINE_SEC: '1' })
  try {
    for (let i = 0; i < 100 && worker.exitCode === null; i++) await sleep(200)
    assert.equal(worker.exitCode, 1)
  } finally {
    worker.kill('SIGKILL')
    await client.query('ROLLBACK')
    client.release()
  }
}, 30_000)

test('the worker without Valkey escalates at once, and goes on while its relay hangs (HZ-43)', async () => {
  await policy()
  // An event with a consumer: enqueueing it never returns, so the relay pass stays open for good.
  const eventId = randomUUID()
  const envelope = {
    id: eventId,
    type: 'document.uploaded.v1',
    version: 1,
    occurredAt: new Date().toISOString(),
    aggregateId: randomUUID(),
    aggregateVersion: 1,
    actor: { kind: 'system' },
    correlationId: 'sweep-test',
    payload: {},
  }
  await q('INSERT INTO outbox (id, type, envelope) VALUES ($1, $2, $3)', [eventId, envelope.type, envelope])
  const id = await raise(Date.now() - 2 * T)
  await q('DELETE FROM worker_heartbeats')
  const worker = startWorker()
  try {
    const moved = async (alertId) => {
      for (let i = 0; i < 60 && (await row(alertId)).level === 1; i++) await sleep(200)
      return (await row(alertId)).level === 2
    }
    assert.ok(await moved(id))
    await sleep(2500)
    assert.equal((await q('SELECT published_at FROM outbox WHERE id = $1', [eventId]))[0].published_at, null)
    assert.ok(await moved(await raise(Date.now() - 2 * T)), 'raised after the relay got stuck')
    assert.equal(worker.exitCode, null, 'and it is still running')
    // M5-L11: the sweep reports itself; the queue loop cannot reach Valkey, and its missing beat is the alarm.
    const beats = await q('SELECT name FROM worker_heartbeats ORDER BY name')
    assert.deepEqual(
      beats.map((b) => b.name.split('@')[0]),
      ['alerts.sweep', 'notifications'],
    )
  } finally {
    worker.kill('SIGKILL')
    // Leave nothing for the relay tests of other files.
    await sleep(300)
    await q('UPDATE outbox SET published_at = now() WHERE id = $1', [eventId])
  }
}, 30_000)
