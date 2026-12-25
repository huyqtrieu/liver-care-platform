// M5-L1: symptom report, danger alert and event contracts (FR-201, FR-204, FR-205, FR-209, FR-1207).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { alertEscalatedEvent, alertRaisedEvent, symptomReviewedEvent } from '../src/events/index.ts'
import {
  alertDetailSchema,
  alertListItemSchema,
  alertListQuerySchema,
  createSymptomReportBodySchema,
  symptomReportSchema,
  symptomReviewBodySchema,
} from '../src/index.ts'

const ALERT = '80000000-0000-4000-8000-000000000001'
const REPORT = '40000000-0000-4000-8000-000000000001'
const PATIENT = '10000000-0000-4000-8000-000000000001'
const AT = '2027-01-05T02:00:00.000Z'
const ok = (schema, value) => schema.safeParse(value).success

const report = {
  id: REPORT,
  patientId: PATIENT,
  at: AT,
  symptoms: ['khoTho'],
  photoCount: 0,
  status: 'new',
  receivedAt: AT,
  severity: 'danger',
  reasons: ['Khó thở'],
  callNow: false,
  rulesetVersion: 'tam-1',
  acknowledgedAt: null,
  handledAt: null,
  reportedBy: 'Mẹ',
}
const alert = {
  id: ALERT,
  reportId: REPORT,
  patientId: PATIENT,
  status: 'open',
  level: 1,
  receivedAt: AT,
  reportedAt: null,
  escalateAt: null,
  overdue: false,
  exhausted: false,
  acknowledgement: null,
  version: 1,
}

test('SRS 5.2 payloads: the mobile bodies pass or fail as written there, without `at`', () => {
  const body = { symptoms: [], photoCount: 0 }
  assert.ok(ok(createSymptomReportBodySchema, { ...body, noSymptoms: true }))
  assert.ok(ok(createSymptomReportBodySchema, { ...body, stoolColor: 2 }))
  assert.ok(ok(createSymptomReportBodySchema, { ...body, urine: 'ratIt' }))
  assert.equal(ok(createSymptomReportBodySchema, { ...body, noSymptoms: true, symptoms: ['sot'] }), false)
  assert.equal(ok(createSymptomReportBodySchema, { ...body, noSymptoms: true, stoolColor: 2 }), false)
  assert.equal(ok(createSymptomReportBodySchema, body), false)
})

test('report body takes the device time and still refuses unknown keys', () => {
  const body = { symptoms: ['khoTho'], photoCount: 0, at: AT }
  assert.ok(ok(createSymptomReportBodySchema, body))
  assert.equal(ok(createSymptomReportBodySchema, { ...body, at: 'hôm qua' }), false)
  assert.equal(ok(createSymptomReportBodySchema, { ...body, severity: 'stable' }), false)
})

test('a report without a ruleset has severity null, which is not the same as a missing severity (HZ-70)', () => {
  assert.ok(ok(symptomReportSchema, report))
  assert.ok(ok(symptomReportSchema, { ...report, severity: null, reasons: [], rulesetVersion: null }))
  const { severity, ...without } = report
  assert.equal(ok(symptomReportSchema, without), false, severity)
})

test('review outcome is one of the three known ones', () => {
  assert.ok(ok(symptomReviewBodySchema, {}))
  assert.ok(ok(symptomReviewBodySchema, { outcome: 'khongLienLacDuoc' }))
  assert.equal(ok(symptomReviewBodySchema, { outcome: 'daXem' }), false)
  assert.equal(ok(symptomReviewBodySchema, { note: 'x' }), false)
})

test('alert list row and detail parse; the detail may lack every contact', () => {
  assert.ok(ok(alertListItemSchema, { ...alert, patient: { id: PATIENT, code: 'GN-0001', displayName: 'GN-0001' } }))
  const detail = {
    ...alert,
    patient: { id: PATIENT, code: 'GN-0001', fullName: 'Bé Mẫu', dateOfBirth: '2024-03-01' },
    report,
    alertId: null,
    otherReports: [],
    otherReportsTotal: 0,
    contactsUnreadable: false,
    reporter: null,
    emergencyContact: null,
    doctorName: null,
    sends: [],
    escalations: [{ level: 2, target: 'onDuty', cause: 'timeout', recipientCount: 0, at: AT }],
    reviews: [{ by: 'ĐD Mẫu', at: AT, outcome: 'khongLienLacDuoc' }],
  }
  assert.ok(ok(alertDetailSchema, detail))
  assert.ok(
    ok(alertDetailSchema, { ...detail, reporter: { name: 'Mẹ Mẫu', relation: null, phone: null, stillLinked: false } }),
  )
})

test('alert list query is strict', () => {
  assert.ok(ok(alertListQuerySchema, { status: 'open', page: '2' }))
  assert.equal(ok(alertListQuerySchema, { patientId: PATIENT }), false)
  assert.equal(ok(alertListQuerySchema, { status: 'closed' }), false)
})

test('events carry ids and the level only', () => {
  const envelope = {
    id: '70000000-0000-4000-8000-000000000001',
    version: 1,
    occurredAt: AT,
    aggregateId: ALERT,
    aggregateVersion: 1,
    actor: { kind: 'system' },
    correlationId: 'c-1',
  }
  const cases = [
    [alertRaisedEvent, 'alert.raised.v1', { alertId: ALERT, level: 1 }],
    [alertEscalatedEvent, 'alert.escalated.v1', { alertId: ALERT, level: 2, escalationId: REPORT }],
    [symptomReviewedEvent, 'symptom.reviewed.v1', { reportId: REPORT }],
  ]
  for (const [schema, type, payload] of cases) {
    assert.ok(ok(schema, { ...envelope, type, payload }), type)
    assert.equal(ok(schema, { ...envelope, type, payload: { ...payload, reasons: ['Khó thở'] } }), false, type)
  }
})
