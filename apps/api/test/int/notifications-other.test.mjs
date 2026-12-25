// M5-L16a, L16b: handled reports, changed visits, approved results, refused files → who hears of it, and the family's
// list (FR-602, FR-1204, FR-1208, D-26, D-29; HZ-51). Merge waits for gate G1. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, beforeEach, inject, test } from 'vitest'
import { insertReport } from './report-fixture.mjs'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { notificationDetailSchema, notificationListSchema } = require('@liver-care/contracts')

const HOUR = 3_600_000
const NAME = 'Bé Tin Khác Tổng Hợp'
const KINDS = ['reportSeen', 'appointmentChanged', 'resultsReady', 'documentRejected']
let app
let url
let db
let audit
let tokenService
let modules
let processorFor
let patient
let team
let w
const lines = []

const q = async (text, params) => (await db.$client.query(text, params)).rows
const one = async (text, params) => (await q(text, params))[0].id
const call = async (method, path, who) => {
  const res = await fetch(`${url}/v1${path}`, { method, headers: { authorization: `Bearer ${who.token}` } })
  return { status: res.status, body: await res.json() }
}
const caregiver = async (status = 'active') => {
  const id = await one(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, 'active') RETURNING id",
    [`h_${randomUUID()}`],
  )
  const link = await one(
    "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, 'Mẹ', 'guardian', 'full', $3) RETURNING id",
    [id, patient, status],
  )
  const tokens = await db.transaction((tx) => tokenService.startPatientSession(tx, id, new Date()))
  return { id, link, token: tokens.accessToken }
}
const staff = async (role, teamId) => {
  const id = await one(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`, role],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, id])
  const tokens = await db.transaction((tx) => tokenService.startSession(tx, id, new Date()))
  return { id, token: tokens.accessToken }
}
const event = (type, aggregateId, payload, extra = {}) => ({
  id: randomUUID(),
  type,
  version: 1,
  occurredAt: new Date().toISOString(),
  aggregateId,
  aggregateVersion: 1,
  patientId: patient,
  actor: { kind: 'staff', id: w.nurse.id },
  correlationId: 'thu',
  payload,
  ...extra,
})
const deliver = async (e) => {
  for (const consumer of modules.notifications.notifyOthers({ env: { NOTIFY_MAX_AGE_HOURS: 24 } }))
    if (consumer.type === e.type) await processorFor(db, audit, consumer)({ data: e })
}
const told = async (e) =>
  (
    await q('SELECT kind, coalesce(staff_id, user_id) AS who FROM notifications WHERE source = $1', [`event:${e.id}`])
  ).map((n) => `${n.kind} ${n.who}`)
const reviewed = async (sender) => {
  const id = await insertReport(q, patient, randomUUID(), sender.id)
  return event('symptom.reviewed.v1', id, { reportId: id })
}
const visit = (actor, extra) => {
  const id = randomUUID()
  return event(
    'appointment.statusChanged.v1',
    id,
    { appointmentId: id, from: 'choXacNhan', to: 'daXacNhan' },
    { actor, ...extra },
  )
}
const scanned = async (uploader, by, scanStatus) => {
  const id = randomUUID()
  await q(
    `INSERT INTO medical_documents (id, patient_id, kind, mime, size, object_key, uploaded_by, uploader_id, idempotency_key, scan_status)
     VALUES ($1, $2, 'xetNghiem', 'image/png', 10, $3, $4, $5, $6, $7)`,
    [id, patient, `thu/${id}`, by, uploader.id, randomUUID(), scanStatus],
  )
  return event('document.scanned.v1', id, { documentId: id, scanStatus }, { actor: { kind: 'system' } })
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB } = require('../../dist/platform/db.js')
  const { AUDIT } = require('../../dist/platform/audit.js')
  ;({ processorFor } = require('../../dist/platform/subscribe.js'))
  modules = {
    identity: require('../../dist/modules/identity/index.js'),
    notifications: require('../../dist/modules/notifications/index.js'),
    push: require('../../dist/platform/push.js'),
  }
  const write = (...args) => lines.push(args.map(String).join(' '))
  const logger = { log: write, error: write, warn: write, debug: write, verbose: write, fatal: write }
  app = configureApp(await NestFactory.create(AppModule, { logger }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  audit = app.get(AUDIT)
  tokenService = app.get(modules.identity.TokenService)
})
beforeEach(async () => {
  team = await one("INSERT INTO care_teams (name) VALUES ('Nhóm (M5-L16)') RETURNING id")
  patient = await one(
    "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, $2, '2023-03-15', 'nu', 'Teo đường mật', $3) RETURNING id",
    [`P-${randomUUID().slice(0, 8)}`, NAME, team],
  )
  w = {
    mom: await caregiver(),
    dad: await caregiver(),
    lost: await caregiver('revoked'),
    nurse: await staff('nurse', team),
    doctor: await staff('doctor', team),
  }
})
afterAll(() => app?.close())

test('a handled report → only the person who sent it, and only while still linked', async () => {
  const e = await reviewed(w.mom)
  await deliver(e)
  await deliver(e)
  assert.deepEqual(await told(e), [`reportSeen ${w.mom.id}`])
  const gone = await reviewed(w.lost)
  await deliver(gone)
  assert.deepEqual(await told(gone), [])
})

test('a changed visit → the other side: staff changed it → the family; the family did → the care team', async () => {
  const byStaff = visit({ kind: 'staff', id: w.nurse.id })
  await deliver(byStaff)
  assert.deepEqual((await told(byStaff)).sort(), [w.mom, w.dad].map((u) => `appointmentChanged ${u.id}`).sort())
  const byFamily = visit({ kind: 'patientUser', id: w.mom.id })
  await deliver(byFamily)
  assert.deepEqual((await told(byFamily)).sort(), [w.nurse, w.doctor].map((u) => `appointmentChanged ${u.id}`).sort())
})

test('approved results → every linked caregiver; a refused file → who sent it; a clean one → nobody', async () => {
  const lab = event('lab.approved.v1', randomUUID(), { labResultIds: [randomUUID()], documentId: null })
  await deliver(lab)
  assert.deepEqual((await told(lab)).sort(), [w.mom, w.dad].map((u) => `resultsReady ${u.id}`).sort())
  const cases = [
    [await scanned(w.dad, 'caregiver', 'infected'), [`documentRejected ${w.dad.id}`]],
    [await scanned(w.nurse, 'staff', 'infected'), [`documentRejected ${w.nurse.id}`]],
    [await scanned(w.lost, 'caregiver', 'infected'), []],
    [await scanned(w.mom, 'caregiver', 'clean'), []],
  ]
  for (const [e, want] of cases) {
    await deliver(e)
    assert.deepEqual(await told(e), want)
  }
})

test('older than the limit, as when the outbox is played again → nobody', async () => {
  const actor = { kind: 'staff', id: w.nurse.id }
  const old = visit(actor, { occurredAt: new Date(Date.now() - 25 * HOUR).toISOString() })
  const recent = visit(actor, { occurredAt: new Date(Date.now() - 23 * HOUR).toISOString() })
  await deliver(old)
  await deliver(recent)
  assert.deepEqual(await told(old), [])
  assert.equal((await told(recent)).length, 2)
})

test('the list: mine only, unread count, pages; opening tells whose record and marks it read', async () => {
  const report = await reviewed(w.mom)
  await deliver(report)
  for (let i = 0; i < 2; i++) await deliver(visit({ kind: 'staff', id: w.nurse.id }))
  const first = await call('GET', '/me/notifications?limit=2', w.mom)
  const page = notificationListSchema.parse(first.body)
  assert.deepEqual([page.data.length, page.unread], [2, 3])
  const rest = notificationListSchema.parse(
    (await call('GET', `/me/notifications?limit=2&cursor=${page.nextCursor}`, w.mom)).body,
  )
  assert.deepEqual([rest.data.length, rest.nextCursor], [1, null])
  assert.equal(rest.data[0].kind, 'reportSeen')
  assert.ok(!JSON.stringify([first.body, rest]).includes(patient), 'the list does not say about whom')

  const { id } = rest.data[0]
  for (const stranger of [w.dad, w.nurse])
    assert.equal((await call('POST', `/me/notifications/${id}/open`, stranger)).status, 404)
  const opened = notificationDetailSchema.parse((await call('POST', `/me/notifications/${id}/open`, w.mom)).body)
  assert.deepEqual([opened.patientId, opened.patientName, opened.targetId], [patient, NAME, report.aggregateId])
  assert.equal((await call('GET', '/me/notifications', w.mom)).body.unread, 2)
  assert.deepEqual((await call('GET', '/me/notifications', w.nurse)).body, { data: [], nextCursor: null, unread: 0 })
})

test('staff open what a push was about, inside their scope only (M5-L18)', async () => {
  const e = visit({ kind: 'patientUser', id: w.mom.id })
  await deliver(e)
  const id = await one('SELECT id FROM notifications WHERE source = $1 AND staff_id = $2', [
    `event:${e.id}`,
    w.nurse.id,
  ])
  assert.equal((await call('POST', `/me/notifications/${id}/open`, w.doctor)).status, 404, 'a colleague has their own')
  const opened = notificationDetailSchema.parse((await call('POST', `/me/notifications/${id}/open`, w.nurse)).body)
  assert.deepEqual([opened.kind, opened.targetId], ['appointmentChanged', e.aggregateId])
  await q('DELETE FROM team_members WHERE staff_id = $1', [w.nurse.id])
  assert.equal((await call('POST', `/me/notifications/${id}/open`, w.nurse)).status, 404)
})

test('the link ends → the detail does not open any more, and that is audited', async () => {
  const e = await reviewed(w.mom)
  await deliver(e)
  const [n] = (await call('GET', '/me/notifications', w.mom)).body.data
  await q("UPDATE patient_links SET status = 'revoked' WHERE id = $1", [w.mom.link])
  assert.equal((await call('POST', `/me/notifications/${n.id}/open`, w.mom)).status, 404)
  assert.equal((await call('GET', '/me/notifications', w.mom)).body.unread, 0, 'nothing left that cannot be opened')
  const [row] = await q("SELECT outcome FROM audit_events WHERE action = 'notification.open' AND target_id = $1", [
    n.id,
  ])
  assert.equal(row.outcome, 'denied')
})

test('criterion h: every kind leaves the server as the same sentence and a random id; no log line names anybody', async () => {
  const push = modules.push.fakePush()
  const now = new Date('2035-02-01T00:00:00Z')
  await q("UPDATE notification_deliveries SET finished_at = now(), status = 'dropped' WHERE finished_at IS NULL")
  const token = `ExponentPushToken[${randomUUID()}]`
  await q(
    "INSERT INTO push_tokens (token, platform, user_id, session_id, remove_key_hash, seen_at) VALUES ($1, 'android', $2, $3, $4, $5)",
    [token, w.mom.id, randomUUID(), randomUUID(), now],
  )
  for (const e of [
    await reviewed(w.mom),
    visit({ kind: 'staff', id: w.nurse.id }),
    event('lab.approved.v1', randomUUID(), { labResultIds: [randomUUID()], documentId: null }),
    await scanned(w.mom, 'caregiver', 'infected'),
  ])
    await deliver(e)
  await modules.notifications.sendPushes({ db, env: { PUSH_TOKEN_MAX_AGE_DAYS: 90 }, push }, now)
  assert.equal(push.sent.length, KINDS.length)
  assert.equal(new Set(push.sent.map((m) => `${m.title}|${m.body}`)).size, 1, 'the text does not tell the kinds apart')
  const rows = await q('SELECT * FROM notifications WHERE user_id = $1', [w.mom.id])
  const secrets = [NAME, patient, w.mom.id, ...KINDS, ...rows.map((r) => r.target_id)]
  const out = JSON.stringify(push.sent.map(({ token: _, ...m }) => m))
  for (const secret of secrets) assert.ok(!out.includes(secret), secret)
  for (const secret of [NAME, token]) assert.ok(!lines.join('\n').includes(secret), secret)
})
