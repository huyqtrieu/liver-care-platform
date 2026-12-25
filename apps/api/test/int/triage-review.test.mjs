// M5-L7b: POST /v1/symptom-reports/:id/review and the acknowledgement KPI (FR-205, FR-1207, SRS 4.1e; D-04, D-14; HZ-33,
// HZ-68). Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'
import { insertReport } from './report-fixture.mjs'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { alertDetailSchema, errorEnvelopeSchema, symptomReportSchema } = require('@liver-care/contracts')
const { symptomReviewedEvent } = require('@liver-care/contracts/events')

let app
let url
let db
let owner
let tokenService
let patient
let team
const who = {}

const q = async (text, params) => (await db.$client.query(text, params)).rows
const one = async (text, params) => (await q(text, params))[0].id
const call = async (method, path, as, { body, headers } = {}) => {
  const res = await fetch(`${url}/v1${path}`, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${who[as].token}`, ...headers },
    ...(body && { body: JSON.stringify(body) }),
  })
  return { status: res.status, body: await res.json() }
}
const send = async (symptoms) => {
  const res = await call('POST', `/patients/${patient}/symptoms`, 'mom', {
    body: { symptoms, photoCount: 0 },
    headers: { 'idempotency-key': randomUUID() },
  })
  assert.equal(res.status, 200)
  const [alert] = await q('SELECT id FROM danger_alerts WHERE report_id = $1', [res.body.id])
  return { id: res.body.id, alert: alert?.id }
}
const ack = (r, as = 'nurse') => call('POST', `/alerts/${r.alert}/ack`, as)
const review = (r, outcome, as = 'nurse') =>
  call('POST', `/symptom-reports/${r.id}/review`, as, { body: outcome ? { outcome } : {} })
const state = async (r) => {
  const [report] = await q('SELECT status, reviewed_by FROM symptom_reports WHERE id = $1', [r.id])
  const [alert] = await q('SELECT status, resolved_by FROM danger_alerts WHERE report_id = $1', [r.id])
  const events = await q(
    "SELECT envelope FROM outbox WHERE type = 'symptom.reviewed.v1' AND envelope->>'aggregateId' = $1",
    [r.id],
  )
  const reviews = await q('SELECT outcome FROM symptom_reviews WHERE report_id = $1 ORDER BY at', [r.id])
  return { report: report.status, alert: alert?.status, events: events.length, reviews: reviews.map((x) => x.outcome) }
}
const expectError = (res, status, code, label) => {
  assert.equal(res.status, status, label)
  assert.equal(errorEnvelopeSchema.parse(res.body).code, code, label)
}
const staff = async (key, role, teamId) => {
  const id = await one(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, $3, 'active') RETURNING id",
    [`u_${randomUUID()}`, role, `NV ${key}`],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, id])
  who[key] = { id, token: (await db.transaction((tx) => tokenService.startSession(tx, id, new Date()))).accessToken }
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB, createDb } = require('../../dist/platform/db.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  owner = createDb(inject('migrationUrl'))
  tokenService = app.get(TokenService)
  team = await one("INSERT INTO care_teams (name) VALUES ('Nhóm (M5-L7b)') RETURNING id")
  const other = await one("INSERT INTO care_teams (name) VALUES ('Nhóm khác (M5-L7b)') RETURNING id")
  patient = await one(
    "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2023-03-15', 'nu', 'Teo đường mật', $2) RETURNING id",
    [`P-${randomUUID().slice(0, 8)}`, team],
  )
  await staff('nurse', 'nurse', team)
  await staff('doctor', 'doctor', team)
  await staff('stranger', 'nurse', other)
  await staff('admin', 'admin')
  const mom = await one(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, 'active') RETURNING id",
    [`h_${randomUUID()}`],
  )
  await q(
    "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, 'Mẹ', 'guardian', 'full', 'active')",
    [mom, patient],
  )
  who.mom = {
    id: mom,
    token: (await db.transaction((tx) => tokenService.startPatientSession(tx, mom, new Date()))).accessToken,
  }
})
afterAll(async () => {
  await owner?.$client.end()
  await app?.close()
})

test('danger: refused until acknowledged and until an outcome is given, then report and alert close together', async () => {
  const r = await send(['khoTho'])
  expectError(await review(r, 'daGoiGiaDinh'), 409, 'INVALID_TRANSITION')
  assert.deepEqual(await state(r), { report: 'new', alert: 'open', events: 0, reviews: [] })
  await ack(r)
  expectError(await review(r), 400, 'VALIDATION_FAILED')
  assert.deepEqual(await state(r), { report: 'new', alert: 'acknowledged', events: 0, reviews: [] })
  const res = await review(r, 'daGoiGiaDinh', 'doctor')
  assert.equal(symptomReportSchema.parse(res.body).status, 'reviewed')
  assert.deepEqual(await state(r), { report: 'reviewed', alert: 'resolved', events: 1, reviews: ['daGoiGiaDinh'] })
  const [{ envelope }] = await q(
    "SELECT envelope FROM outbox WHERE type = 'symptom.reviewed.v1' AND envelope->>'aggregateId' = $1",
    [r.id],
  )
  assert.deepEqual(symptomReviewedEvent.parse(envelope).payload, { reportId: r.id })
})

test('"could not reach the family" is written down each time and closes nothing (HZ-68)', async () => {
  const r = await send(['lomo'])
  await ack(r)
  for (let i = 0; i < 2; i++) assert.equal((await review(r, 'khongLienLacDuoc')).body.status, 'new')
  assert.deepEqual(await state(r), {
    report: 'new',
    alert: 'acknowledged',
    events: 0,
    reviews: ['khongLienLacDuoc', 'khongLienLacDuoc'],
  })
  const queue = await call('GET', '/symptom-reports?pageSize=100', 'nurse')
  const waiting = queue.body.data.find((x) => x.id === r.id)
  assert.deepEqual([waiting.lastReview.by, waiting.lastReview.outcome], ['NV nurse', 'khongLienLacDuoc'])
  const detail = alertDetailSchema.parse((await call('GET', `/alerts/${r.alert}`, 'doctor')).body)
  assert.deepEqual(
    detail.reviews.map((x) => [x.by, x.outcome]),
    [
      ['NV nurse', 'khongLienLacDuoc'],
      ['NV nurse', 'khongLienLacDuoc'],
    ],
  )
  await review(r, 'huongDanDenVien')
  assert.equal((await state(r)).alert, 'resolved')
})

test('an unclassified report cannot be waved through without a result (HZ-70)', async () => {
  const id = await insertReport(q, patient)
  await owner.$client.query(
    "UPDATE symptom_reports SET severity = null, ruleset_version = null, reasons = '{}' WHERE id = $1",
    [id],
  )
  expectError(await review({ id }), 400, 'VALIDATION_FAILED')
  assert.equal((await review({ id }, 'daGoiGiaDinh')).body.status, 'reviewed')
})

test('no alert: caution and stable close without an outcome; an unanswered call keeps them open too', async () => {
  const plain = await send(['nonOi'])
  assert.equal((await review(plain)).body.status, 'reviewed')
  assert.deepEqual(await state(plain), { report: 'reviewed', alert: undefined, events: 1, reviews: [null] })
  const called = await send(['ngua'])
  assert.equal((await review(called, 'khongLienLacDuoc')).body.status, 'new')
  assert.equal((await state(called)).report, 'new')
})

test('handled leaves the queue, and tells the family it was handled', async () => {
  const r = await send(['phu'])
  await review(r)
  const queue = await call('GET', '/symptom-reports?pageSize=100', 'nurse')
  assert.ok(!queue.body.data.some((x) => x.id === r.id))
  const history = await call('GET', `/patients/${patient}/symptoms?pageSize=100`, 'mom')
  assert.ok(history.body.data.find((x) => x.id === r.id).handledAt)
})

test('two people at once with different results: one is kept, the other is told, not silently dropped', async () => {
  const r = await send(['xuatHuyet'])
  await ack(r)
  const both = await Promise.all([review(r, 'daGoiGiaDinh'), review(r, 'huongDanDenVien', 'doctor')])
  assert.deepEqual(both.map((x) => x.status).sort(), [200, 409])
  const [first, second] = both[0].status === 200 ? ['nurse', 'doctor'] : ['doctor', 'nurse']
  const kept = (await state(r)).reviews[0]
  assert.equal((await review(r, kept, first)).status, 200, 'the same person sending the same again')
  assert.equal((await review(r, kept, second)).status, 409)
  const s = await state(r)
  assert.deepEqual([s.events, s.reviews.length], [1, 1])
})

test('acknowledging and handling at the same moment never lock each other out', async () => {
  for (let i = 0; i < 8; i++) {
    const r = await send(['luLan'])
    const [a, h] = await Promise.all([ack(r), review(r, 'daGoiGiaDinh', 'doctor')])
    assert.equal(a.status, 200)
    assert.ok([200, 409].includes(h.status), String(h.status))
    assert.equal((await state(r)).alert, h.status === 200 ? 'resolved' : 'acknowledged')
  }
})

test('who may: other team, unknown id → 404 audited; caregiver, admin → 403; audit names no symptom', async () => {
  const r = await send(['khoTho'])
  await ack(r)
  expectError(await review(r, 'daGoiGiaDinh', 'stranger'), 404, 'NOT_FOUND')
  expectError(await review({ id: randomUUID() }, 'daGoiGiaDinh'), 404, 'NOT_FOUND')
  for (const key of ['mom', 'admin']) expectError(await review(r, 'daGoiGiaDinh', key), 403, 'SCOPE_DENIED', key)
  await review(r, 'daGoiGiaDinh')
  const trail = await q("SELECT * FROM audit_events WHERE action = 'symptom.review' AND target_id = $1 ORDER BY at", [
    r.id,
  ])
  assert.deepEqual(
    trail.map((a) => [a.outcome, a.reason]),
    [
      ['denied', null],
      ['ok', 'outcome:daGoiGiaDinh'],
    ],
  )
  assert.ok(!/khoTho|Khó thở|danger/.test(JSON.stringify(trail)))
})

test('KPI: totals over a period, T as it was when each report came in', async () => {
  const { alertKpi } = require('../../dist/modules/alerts/kpi.js')
  const at = (min) => new Date(Date.UTC(2020, 0, 1, 0, min))
  const { drizzle } = require('drizzle-orm/node-postgres')
  // Inside one transaction that is rolled back: other files expect no policy in force and none of these alerts.
  const client = await owner.$client.connect()
  const own = (text, params) => client.query(text, params)
  const inside = drizzle({ client })
  await own('BEGIN')
  const versions = [
    [9001, 10, at(100)],
    [9002, 30, at(200)],
  ]
  for (const [version, minutes, created] of versions)
    await own(
      `INSERT INTO escalation_policies (version, chain, ack_timeout_min, rota, loaded_by, reason, created_at)
       VALUES ($1, '["team"]', $2, '[]', $3, 'KPI tổng hợp', $4)`,
      [version, minutes, who.doctor.id, created],
    )
  // Received at, minutes to acknowledgement (null = never).
  const cases = [
    [50, 5], // before any policy
    [110, 10], // T 10, exactly in time
    [120, 11], // T 10, late
    [210, 25], // T 30, in time
    [220, null],
  ]
  for (const [received, minutes] of cases) {
    const reportId = await insertReport(async (text, params) => (await own(text, params)).rows, patient)
    await own(
      `INSERT INTO danger_alerts (report_id, patient_id, received_at, status, ack_by, ack_at) VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        reportId,
        patient,
        at(received),
        minutes === null ? 'open' : 'acknowledged',
        minutes === null ? null : who.nurse.id,
        minutes === null ? null : at(received + minutes),
      ],
    )
  }
  // M5-L17b: first hand-over after 30 s and 60 s; one that no provider took does not count.
  for (const [received, sec, took] of [
    [50, 30, 2],
    [50, 90, 1],
    [110, 60, 1],
    [120, 5, 0],
  ])
    await own(
      `INSERT INTO alert_escalations (alert_id, level, target, cause, channel, recipient_count, failed_count, at, seq)
       SELECT id, 1, 'team', 'sent', 'push', $2, 1, $3, 0 FROM danger_alerts WHERE received_at = $1 AND patient_id = $4`,
      [at(received), took, new Date(at(received).getTime() + sec * 1000), patient],
    )
  try {
    assert.deepEqual(await alertKpi(inside, at(0), at(1000)), {
      alerts: 5,
      acknowledged: 4,
      notAcknowledged: 1,
      medianMinutesToAck: 10.5,
      p90MinutesToAck: 20.8,
      withPolicy: 4,
      acknowledgedInTime: 2,
      medianSecondsToFirstSend: 45,
      p90SecondsToFirstSend: 57,
      neverSent: 3,
    })
    assert.deepEqual(await alertKpi(inside, at(5000), at(6000)), {
      alerts: 0,
      acknowledged: 0,
      notAcknowledged: 0,
      medianMinutesToAck: null,
      p90MinutesToAck: null,
      withPolicy: 0,
      acknowledgedInTime: 0,
      medianSecondsToFirstSend: null,
      p90SecondsToFirstSend: null,
      neverSent: 0,
    })
  } finally {
    await own('ROLLBACK')
    client.release()
  }
})
