// M5-L19: SMS for danger alerts (FR-1206, D-15, D-34; HZ-01, HZ-48). The sender is a stand-in; no number leaves this
// machine. Merge waits for gate G1, real SMS for G5. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, beforeEach, inject, test } from 'vitest'
import { insertReport } from './report-fixture.mjs'

const require = createRequire(import.meta.url)
const { alertSms } = require('@liver-care/core')
const { createDb } = require('../../dist/platform/db.js')
const { createAudit } = require('../../dist/platform/audit.js')
const { fieldCrypto } = require('../../dist/platform/crypto.js')
const { parseEnv } = require('../../dist/platform/env.js')
const { fakePush } = require('../../dist/platform/push.js')
const { alertDetail, raiseAlert, sweepAlerts } = require('../../dist/modules/alerts/index.js')
const { loadPolicy } = require('../../dist/modules/alerts/load-policy.js')
const { notifyMissed, sendAlertSms, sendPushes } = require('../../dist/modules/notifications/index.js')

const MIN = 60_000
let db
let owner
let audit
let crypto
let env
let sent
let patient
let s
let n = 0

const q = async (text, params) => (await db.$client.query(text, params)).rows
const one = async (text, params) => (await q(text, params))[0].id
const staff = async (role, teamId, { phone = true, push = false } = {}) => {
  const id = randomUUID()
  const number = `0900${String(700000 + n++)}`
  await q(
    "INSERT INTO staff_users (id, username, role, name, status, phone_enc, phone_hmac) VALUES ($1, $2, $3, 'NV Tổng Hợp', 'active', $4, $5)",
    [
      id,
      `u_${id}`,
      role,
      phone ? crypto.encrypt(number, `staff_users.phone_enc:${id}`) : null,
      phone ? crypto.phoneHmac(number) : null,
    ],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, id])
  if (push)
    await q(
      "INSERT INTO push_tokens (token, platform, staff_id, session_id, remove_key_hash) VALUES ($1, 'ios', $2, $3, $4)",
      [`ExponentPushToken[${id}]`, id, randomUUID(), randomUUID()],
    )
  return { id, username: `u_${id}`, number }
}
const raise = async (receivedAt) => {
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
const sms = { send: async (phone, message) => void sent.push({ phone, ...message }) }
// `due_at` comes from the DB clock with microseconds; a JS date of the same millisecond would still be before it.
const soon = () => new Date(Date.now() + 1000)
const texts = (extra = {}, now = soon()) => sendAlertSms({ db, env: { ...env, ...extra }, sms, crypto }, now)
const pushes = (push = fakePush()) => sendPushes({ db, env, push }, soon())
const missed = () => notifyMissed({ db, env }, new Date())
const numbers = () => sent.map((m) => m.phone).sort()
const sends = async (id) =>
  (
    await q(
      'SELECT channel, recipient_count took, failed_count failed FROM alert_escalations WHERE alert_id = $1 AND channel IS NOT NULL ORDER BY at, channel',
      [id],
    )
  ).map((r) => `${r.channel} ${r.took} ${r.failed}`)
const errors = (id) =>
  q(
    "SELECT d.status, d.error FROM notification_deliveries d JOIN notifications n ON n.id = d.notification_id WHERE n.target_id = $1 AND d.channel = 'sms' ORDER BY d.error",
    [id],
  )

beforeAll(() => {
  db = createDb(inject('databaseUrl'))
  owner = createDb(inject('migrationUrl'))
  audit = createAudit(db)
  env = { ...parseEnv(process.env), SMS_PROVIDER: 'http' }
  crypto = fieldCrypto(env)
})
const clean = () => owner.$client.query('TRUNCATE escalation_policies, alert_escalations, access_grants, danger_alerts')
beforeEach(async () => {
  await clean()
  sent = []
  await q("UPDATE notification_deliveries SET finished_at = now(), status = 'dropped' WHERE finished_at IS NULL")
  await q("UPDATE staff_users SET status = 'deactivated' WHERE role = 'head'")
  const team = await one("INSERT INTO care_teams (name) VALUES ('Nhóm (M5-L19)') RETURNING id")
  patient = await one(
    "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tin Nhắn Tổng Hợp', '2023-03-15', 'nu', 'Teo đường mật', $2) RETURNING id",
    [`P-${randomUUID().slice(0, 8)}`, team],
  )
  s = {
    team,
    nurse: await staff('nurse', team, { push: true }),
    doctor: await staff('doctor', team, { push: true }),
    head: await staff('head', null, { push: true }),
  }
  await loadPolicy(db, audit, {
    file: { chain: ['team', 'head'], ackTimeoutMin: 7, rota: [] },
    by: s.head.username,
    reason: 'Thử SMS tổng hợp',
    now: new Date(),
  })
})
afterAll(async () => {
  await clean()
  await owner.$client.end()
  await db.$client.end()
})

test('T ran out although push was taken → SMS to the care team and the next level, once; noted on the alert', async () => {
  const id = await raise(new Date(Date.now() - 8 * MIN))
  await missed()
  await pushes()
  await texts()
  assert.deepEqual(sent, [], 'push arrived and T was not judged yet')
  await sweepAlerts(db, audit, new Date())
  await missed()
  await pushes()
  await texts()
  await texts()
  assert.deepEqual(numbers(), [s.nurse.number, s.doctor.number, s.head.number].sort())
  assert.deepEqual(new Set(sent.map((m) => m.text)), new Set([alertSms]))
  assert.deepEqual((await sends(id)).sort(), ['push 1 0', 'push 2 0', 'sms 3 0'])
  const me = { id: s.nurse.id, role: 'nurse', status: 'active' }
  const detail = await alertDetail(db, me, new Date(), id)
  assert.equal(detail.escalations.length, 1, 'steps and sends are told apart')
  assert.deepEqual(
    detail.sends.find((x) => x.channel === 'sms') && { ...detail.sends.find((x) => x.channel === 'sms'), at: 0 },
    {
      channel: 'sms',
      level: 2,
      handed: 3,
      failed: 0,
      at: 0,
    },
  )
})

test('no phone for push, or push refused for good → SMS at once to that person only', async () => {
  const bare = await staff('nurse', s.team)
  await raise(new Date())
  await missed()
  const refusing = {
    send: async (messages) =>
      messages.map((m) =>
        m.token.includes(s.doctor.id)
          ? { ok: false, code: 'DeviceNotRegistered', gone: true, retry: false }
          : { ok: true, ticket: 't' },
      ),
  }
  await pushes(refusing)
  await texts()
  assert.deepEqual(numbers(), [bare.number, s.doctor.number].sort())
})

test('acknowledged before it went out → no SMS', async () => {
  const id = await raise(new Date(Date.now() - 8 * MIN))
  await sweepAlerts(db, audit, new Date())
  await missed()
  await q(
    "UPDATE danger_alerts SET status = 'acknowledged', ack_by = $2, ack_at = now(), escalate_at = null WHERE id = $1",
    [id, s.nurse.id],
  )
  await texts()
  assert.deepEqual(sent, [])
  assert.deepEqual(await sends(id), [])
})

test('no number, provider down, limit reached: each is written on the alert with its reason (D-34)', async () => {
  await staff('nurse', s.team, { phone: false })
  const id = await raise(new Date(Date.now() - 8 * MIN))
  await sweepAlerts(db, audit, new Date())
  await missed()
  await texts({ SMS_MAX_PER_ALERT: 2 })
  assert.equal(sent.length, 2)
  assert.deepEqual(await sends(id), ['sms 2 2'])
  assert.deepEqual(
    (await errors(id)).filter((e) => e.error),
    [
      { status: 'failed', error: 'limit' },
      { status: 'unreachable', error: 'noPhone' },
    ],
  )

  const down = { send: async (phone) => Promise.reject(new Error(`cannot reach ${phone}`)) }
  const other = await raise(new Date(Date.now() - 8 * MIN))
  await sweepAlerts(db, audit, new Date())
  await missed()
  let now = soon().getTime()
  for (let i = 0; i < 6; i++) {
    await sendAlertSms({ db, env, sms: down, crypto }, new Date(now))
    now += 20 * MIN
  }
  const failed = (await errors(other)).filter((e) => e.error === 'providerError')
  assert.equal(failed.length, 3)
  assert.deepEqual(new Set(failed.map((f) => f.status)), new Set(['failed']))
})

test('a number that cannot be read is a fault of ours, not a person without a phone (HZ-50)', async () => {
  const ofAnother = crypto.encrypt(s.nurse.number, `staff_users.phone_enc:${s.doctor.id}`)
  await q('UPDATE staff_users SET phone_enc = $2 WHERE id = $1', [s.nurse.id, ofAnother])
  const id = await raise(new Date(Date.now() - 8 * MIN))
  await sweepAlerts(db, audit, new Date())
  await missed()
  await texts()
  assert.deepEqual(numbers(), [s.doctor.number, s.head.number].sort())
  assert.deepEqual(
    (await errors(id)).filter((e) => e.error),
    [{ status: 'failed', error: 'phoneUnreadable' }],
  )
})

test('close to the limit the new level comes before repeats to the team', async () => {
  const id = await raise(new Date(Date.now() - 8 * MIN))
  await q('DELETE FROM push_tokens WHERE staff_id = ANY($1)', [[s.nurse.id, s.doctor.id]])
  await missed()
  await pushes()
  await texts({ SMS_MAX_PER_ALERT: 3 })
  assert.deepEqual(numbers(), [s.nurse.number, s.doctor.number].sort())
  await sweepAlerts(db, audit, new Date())
  await missed()
  await texts({ SMS_MAX_PER_ALERT: 3 })
  assert.equal(sent.length, 3)
  assert.equal(sent[2].phone, s.head.number)
  assert.deepEqual(
    (await sends(id)).filter((x) => x.startsWith('sms')),
    ['sms 2 0', 'sms 1 2'],
  )
})

test('the stand-in never claims an SMS in production; no number in alerts, notifications, events or audit', async () => {
  const id = await raise(new Date(Date.now() - 8 * MIN))
  await sweepAlerts(db, audit, new Date())
  await missed()
  await texts({ SMS_PROVIDER: 'fake', NODE_ENV: 'production' })
  assert.deepEqual(sent, [])
  assert.deepEqual(await sends(id), ['sms 0 3'])
  const stored = JSON.stringify([
    await q('SELECT * FROM notifications WHERE target_id = $1', [id]),
    await q('SELECT * FROM notification_deliveries'),
    await q('SELECT * FROM alert_escalations'),
    await q("SELECT * FROM outbox WHERE envelope->>'aggregateId' = $1", [id]),
    await q('SELECT * FROM audit_events WHERE target_id = $1', [id]),
  ])
  for (const person of [s.nurse, s.doctor, s.head]) assert.ok(!stored.includes(person.number.slice(1)))
})
