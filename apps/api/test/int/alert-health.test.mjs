// M5-L11: the two ops checks (D-30, D-33; HZ-22, HZ-52, HZ-69, HZ-70). Everything happens in one transaction that is
// rolled back, because both checks look at the whole database. Limits are test values. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { afterAll, afterEach, beforeAll, beforeEach, inject, test } from 'vitest'
import { insertReport } from './report-fixture.mjs'

const require = createRequire(import.meta.url)
const { drizzle } = require('drizzle-orm/node-postgres')
const { createDb } = require('../../dist/platform/db.js')
const { alertHealth } = require('../../dist/ops/alert-health.js')
const { AlertMonitor, alertPathProblems } = require('../../dist/ops/alert-monitor.js')
const { missingForReporting } = require('../../dist/ops/alert-predeploy.js')

const LIMITS = { heartbeatSec: 60, lateSec: 120, outboxSec: 300, workers: 1 }
const ENV = {
  NODE_ENV: 'test',
  SYMPTOM_REPORTING_ENABLED: true,
  ALERT_HEALTH_HEARTBEAT_SEC: 60,
  ALERT_HEALTH_LATE_SEC: 120,
  ALERT_HEALTH_OUTBOX_SEC: 300,
  ALERT_HEALTH_WORKERS: 1,
}
const NAME = 'Bé Giám Sát Tổng Hợp'
let owner
let client
let db
let now
let nurse
let patient

const q = async (text, params) => (await client.query(text, params)).rows
const ago = (sec) => new Date(now.getTime() - sec * 1000)
const beat = (name, sec, failedJobs = null) =>
  q(
    'INSERT INTO worker_heartbeats VALUES ($1, $2, $3) ON CONFLICT (name) DO UPDATE SET at = excluded.at, failed_jobs = excluded.failed_jobs',
    [name, ago(sec), failedJobs],
  )
const alert = async (escalateAt, exhaustedAt = null) => {
  const reportId = await insertReport(q, patient)
  await q(
    'INSERT INTO danger_alerts (report_id, patient_id, received_at, escalate_at, exhausted_at) VALUES ($1, $2, $3, $4, $5)',
    [reportId, patient, ago(600), escalateAt, exhaustedAt],
  )
  return reportId
}
const notice = async () => {
  const [n] = await q(
    "INSERT INTO notifications (kind, source, staff_id, patient_id, target_id, level) VALUES ('dangerAlert', $1, $2, $3, $3, 1) RETURNING id",
    [`raised:${randomUUID()}`, nurse, patient],
  )
  return n.id
}
/** News that is no alert: monitoring from outside stays quiet about it. */
const otherNotice = async () => {
  const [n] = await q(
    "INSERT INTO notifications (kind, source, staff_id, patient_id, target_id) VALUES ('resultsReady', $1, $2, $3, $3) RETURNING id",
    [`event:${randomUUID()}`, nurse, patient],
  )
  return n.id
}
const problems = async (limits = {}) => (await alertHealth(db, now, { ...LIMITS, ...limits })).problems
const path = (env = {}) => alertPathProblems(db, { ...ENV, ...env }, now)

beforeAll(() => {
  owner = createDb(inject('migrationUrl'))
})
afterAll(() => owner.$client.end())

beforeEach(async () => {
  client = await owner.$client.connect()
  db = drizzle({ client, casing: 'snake_case' })
  await q('BEGIN')
  now = (await q('SELECT now() AS now'))[0].now
  const staff =
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, 'nurse', 'NV Tổng Hợp', 'active') RETURNING id"
  nurse = (await q(staff, [`u_${randomUUID()}`]))[0].id
  const [team] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm Tổng Hợp') RETURNING id")
  const [row] = await q(
    `INSERT INTO patients (code, name, dob, sex, diagnosis, team_id)
     VALUES ($1, $2, '2022-01-01', 'nam', 'Tổng hợp', $3) RETURNING id`,
    [`T-${randomUUID().slice(0, 8)}`, NAME, team.id],
  )
  patient = row.id
  // What other files left behind.
  await q("UPDATE danger_alerts SET status = 'acknowledged', ack_by = $1, ack_at = now() WHERE status = 'open'", [
    nurse,
  ])
  await q(
    "UPDATE symptom_reports SET status = 'reviewed', reviewed_by = $1, reviewed_at = now() WHERE status = 'new'",
    [nurse],
  )
  await q('UPDATE outbox SET published_at = now(), quarantined_at = null')
  await q('DELETE FROM worker_heartbeats')
  await beat('alerts.sweep', 5)
  await beat('queues', 5, 0)
  await beat('notifications', 5)
  await q('UPDATE notification_deliveries SET finished_at = now(), status = $1', ['delivered'])
})
afterEach(async () => {
  await q('ROLLBACK')
  client.release()
})

test('all quiet → ok; an alert still inside its time is no problem', async () => {
  assert.deepEqual(await problems(), [])
  await alert(new Date(now.getTime() + 60_000))
  assert.equal((await alertHealth(db, now, LIMITS)).ok, true)
})

test('worker stopped with an alert open → named after the limits; worker back and the alert moved on → ok', async () => {
  const reportId = await alert(ago(121))
  await beat('alerts.sweep', 61)
  assert.deepEqual(await problems(), ['silent:alerts.sweep', 'alerts:late'])
  await beat('alerts.sweep', 0)
  await q('UPDATE danger_alerts SET level = 2, escalate_at = $2 WHERE report_id = $1', [
    reportId,
    new Date(now.getTime() + 60_000),
  ])
  assert.deepEqual(await problems(), [])
})

test('each other condition of D-30 on its own', async () => {
  const alone = async (setUp, expected) => {
    await q('SAVEPOINT one')
    await setUp()
    assert.deepEqual(await problems(), expected)
    await q('ROLLBACK TO SAVEPOINT one')
  }
  const event = (column) =>
    q(`INSERT INTO outbox (id, type, envelope, created_at, ${column}) VALUES ($1, 'x.v1', '{}', $2, $3)`, [
      randomUUID(),
      ago(301),
      column === 'quarantined_at' ? now : null,
    ])
  await alone(
    () => q('DELETE FROM worker_heartbeats'),
    ['silent:alerts.sweep', 'silent:queues', 'silent:notifications'],
  )
  await alone(() => beat('queues', 61, 0), ['silent:queues'])
  await alone(() => alert(null), ['alerts:noDeadline'])
  await alone(() => alert(new Date(now.getTime() + 60_000), now), ['alerts:exhausted'])
  await alone(async () => {
    const id = await insertReport(q, patient)
    await q('UPDATE symptom_reports SET severity = null, ruleset_version = null WHERE id = $1', [id])
  }, ['reports:unclassified'])
  await alone(() => event('published_at'), ['outbox:late'])
  await alone(() => event('quarantined_at'), ['outbox:quarantined'])
  await alone(() => beat('queues', 5, 2), ['queues:failedJobs'])
  await alone(async () => {
    await q("INSERT INTO notification_deliveries (notification_id, channel, due_at) VALUES ($1, 'push', $2)", [
      await notice(),
      ago(301),
    ])
  }, ['notifications:late'])
})

test('two workers: one dead is seen, a restarted or replaced one is not counted twice (M5-R3, HZ-52)', async () => {
  const both = async (host, sec) => {
    await beat(`alerts.sweep@${host}`, sec)
    await beat(`queues@${host}`, sec, 0)
    await beat(`notifications@${host}`, sec)
  }
  // The rows of beforeEach are those of a worker replaced long ago.
  await beat('alerts.sweep', 3600)
  await beat('queues', 3600, 4)
  await beat('notifications', 3600)
  await both('a', 5)
  await both('b', 5)
  assert.deepEqual(await problems({ workers: 2 }), [])
  await both('b', 61)
  assert.deepEqual(await problems({ workers: 2 }), ['workers:few'])
  assert.deepEqual(await problems(), [], 'what is left of a replaced worker is no alarm')
  await both('b', 0)
  assert.deepEqual(await problems({ workers: 2 }), [])
  await both('a', 61)
  await both('b', 61)
  assert.deepEqual(await problems({ workers: 2 }), ['silent:alerts.sweep', 'silent:queues', 'silent:notifications'])
})

test('during an update a worker from before M5-R3 counts too', async () => {
  await beat('alerts.sweep@new', 5)
  assert.deepEqual(await problems({ workers: 2 }), [])
})

test('monitoring hears of a broken alert path, never of alerts nobody answered (M5-R4; NFR-061, FR-1207)', async () => {
  await q(
    `INSERT INTO escalation_policies (version, chain, ack_timeout_min, rota, loaded_by, reason)
     SELECT coalesce(max(version), 0) + 1, '["team"]', 7, '[]', $1, 'Thử tổng hợp' FROM escalation_policies`,
    [nurse],
  )
  assert.deepEqual(await path(), [])
  // Clinical, or red for days: none of it may hide a worker that dies later.
  await alert(ago(500), now)
  await beat('queues', 5, 2)
  const id = await insertReport(q, patient)
  await q('UPDATE symptom_reports SET severity = null, ruleset_version = null WHERE id = $1', [id])
  assert.deepEqual(await path(), [])
  await beat('alerts.sweep', 61)
  assert.deepEqual(await path(), ['silent:alerts.sweep'])
  await beat('alerts.sweep', 5)
  assert.deepEqual(await path({ ALERT_HEALTH_WORKERS: 2 }), ['workers:few'])
  await alert(ago(121))
  assert.deepEqual(await path(), ['alerts:stuck'])
})

test('a provider that refuses danger alerts is heard of; a person without a phone is not (M5-R6, HZ-50)', async () => {
  const ended = async (channel, status, error, sec = 60) =>
    q(
      'INSERT INTO notification_deliveries (notification_id, channel, status, error, due_at, finished_at) VALUES ($1, $2, $3, $4, $5, $5)',
      [await notice(), channel, status, error, ago(sec)],
    )
  await ended('sms', 'unreachable', 'noPhone')
  await ended('push', 'unreachable', 'noDevice')
  await ended('push', 'failed', 'DeviceNotRegistered')
  await ended('sms', 'failed', 'limit')
  await ended('sms', 'failed', 'providerError', 31 * 60)
  assert.deepEqual(await problems(), [])
  for (const [channel, error] of [
    ['sms', 'providerError'],
    ['push', 'notConfigured'],
    ['push', 'noAnswer'],
  ]) {
    await q('SAVEPOINT one')
    await ended(channel, 'failed', error)
    assert.deepEqual(await problems(), ['notifications:failed'], error)
    assert.ok((await path()).includes('notifications:failed'), error)
    await q('ROLLBACK TO SAVEPOINT one')
  }
})

test('an outage is heard of during the tries, and still after staff took the alert (M5-R6, HZ-50)', async () => {
  const tried = async (status, attempts, sec, id) =>
    q(
      "INSERT INTO notification_deliveries (notification_id, channel, status, attempts, due_at, finished_at) VALUES ($1, 'sms', $2, $3, $4, $5)",
      [id ?? (await notice()), status, attempts, ago(sec), status === 'pending' ? null : ago(sec)],
    )
  await tried('pending', 3, -60)
  await tried('dropped', 3, 60)
  await tried('dropped', 4, 31 * 60)
  await tried('accepted', 5, 60)
  await tried('pending', 4, -60, await otherNotice())
  assert.deepEqual(await problems(), [])
  for (const [status, sec] of [
    ['pending', -60],
    ['dropped', 60],
  ]) {
    await q('SAVEPOINT one')
    await tried(status, 4, sec)
    assert.deepEqual(await problems(), ['notifications:failed'], status)
    await q('ROLLBACK TO SAVEPOINT one')
  }
})

test('from outside only danger alerts count, late or refused; other news does not (M5-R6)', async () => {
  const quiet = await path()
  const news = async (id, status, error) =>
    q(
      "INSERT INTO notification_deliveries (notification_id, channel, status, error, due_at, finished_at) VALUES ($1, 'push', $2, $3, $4, $5)",
      [id, status, error, ago(301), error && ago(60)],
    )
  await news(await otherNotice(), 'pending', null)
  await news(await otherNotice(), 'failed', 'noAnswer')
  assert.deepEqual(await path(), quiet)
  assert.deepEqual(await problems(), ['notifications:late'])
  await news(await notice(), 'pending', null)
  assert.deepEqual(
    (await path()).filter((p) => !quiet.includes(p)),
    ['notifications:late'],
  )
})

test('monitoring hears of a missing policy or rule set before the first danger report, once families can report', async () => {
  await q('DELETE FROM escalation_policies')
  assert.deepEqual(await path(), ['policy:missing'])
  assert.deepEqual(await path({ NODE_ENV: 'production' }), ['policy:missing', 'ruleset:missing'])
  assert.deepEqual(await path({ NODE_ENV: 'production', SYMPTOM_REPORTING_ENABLED: undefined }), [])
  assert.deepEqual(await path({ ALERT_HEALTH_WORKERS: undefined }), ['limits:missing'])
})

test('a hung database: an answer within 5 s, one check for all who ask, and it works again afterwards (M5-R4)', async () => {
  const monitor = new AlertMonitor({ ...ENV, DATABASE_URL: inject('databaseUrl') })
  const locker = await owner.$client.connect()
  // The transaction of beforeEach wrote heartbeats, so it would keep the lock below waiting.
  await q('ROLLBACK')
  try {
    await locker.query('BEGIN')
    await locker.query('LOCK TABLE worker_heartbeats IN ACCESS EXCLUSIVE MODE')
    const start = Date.now()
    const answers = Array.from({ length: 30 }, () => monitor.ok())
    assert.equal(new Set(answers).size, 1)
    assert.equal(await answers[0], false)
    assert.ok(Date.now() - start < 5000)
    await locker.query('ROLLBACK')
    assert.equal(await monitor.ok(), false, 'the answer is kept for 10 s')
    assert.equal((await monitor.db.$client.query('SELECT 1 AS n')).rows[0].n, 1)
  } finally {
    locker.release(true)
    await monitor.onApplicationShutdown()
  }
}, 15_000)

test('the answer names no patient, no report and no symptom', async () => {
  const reportId = await alert(ago(500))
  const text = JSON.stringify(await alertHealth(db, now, LIMITS))
  for (const secret of [reportId, patient, NAME, 'Khó thở', 'khoTho']) assert.ok(!text.includes(secret), secret)
})

test('before the deployment: policy, signed rule set, real phone, staff apps', async () => {
  const ready = { reportingOpen: true, staffAppsDeployed: true, phone: '028 3829 5723', familyWaitApproved: true }
  await q('DELETE FROM escalation_policies')
  const nothing = { ...ready, staffAppsDeployed: false, phone: '028 0000 0000', familyWaitApproved: false }
  assert.deepEqual(await missingForReporting(db, nothing), ['policy', 'ruleset', 'phone', 'familyWait', 'staffApps'])
  await q(
    `INSERT INTO escalation_policies (version, chain, ack_timeout_min, rota, loaded_by, reason)
     VALUES (1, '["team"]', 7, '[]', $1, 'Thử tổng hợp')`,
    [nurse],
  )
  await q(
    "UPDATE triage_rulesets SET status = 'active', approved_by = $1, approved_at = now(), activated_at = now() WHERE version = 'tam-1'",
    [nurse],
  )
  assert.deepEqual(await missingForReporting(db, ready), [])
  // Closed for families: the staff apps may still be on their way.
  assert.deepEqual(await missingForReporting(db, { ...ready, reportingOpen: false, staffAppsDeployed: false }), [])
})

test('the commands: no limits → exit 2; not ready → exit 1 and one JSON line', () => {
  const run = (script, ...args) =>
    spawnSync(process.execPath, [fileURLToPath(new URL(`../../dist/ops/${script}.js`, import.meta.url)), ...args], {
      cwd: tmpdir(),
      encoding: 'utf8',
      env: { ...process.env, DATABASE_URL: inject('databaseUrl') },
    })
  assert.equal(run('alert-health').status, 2)
  const predeploy = run('alert-predeploy')
  assert.equal(predeploy.status, 1, predeploy.stderr)
  assert.equal(JSON.parse(predeploy.stdout).ok, false)
  const health = run('alert-health', '--heartbeat-sec', '1', '--late-sec', '1', '--outbox-sec', '1')
  assert.notEqual(health.status, 2, health.stderr)
  assert.ok(Array.isArray(JSON.parse(health.stdout).problems), health.stderr)
})
