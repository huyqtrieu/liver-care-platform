// M5-L17b: waiting notifications → push provider → receipts (FR-1201, FR-1204, FR-1205, D-15, D-28, D-29). The Expo
// client talks to a local stand-in; nothing leaves this machine. Merge waits for gate G1. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { gunzipSync, zstdDecompressSync } from 'node:zlib'
import { afterAll, beforeAll, beforeEach, inject, test } from 'vitest'
import { insertReport } from './report-fixture.mjs'

const require = createRequire(import.meta.url)
const MIN = 60_000
const LONG_AGO = Date.parse('2034-01-01T00:00:00Z')
const NAME = 'Bé Đẩy Tin Tổng Hợp'
let db
let env
let identity
let send
let push
let expo
let server
let patient
let nurse
let now
const requests = []
let answer

const q = async (text, params) => (await db.$client.query(text, params)).rows
const one = async (text, params) => (await q(text, params))[0].id
const phone = async (staffId, owner = 'staff_id') => {
  const token = `ExponentPushToken[${randomUUID()}]`
  await q(
    `INSERT INTO push_tokens (token, platform, ${owner}, session_id, remove_key_hash, seen_at) VALUES ($1, 'ios', $2, $3, $4, $5)`,
    [token, staffId, randomUUID(), randomUUID(), new Date(now)],
  )
  return token
}
const staff = () =>
  one(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, 'nurse', 'ĐD Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`],
  )
const alert = async () => {
  const reportId = await insertReport(q, patient)
  return one('INSERT INTO danger_alerts (report_id, patient_id, received_at) VALUES ($1, $2, now()) RETURNING id', [
    reportId,
    patient,
  ])
}
const notice = async (alertId, staffId) => {
  const id = await one(
    "INSERT INTO notifications (kind, source, staff_id, patient_id, target_id, level, created_at) VALUES ('dangerAlert', $1, $2, $3, $4, 1, $5) RETURNING id",
    [`raised:${alertId}`, staffId, patient, alertId, new Date(now)],
  )
  await q("INSERT INTO notification_deliveries (notification_id, channel, due_at) VALUES ($1, 'push', $2)", [
    id,
    new Date(now),
  ])
  return id
}
const delivery = async (id) => (await q('SELECT * FROM notification_deliveries WHERE notification_id = $1', [id]))[0]
const history = (alertId) =>
  q(
    'SELECT channel, recipient_count took, failed_count failed FROM alert_escalations WHERE alert_id = $1 ORDER BY at',
    [alertId],
  )
const pass = (sender = push, ms = now) => send.sendPushes({ db, env, push: sender }, new Date(ms))
const MADE = { everyMs: 15 * MIN, keptMs: 24 * 60 * MIN }
const receipts = (sender, ms) => send.readReceipts({ db, env, push: sender }, new Date(ms))

beforeAll(async () => {
  server = createServer(async (req, res) => {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const raw = Buffer.concat(chunks)
    const coding = req.headers['content-encoding']
    const text = coding === 'gzip' ? gunzipSync(raw) : coding === 'zstd' ? zstdDecompressSync(raw) : raw
    const body = JSON.parse(text.toString())
    requests.push({ path: req.url, body, headers: req.headers })
    const { status = 200, json } = answer(req.url, body)
    res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(json))
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  // Read once when the SDK loads, so before anything requires it.
  process.env.EXPO_BASE_URL = `http://127.0.0.1:${server.address().port}`
  const { createDb } = require('../../dist/platform/db.js')
  const { fakePush, expoPush } = require('../../dist/platform/push.js')
  identity = require('../../dist/modules/identity/index.js')
  send = require('../../dist/modules/notifications/index.js')
  db = createDb(inject('databaseUrl'))
  env = { PUSH_TOKEN_MAX_AGE_DAYS: 90 }
  push = fakePush()
  expo = expoPush('khoa-thu')
})
beforeEach(async () => {
  // A time of its own, so work left by other tests is not due... and what is due before is closed.
  now = LONG_AGO + Math.floor(Math.random() * 1e9)
  await q("UPDATE notification_deliveries SET finished_at = now(), status = 'dropped' WHERE finished_at IS NULL")
  requests.length = 0
  push.sent.length = 0
  const team = await one("INSERT INTO care_teams (name) VALUES ('Nhóm (M5-L17b)') RETURNING id")
  patient = await one(
    "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, $2, '2023-03-15', 'nu', 'Teo đường mật', $3) RETURNING id",
    [`P-${randomUUID().slice(0, 8)}`, NAME, team],
  )
  nurse = await staff()
})
afterAll(async () => {
  delete process.env.EXPO_BASE_URL
  server.close()
  await q("UPDATE danger_alerts SET status = 'acknowledged', ack_by = $1, ack_at = now() WHERE status = 'open'", [
    nurse,
  ])
  await db.$client.end()
})

test('handed over once per phone, noted on the alert, then the receipt; nothing that names anybody', async () => {
  const alertId = await alert()
  const tokens = [await phone(nurse), await phone(nurse)]
  const id = await notice(alertId, nurse)
  await pass()
  await pass()
  assert.deepEqual(push.sent.map((m) => m.token).sort(), tokens.sort())
  assert.deepEqual(await history(alertId), [{ channel: 'push', took: 1, failed: 0 }])
  assert.equal((await delivery(id)).status, 'accepted')
  for (const secret of [NAME, patient, alertId, nurse, 'dangerAlert', 'Nguy hiểm'])
    assert.ok(!JSON.stringify(push.sent).includes(secret), secret)
  assert.equal(await receipts(push, now + 14 * MIN), 0, 'not asked before a receipt can exist')
  await receipts(push, now + 16 * MIN)
  assert.equal((await delivery(id)).status, 'delivered')
})

test('two workers at the same moment: each delivery goes to one of them', async () => {
  const alertId = await alert()
  for (let i = 0; i < 6; i++) {
    const person = await staff()
    await phone(person)
    await notice(alertId, person)
  }
  await Promise.all([pass(), pass(), pass()])
  assert.equal(push.sent.length, 6)
  assert.equal(new Set(push.sent.map((m) => m.token)).size, 6)
})

test('taken meanwhile → dropped; nobody has a phone → unreachable and counted as failed', async () => {
  const taken = await alert()
  await phone(nurse)
  const dropped = await notice(taken, nurse)
  await q("UPDATE danger_alerts SET status = 'acknowledged', ack_by = $2, ack_at = now() WHERE id = $1", [taken, nurse])
  const open = await alert()
  const nobody = await notice(open, await staff())
  await pass()
  assert.deepEqual(push.sent, [])
  assert.equal((await delivery(dropped)).status, 'dropped')
  assert.deepEqual(await history(taken), [])
  assert.deepEqual([(await delivery(nobody)).status, (await delivery(nobody)).error], ['unreachable', 'noDevice'])
  assert.deepEqual(await history(open), [{ channel: 'push', took: 0, failed: 1 }])
})

test('a family member who lost the link is not told (FR-1208)', async () => {
  const user = await one(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, 'active') RETURNING id",
    [`h_${randomUUID()}`],
  )
  await phone(user, 'user_id')
  const link = await one(
    "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, 'Mẹ', 'guardian', 'full', 'active') RETURNING id",
    [user, patient],
  )
  const tell = async () => {
    const id = await one(
      "INSERT INTO notifications (kind, source, user_id, patient_id, target_id) VALUES ('reportSeen', $1, $2, $3, $4) RETURNING id",
      [`event:${randomUUID()}`, user, patient, randomUUID()],
    )
    await q("INSERT INTO notification_deliveries (notification_id, channel, due_at) VALUES ($1, 'push', $2)", [
      id,
      new Date(now),
    ])
    await pass()
    return (await delivery(id)).status
  }
  assert.equal(await tell(), 'accepted')
  await q("UPDATE patient_links SET status = 'revoked' WHERE id = $1", [link])
  assert.equal(await tell(), 'dropped')
})

test('provider down: tried again later and later, then given up; one worker gone mid-way gives it back', async () => {
  const alertId = await alert()
  await phone(nurse)
  const id = await notice(alertId, nurse)
  const down = { send: async (m) => m.map(() => ({ ok: false, code: 'noAnswer' })) }
  await pass(down)
  assert.equal(await pass(down, now + 14_000), 0, 'not before its time')
  assert.deepEqual(await history(alertId), [], 'a try that will be repeated is no result yet')
  let at = now
  for (let i = 0; i < 5; i++) {
    at += 20 * MIN
    await pass(down, at)
  }
  assert.deepEqual([(await delivery(id)).status, (await delivery(id)).attempts], ['failed', 6])
  assert.deepEqual(await history(alertId), [{ channel: 'push', took: 0, failed: 1 }])

  const second = await notice(await alert(), nurse)
  const dies = { send: () => Promise.reject(new Error('worker gone')) }
  await assert.rejects(pass(dies))
  assert.equal(await pass(push, now + MIN), 0, 'still leased')
  await pass(push, now + 3 * MIN)
  assert.equal((await delivery(second)).status, 'accepted')
})

test('two phones, one without the app: the fault that can be repaired is the one noted (HZ-50)', async () => {
  const [gone, refused] = ['gone', 'refused'].map((code) => ({ ok: false, code }))
  await phone(nurse)
  await phone(nurse)
  const id = await notice(await alert(), nurse)
  await pass({ send: async () => [gone, refused] })
  assert.deepEqual([(await delivery(id)).status, (await delivery(id)).error], ['failed', 'refused'])

  await phone(nurse)
  const second = await notice(await alert(), nurse)
  await pass({ send: async () => [1, 2].map((n) => ({ ok: true, ticket: `t${n}` })), receipts: MADE })
  await receipts(
    {
      receipts: {
        ...MADE,
        read: async () =>
          new Map([
            ['t1', gone],
            ['t2', refused],
          ]),
      },
    },
    now + 16 * MIN,
  )
  assert.deepEqual([(await delivery(second)).status, (await delivery(second)).error], ['failed', 'refused'])
})

test('Expo: batches of 100, the agreed payload and nothing else; a phone without the app is forgotten', async () => {
  const alertId = await alert()
  const gone = await staff()
  const goneToken = await phone(gone)
  const goneNotice = await notice(alertId, gone)
  const ids = []
  // 100 deliveries per pass; one person with two phones makes 101 messages.
  await phone(nurse)
  await phone(nurse)
  ids.push(await notice(alertId, nurse))
  for (let i = 0; i < 98; i++) {
    const person = await staff()
    await phone(person)
    ids.push(await notice(alertId, person))
  }
  answer = (_, messages) => ({
    json: {
      data: messages.map((m) =>
        m.to === goneToken
          ? { status: 'error', message: `"${goneToken}" is not registered`, details: { error: 'DeviceNotRegistered' } }
          : { status: 'ok', id: `ve-${m.to.slice(18, 26)}` },
      ),
    },
  })
  await pass(expo)
  assert.deepEqual(
    requests.map((r) => [r.path, r.body.length]),
    [
      ['/--/api/v2/push/send', 100],
      ['/--/api/v2/push/send', 1],
    ],
  )
  const [message] = requests[0].body
  assert.deepEqual(Object.keys(message).sort(), ['body', 'channelId', 'data', 'priority', 'sound', 'title', 'to'])
  assert.deepEqual(Object.keys(message.data), ['n'])
  assert.ok([goneNotice, ...ids].includes(message.data.n))
  const wire = JSON.stringify(requests.map((r) => r.body))
  for (const secret of [NAME, patient, alertId, 'dangerAlert']) assert.ok(!wire.includes(secret), secret)
  assert.deepEqual([(await delivery(goneNotice)).status, (await delivery(goneNotice)).error], ['failed', 'gone'])
  assert.equal((await q('SELECT 1 FROM push_tokens WHERE token = $1', [goneToken])).length, 0)
  assert.deepEqual(await history(alertId), [{ channel: 'push', took: 99, failed: 1 }])
  const stored = JSON.stringify(
    await q('SELECT * FROM notification_deliveries WHERE notification_id = ANY($1)', [[goneNotice, ...ids]]),
  )
  assert.ok(!stored.includes('ExponentPushToken'))
})

test('Expo receipts: not there yet → asked again; a phone that dropped the app since is forgotten', async () => {
  const token = await phone(nurse)
  const alertId = await alert()
  const id = await notice(alertId, nurse)
  answer = () => ({ json: { data: [{ status: 'ok', id: 've-1' }] } })
  await pass(expo)
  answer = () => ({ json: { data: {} } })
  await receipts(expo, now + 16 * MIN)
  assert.equal((await delivery(id)).finished_at, null)
  answer = () => ({
    json: { data: { 've-1': { status: 'error', message: token, details: { error: 'DeviceNotRegistered' } } } },
  })
  await receipts(expo, now + 32 * MIN)
  assert.deepEqual([(await delivery(id)).status, (await delivery(id)).error], ['failed', 'gone'])
  assert.equal((await q('SELECT 1 FROM push_tokens WHERE token = $1', [token])).length, 0)
  assert.deepEqual(await history(alertId), [
    { channel: 'push', took: 1, failed: 0 },
    { channel: 'push', took: 0, failed: 1 },
  ])
})

test('a provider without receipts: taken is the last word, and nothing is asked later (ADR-019)', async () => {
  await phone(nurse)
  const id = await notice(await alert(), nurse)
  const plain = { send: async (messages) => messages.map(() => ({ ok: true, ticket: 't' })) }
  await pass(plain)
  const row = await delivery(id)
  assert.deepEqual([row.status, row.error, row.tickets], ['accepted', null, null])
  assert.ok(row.finished_at)
  assert.equal(await receipts(plain, now + 60 * MIN), 0)
})

test('Expo codes become ours: a full queue is tried again, wrong credentials are not', async () => {
  await phone(nurse)
  const id = await notice(await alert(), nurse)
  const refuse = (error) => () => ({ json: { data: [{ status: 'error', message: 'x', details: { error } }] } })
  answer = refuse('MessageRateExceeded')
  await pass(expo)
  assert.deepEqual([(await delivery(id)).status, (await delivery(id)).error], ['pending', 'busy'])
  answer = refuse('InvalidCredentials')
  await pass(expo, now + MIN)
  assert.deepEqual([(await delivery(id)).status, (await delivery(id)).error], ['failed', 'refused'])
})

test('one token of another app in the batch: refused alone, everybody else is told', async () => {
  const alertId = await alert()
  const stranger = await staff()
  const foreign = await phone(stranger)
  const bad = await notice(alertId, stranger)
  const good = []
  for (let i = 0; i < 5; i++) {
    const person = await staff()
    await phone(person)
    good.push(await notice(alertId, person))
  }
  answer = (_, messages) =>
    messages.some((m) => m.to === foreign)
      ? { status: 400, json: { errors: [{ code: 'PUSH_TOO_MANY_EXPERIENCE_IDS', message: foreign }] } }
      : { json: { data: messages.map((m) => ({ status: 'ok', id: `ve-${m.to.slice(18, 26)}` })) } }
  await pass(expo)
  assert.deepEqual([(await delivery(bad)).status, (await delivery(bad)).error], ['failed', 'refused'])
  for (const id of good) assert.equal((await delivery(id)).status, 'accepted')
})

test('Expo answers an error page → tried again, and its text is kept nowhere', async () => {
  const token = await phone(nurse)
  const id = await notice(await alert(), nurse)
  answer = () => ({ status: 500, json: { errors: [{ code: 'X', message: `cannot send to ${token}` }] } })
  await pass(expo)
  const row = await delivery(id)
  assert.deepEqual([row.status, row.error, row.attempts], ['pending', 'noAnswer', 1])
})

test('D-28: Expo needs the reference of the approval; the stand-in never claims a push in production', async () => {
  const { parseEnv } = require('../../dist/platform/env.js')
  const base = { ...process.env, PUSH_PROVIDER: 'expo' }
  assert.throws(() => parseEnv(base), /PUSH_APPROVAL_REF/)
  assert.equal(parseEnv({ ...base, PUSH_APPROVAL_REF: 'PC-2027/01' }).PUSH_PROVIDER, 'expo')
  const { createPush } = require('../../dist/platform/push.js')
  const prod = createPush({ PUSH_PROVIDER: 'fake', NODE_ENV: 'production' })
  assert.deepEqual(await prod.send([{ token: 'x', id: 'y', title: '', body: '', urgent: true }]), [
    { ok: false, code: 'notConfigured' },
  ])
})
