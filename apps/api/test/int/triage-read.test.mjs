// M5-L7a: review queue, report history, alert summary and alert detail (FR-204, FR-205, FR-1207; D-03, D-17, D-22; HZ-24,
// HZ-54, HZ-56, HZ-70). Reports are sent through the API; receipt times are then set by the owner role. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const {
  alertDetailSchema,
  alertSummarySchema,
  errorEnvelopeSchema,
  symptomQueueSchema,
  symptomReportDetailSchema,
  symptomReportListSchema,
  symptomReportSchema,
} = require('@liver-care/contracts')

const PHONE = '0900000123'
const EMERGENCY = { name: 'Bà Tổng Hợp', relation: 'Bà', phone: '0900000456' }

let app
let url
let db
let owner
let env
let crypto
let tokenService
let team
const p = {}
const who = {}

const q = async (text, params) => (await db.$client.query(text, params)).rows
const own = async (text, params) => (await owner.$client.query(text, params)).rows
const one = async (text, params) => (await q(text, params))[0].id
const call = async (method, path, as, { body, headers } = {}) => {
  const res = await fetch(`${url}/v1${path}`, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${who[as].token}`, ...headers },
    ...(body && { body: JSON.stringify(body) }),
  })
  return { status: res.status, body: await res.json() }
}
const get = async (schema, path, as, headers) => {
  const res = await call('GET', path, as, { headers })
  assert.equal(res.status, 200, `${path} ${JSON.stringify(res.body)}`)
  return schema.parse(res.body)
}
/** Sends a report as a parent, then moves its receipt to `hour` on a fixed day so the order is known. */
const send = async (as, patient, body, hour) => {
  const res = await call('POST', `/patients/${p[patient]}/symptoms`, as, {
    body: { symptoms: [], photoCount: 0, ...body },
    headers: { 'idempotency-key': randomUUID() },
  })
  assert.equal(res.status, 200, JSON.stringify(res.body))
  const report = symptomReportSchema.parse(res.body)
  if (hour !== undefined)
    await own('UPDATE symptom_reports SET received_at = $2 WHERE id = $1', [
      report.id,
      new Date(Date.UTC(2026, 10, 1, hour)),
    ])
  return report.id
}
const alertOf = async (reportId) => (await q('SELECT id FROM danger_alerts WHERE report_id = $1', [reportId]))[0]?.id
const queue = (as, headers) => get(symptomQueueSchema, '/symptom-reports?pageSize=100', as, headers)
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
const caregiver = async (key, name, links) => {
  const id = randomUUID()
  await q("INSERT INTO patient_users (id, name, phone_enc, phone_hmac, status) VALUES ($1, $2, $3, $4, 'active')", [
    id,
    name,
    crypto.encrypt(PHONE, `patient_users.phone_enc:${id}`),
    `h_${randomUUID()}`,
  ])
  for (const [patient, relation, level, status] of links)
    await q(
      "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, $3, 'guardian', $4, $5)",
      [id, p[patient], relation, level, status],
    )
  who[key] = {
    id,
    token: (await db.transaction((tx) => tokenService.startPatientSession(tx, id, new Date()))).accessToken,
  }
}
const patient = async (key, teamId, doctorId = null) => {
  p[key] = randomUUID()
  await q(
    `INSERT INTO patients (id, code, name, dob, sex, diagnosis, team_id, doctor_id, emergency_contact_enc)
     VALUES ($1, $2, $3, '2023-03-15', 'nu', 'Teo đường mật', $4, $5, $6)`,
    [
      p[key],
      `${key}-${randomUUID().slice(0, 8)}`,
      `Bé Tổng Hợp ${key}`,
      teamId,
      doctorId,
      crypto.encrypt(JSON.stringify(EMERGENCY), `patients.emergency_contact_enc:${p[key]}`),
    ],
  )
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB, createDb } = require('../../dist/platform/db.js')
  const { ENV } = require('../../dist/platform/env.js')
  const { FIELD_CRYPTO } = require('../../dist/platform/crypto.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  env = app.get(ENV)
  crypto = app.get(FIELD_CRYPTO)
  owner = createDb(inject('migrationUrl'))
  tokenService = app.get(TokenService)
  team = await one("INSERT INTO care_teams (name) VALUES ('Nhóm (M5-L7a)') RETURNING id")
  const other = await one("INSERT INTO care_teams (name) VALUES ('Nhóm khác (M5-L7a)') RETURNING id")
  await staff('nurse', 'nurse', team)
  await staff('doctor', 'doctor', team)
  await staff('stranger', 'nurse', other)
  await staff('admin', 'admin')
  await patient('An', team, who.doctor.id)
  await patient('Binh', team)
  await patient('Khac', other)
  await caregiver('mom', 'Mẹ Tổng Hợp', [
    ['An', 'Mẹ', 'full', 'active'],
    ['Binh', 'Dì', 'full', 'active'],
    ['Khac', 'Cô', 'full', 'active'],
  ])
  await caregiver('poller', 'Bố Tổng Hợp', [
    ['An', 'Bố', 'full', 'active'],
    ['Binh', 'Bố', 'full', 'active'],
  ])
  await caregiver('grandma', 'Bà Tổng Hợp', [['An', 'Bà', 'view', 'active']])
})
afterAll(async () => {
  await owner?.$client.end()
  await app?.close()
})

test('queue: danger, unclassified, caution, stable; longest wait first; nothing hides an earlier danger (HZ-24)', async () => {
  const dangerLate = await send('mom', 'An', { symptoms: ['khoTho'] }, 5)
  const stable = await send('mom', 'An', { symptoms: ['ngua'] }, 1)
  const caution = await send('mom', 'Binh', { symptoms: ['nonOi'] }, 2)
  const checkIn = await send('mom', 'An', { noSymptoms: true }, 9)
  const dangerEarly = await send('mom', 'Binh', { symptoms: ['lomo'] }, 4)
  const elsewhere = await send('mom', 'Khac', { symptoms: ['khoTho'] }, 0)
  const saved = { NODE_ENV: env.NODE_ENV, SYMPTOM_REPORTING_ENABLED: env.SYMPTOM_REPORTING_ENABLED }
  Object.assign(env, { NODE_ENV: 'production', SYMPTOM_REPORTING_ENABLED: true })
  const unclassified = await send('mom', 'An', { symptoms: ['khoTho'] }, 8).finally(() => Object.assign(env, saved))

  const { data, pagination } = await queue('nurse')
  assert.deepEqual(
    data.map((r) => r.id),
    [dangerEarly, dangerLate, unclassified, caution, stable],
  )
  assert.equal(pagination.totalItems, 5)
  assert.ok(!data.some((r) => [checkIn, elsewhere].includes(r.id)))
  assert.deepEqual(
    data.map((r) => r.alertId !== null),
    [true, true, false, false, false],
  )
  assert.deepEqual(
    (await queue('stranger')).data.map((r) => r.id),
    [elsewhere],
  )

  const summary = await get(alertSummarySchema, '/alerts/summary', 'nurse')
  assert.deepEqual([summary.open, summary.unclassifiedReports, summary.cautionReports], [2, 1, 1])
  assert.equal(summary.open, data.filter((r) => r.severity === 'danger').length)
  assert.ok(
    data.every((r) => ['Mẹ', 'Dì'].includes(r.reportedBy)),
    'staff see who sent it',
  )

  // A danger alert somebody took goes below the ones nobody took, whatever their age.
  await call('POST', `/alerts/${await alertOf(dangerEarly)}/ack`, 'nurse')
  const after = (await queue('nurse')).data.map((r) => r.id)
  assert.deepEqual(after.slice(0, 3), [dangerLate, dangerEarly, unclassified])
  const pages = []
  for (const page of [1, 2, 3])
    pages.push(...(await get(symptomQueueSchema, `/symptom-reports?pageSize=2&page=${page}`, 'nurse')).data)
  assert.deepEqual(
    pages.map((r) => r.id),
    after,
  )
  assert.equal((await get(alertSummarySchema, '/alerts/summary', 'stranger')).unclassifiedReports, 0)
})

test('queue and summary are for staff; polling is audited once in a while, opening always', async () => {
  for (const path of ['/symptom-reports', '/alerts/summary'])
    for (const key of ['mom', 'admin']) expectError(await call('GET', path, key), 403, 'SCOPE_DENIED', `${key} ${path}`)
  const views = async () =>
    (
      await q("SELECT count(*)::int n FROM audit_events WHERE action = 'symptom.queue' AND actor_id = $1", [
        who.doctor.id,
      ])
    )[0].n
  for (let i = 0; i < 3; i++) await queue('doctor', { 'x-activity': 'passive' })
  assert.equal(await views(), 1)
  await queue('doctor')
  assert.equal(await views(), 2)
})

test('history: every report of the record, check-ins too, newest first, for staff and linked caregivers (FR-204)', async () => {
  const path = `/patients/${p.An}/symptoms?pageSize=100`
  for (const key of ['nurse', 'mom', 'grandma']) {
    const { data } = await get(symptomReportListSchema, path, key)
    const times = data.map((r) => r.receivedAt)
    assert.deepEqual(times, [...times].sort().reverse(), key)
    assert.ok(
      data.some((r) => r.noSymptoms),
      key,
    )
    assert.ok(
      data.every((r) => r.patientId === p.An),
      key,
    )
    assert.ok(
      data.every((r) => (r.reportedBy !== null) === (key === 'nurse')),
      `${key}: who sent it is for staff`,
    )
  }
  expectError(await call('GET', path, 'stranger'), 404, 'NOT_FOUND')
  expectError(await call('GET', path, 'admin'), 403, 'SCOPE_DENIED')
  expectError(await call('GET', `${path}&from=x`, 'nurse'), 400, 'VALIDATION_FAILED')
})

test('family polling: one audit line per record in a while, also for the second child; opening always (M5-R1b)', async () => {
  const views = async () =>
    q(
      "SELECT action, patient_id FROM audit_events WHERE actor_id = $1 AND action IN ('symptom.list', 'record.list') ORDER BY action, patient_id",
      [who.poller.id],
    )
  const passive = { 'x-activity': 'passive' }
  const round = async (headers) => {
    for (const path of ['/me/records', `/patients/${p.An}/symptoms`, `/patients/${p.Binh}/symptoms`])
      assert.equal((await call('GET', path, 'poller', { headers })).status, 200, path)
  }
  for (let i = 0; i < 3; i++) await round(passive)
  const first = await views()
  assert.equal(first.length, 3)
  assert.deepEqual(first.flatMap((r) => r.patient_id ?? []).sort(), [p.An, p.Binh].sort())
  await round()
  assert.equal((await views()).length, 6)
})

test('the family sees taken and handled as two different things, and nothing for merely opened', async () => {
  const id = await send('mom', 'An', { symptoms: ['xuatHuyet'] })
  const seen = async () => {
    const { data } = await get(symptomReportListSchema, `/patients/${p.An}/symptoms?pageSize=100`, 'mom')
    const r = data.find((x) => x.id === id)
    return [r.acknowledgedAt, r.handledAt]
  }
  const alert = await alertOf(id)
  assert.equal((await call('GET', `/alerts/${alert}`, 'nurse')).status, 200)
  assert.deepEqual(await seen(), [null, null])
  const acked = await call('POST', `/alerts/${alert}/ack`, 'nurse')
  assert.deepEqual(await seen(), [acked.body.acknowledgement.at, null])
})

test('detail: report, who sent it, contacts, responsible doctor, the other open reports; audited, polling too', async () => {
  const id = await send('mom', 'An', { symptoms: ['luLan'], note: 'Ghi chú tổng hợp' })
  const alert = await alertOf(id)
  const d = await get(alertDetailSchema, `/alerts/${alert}`, 'nurse', { 'x-activity': 'passive' })
  assert.deepEqual([d.report.id, d.report.note, d.report.reasons], [id, 'Ghi chú tổng hợp', ['Lú lẫn']])
  assert.deepEqual([d.patient.fullName, d.patient.dateOfBirth], ['Bé Tổng Hợp An', '2023-03-15'])
  assert.deepEqual(d.reporter, { name: 'Mẹ Tổng Hợp', relation: 'Mẹ', phone: PHONE, stillLinked: true })
  assert.equal(d.contactsUnreadable, false)
  assert.deepEqual([d.emergencyContact, d.doctorName], [EMERGENCY, 'NV doctor'])
  assert.deepEqual([d.escalations, d.reviews], [[], []])
  const waiting = await q(
    "SELECT id FROM symptom_reports WHERE patient_id = $1 AND status = 'new' AND NOT no_symptoms AND id <> $2 ORDER BY received_at",
    [p.An, id],
  )
  assert.deepEqual(d.otherReports.map((r) => r.id).sort(), waiting.map((r) => r.id).sort())
  assert.equal(d.otherReportsTotal, waiting.length)
  assert.equal(d.otherReports[0].severity, 'danger')
  const trail = await q("SELECT * FROM audit_events WHERE action = 'alert.read' AND target_id = $1", [alert])
  assert.deepEqual([trail.length, trail[0].outcome, trail[0].patient_id], [1, 'ok', p.An])
  assert.ok(!JSON.stringify(trail).includes(PHONE) && !JSON.stringify(trail).includes(EMERGENCY.phone))
})

test('a report without an alert opens too, with the numbers to call (HZ-70)', async () => {
  const id = await send('mom', 'An', { symptoms: ['nonOi'] })
  const d = await get(symptomReportDetailSchema, `/symptom-reports/${id}`, 'nurse')
  assert.deepEqual([d.report.severity, d.reporter.phone, d.emergencyContact.phone], ['caution', PHONE, EMERGENCY.phone])
  expectError(await call('GET', `/symptom-reports/${id}`, 'stranger'), 404, 'NOT_FOUND')
  for (const key of ['mom', 'admin'])
    expectError(await call('GET', `/symptom-reports/${id}`, key), 403, 'SCOPE_DENIED', key)
  const trail = await q(
    "SELECT outcome FROM audit_events WHERE action = 'symptom.read' AND target_id = $1 ORDER BY at",
    [id],
  )
  assert.deepEqual(
    trail.map((a) => a.outcome),
    ['ok', 'denied'],
  )
})

test('break-glass: sees and opens the report while the grant lasts, nothing after it (FR-1007)', async () => {
  await staff('visitor', 'doctor')
  const id = await send('mom', 'An', { symptoms: ['khoTho'] })
  const sees = async () => [
    (await queue('visitor')).data.some((r) => r.id === id),
    (await call('GET', `/symptom-reports/${id}`, 'visitor')).status,
    (await call('GET', `/alerts/${await alertOf(id)}`, 'visitor')).status,
  ]
  assert.deepEqual(await sees(), [false, 404, 404])
  await q(
    "INSERT INTO access_grants (staff_id, patient_id, kind, reason, expires_at) VALUES ($1, $2, 'breakGlass', 'Cấp cứu ngoài giờ, cần xem hồ sơ', now() + interval '1 hour')",
    [who.visitor.id, p.An],
  )
  assert.deepEqual(await sees(), [true, 200, 200])
  await q("UPDATE access_grants SET expires_at = now() - interval '1 second' WHERE staff_id = $1", [who.visitor.id])
  assert.deepEqual(await sees(), [false, 404, 404])
})

test('detail out of scope: other team → 404 and audited; caregiver, admin → 403; unknown id → 404', async () => {
  const alert = await alertOf(await send('mom', 'An', { symptoms: ['khoTho'] }))
  expectError(await call('GET', `/alerts/${alert}`, 'stranger'), 404, 'NOT_FOUND')
  const denied = await q(
    "SELECT 1 FROM audit_events WHERE action = 'alert.read' AND outcome = 'denied' AND target_id = $1",
    [alert],
  )
  assert.equal(denied.length, 1)
  for (const key of ['mom', 'admin']) expectError(await call('GET', `/alerts/${alert}`, key), 403, 'SCOPE_DENIED', key)
  expectError(await call('GET', `/alerts/${randomUUID()}`, 'nurse'), 404, 'NOT_FOUND')
})

test('a phone number that cannot be read does not close the door: the rest of the detail still opens (HZ-56)', async () => {
  await patient('Hong', team)
  await caregiver('dad', 'Cha Tổng Hợp', [['Hong', 'Cha', 'full', 'active']])
  const alert = await alertOf(await send('dad', 'Hong', { symptoms: ['khoTho'] }))
  await q("UPDATE patients SET emergency_contact_enc = 'v1.hong.hong' WHERE id = $1", [p.Hong])
  await q("UPDATE patient_users SET phone_enc = 'v1.hong.hong' WHERE id = $1", [who.dad.id])
  await q("UPDATE patient_links SET status = 'revoked' WHERE user_id = $1", [who.dad.id])
  const d = await get(alertDetailSchema, `/alerts/${alert}`, 'nurse')
  assert.deepEqual(d.reporter, { name: 'Cha Tổng Hợp', relation: 'Cha', phone: null, stillLinked: false })
  assert.deepEqual([d.emergencyContact, d.doctorName, d.contactsUnreadable], [null, null, true])
  // One database for every file: an unreadable contact anywhere blocks the sibling count of labs-review (D26).
  await q('UPDATE patients SET emergency_contact_enc = NULL WHERE id = $1', [p.Hong])
})
