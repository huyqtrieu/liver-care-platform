// Entity ids are UUIDs (BR-1, M1-L1a); run from source via tsx, no build needed.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  idSchema,
  patientDetailSchema,
  patientParamsSchema,
  symptomReportParamsSchema,
  symptomReportSchema,
} from '../src/index.ts'

const PATIENT = '10000000-0000-4000-8000-000000000001'
const TEAM = '20000000-0000-4000-8000-000000000001'
const DOCTOR = '30000000-0000-4000-8000-000000000001'
const REPORT = '40000000-0000-4000-8000-000000000001'

test('patientParamsSchema rejects non-UUID, wrong variant and wrong version ids', () => {
  for (const id of ['p1', '11111111-1111-1111-1111-111111111111', '00000000-0000-0111-8111-000000000001']) {
    assert.equal(patientParamsSchema.safeParse({ id }).success, false, id)
  }
})

test('patientParamsSchema accepts a v4 UUID', () => {
  assert.ok(patientParamsSchema.safeParse({ id: PATIENT }).success)
  assert.ok(idSchema.safeParse(TEAM).success)
})

const detail = {
  id: PATIENT,
  code: 'GN-0001',
  name: 'Bệnh nhân Mẫu',
  dob: '2025-01-01',
  sex: 'nam',
  bloodGroup: null,
  diagnosis: 'Teo mật bẩm sinh',
  teamId: TEAM,
  hospitalCode: null,
  doctorId: DOCTOR,
  transplantedAt: null,
  address: null,
  insuranceNo: null,
  kasaiDate: null,
  weightKg: null,
  heightCm: null,
  growthZ: null,
  caregiver: null,
  emergencyContact: null,
  version: 1,
}

test('patientDetailSchema takes UUID ids and a null doctor, rejects a non-UUID team', () => {
  assert.ok(patientDetailSchema.safeParse(detail).success)
  assert.ok(patientDetailSchema.safeParse({ ...detail, doctorId: null }).success)
  assert.equal(patientDetailSchema.safeParse({ ...detail, teamId: 'team-kids' }).success, false)
})

const report = {
  id: REPORT,
  patientId: PATIENT,
  at: '2026-12-22T08:00:00.000Z',
  symptoms: [],
  noSymptoms: true,
  photoCount: 0,
  status: 'new',
  receivedAt: '2026-01-01T00:00:00.000Z',
  severity: 'stable',
  reasons: [],
  callNow: false,
  rulesetVersion: 'tam-1',
  acknowledgedAt: null,
  handledAt: null,
  reportedBy: null,
}

test('symptom report ids are UUIDs', () => {
  assert.ok(symptomReportParamsSchema.safeParse({ id: PATIENT }).success)
  assert.equal(symptomReportParamsSchema.safeParse({ id: 'p1' }).success, false)
  assert.ok(symptomReportSchema.safeParse(report).success)
  assert.equal(symptomReportSchema.safeParse({ ...report, id: 'r1' }).success, false)
  assert.equal(symptomReportSchema.safeParse({ ...report, patientId: 'p1' }).success, false)
})
