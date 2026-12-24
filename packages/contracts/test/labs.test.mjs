// M3.2: boundary rules of the document, extraction, lab-result contracts and the M3 events. Synthetic values only.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  documentScannedEvent,
  documentUploadedEvent,
  labApprovedEvent,
  labExtractedEvent,
  labExtractRequestedEvent,
} from '../src/events/index.ts'
import {
  aiStatusSchema,
  errorCodeSchema,
  extractionResultSchema,
  labUnitSchema,
  MAX_UPLOAD_BYTES,
  manualLabEntryBodySchema,
  reviewDecisionBodySchema,
  scanStatusSchema,
  uploadUrlBodySchema,
} from '../src/index.ts'

const PATIENT = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f'
const DOC = '3e4f5a6b-7c8d-4e9f-8a0b-1c2d3e4f5a6b'
const VALUE = '4f5a6b7c-8d9e-4f0a-9b1c-2d3e4f5a6b7c'
const upload = { patientId: PATIENT, kind: 'xetNghiem', mime: 'application/pdf', size: 1024 }

test('upload-url: only jpeg, png, webp and pdf — GIF and anything else refused (FR-1101)', () => {
  for (const mime of ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
    assert.ok(uploadUrlBodySchema.safeParse({ ...upload, mime }).success, mime)
  for (const mime of ['image/gif', 'image/heic', 'text/html', 'application/octet-stream', ''])
    assert.ok(!uploadUrlBodySchema.safeParse({ ...upload, mime }).success, mime)
})

test('upload-url: 20 MB exactly passes, 20 MB + 1 byte and empty files fail', () => {
  assert.equal(MAX_UPLOAD_BYTES, 20 * 1024 * 1024)
  assert.ok(uploadUrlBodySchema.safeParse({ ...upload, size: MAX_UPLOAD_BYTES }).success)
  assert.ok(!uploadUrlBodySchema.safeParse({ ...upload, size: MAX_UPLOAD_BYTES + 1 }).success)
  assert.ok(!uploadUrlBodySchema.safeParse({ ...upload, size: 0 }).success)
  assert.ok(!uploadUrlBodySchema.safeParse({ ...upload, objectKey: 'other/key' }).success, 'no client object key')
})

test('scanStatus and ai states are exactly SRS 4.1c', () => {
  assert.deepEqual(scanStatusSchema.options, ['pending', 'clean', 'infected', 'failed'])
  assert.deepEqual(aiStatusSchema.options, ['none', 'reading', 'extracted', 'approved', 'rejected', 'failed'])
  assert.ok(errorCodeSchema.options.includes('IDENTITY_MISMATCH'))
})

test('unit enum: FR-409 printed alternatives and an explicit dimensionless unit; no empty or free text', () => {
  for (const unit of ['µmol/L', 'mg/dL', 'g/L', 'g/dL', 'none']) assert.ok(labUnitSchema.safeParse(unit).success, unit)
  for (const unit of ['', 'μmol/L', 'mg/dl', 'umol/L', 'IU']) assert.ok(!labUnitSchema.safeParse(unit).success, unit)
})

test('extraction: M1 output still parses and every missing FR-402 field becomes null, never guessed', () => {
  const lab = { key: 'alt', value: null, text: null, unit: 'U/L', sourceText: 'ALT ▒▒ U/L', confidence: 0.3 }
  const out = extractionResultSchema.parse({ labs: [lab] })
  assert.deepEqual(out.labs[0], { ...lab, ref: null, flag: null, page: null })
  for (const k of ['findings', 'identity', 'sheetDate', 'quality', 'adapterVersion']) assert.equal(out[k], null, k)
  const full = {
    labs: [{ ...lab, value: 40, ref: '(0 - 40)', flag: 'high', page: 0 }],
    findings: null,
    identity: {
      name: 'NGUYEN VAN A',
      dob: '2024-01-02',
      birthYear: null,
      code: null,
      sourceText: 'Họ tên: NGUYEN VAN A',
    },
    sheetDate: '2026-12-01',
    quality: 'ok',
    adapterVersion: 'mock-1',
  }
  assert.ok(extractionResultSchema.safeParse(full).success)
  assert.ok(!extractionResultSchema.safeParse({ ...full, diagnosis: 'viêm gan' }).success, 'no diagnosis (FR-403)')
  assert.ok(!extractionResultSchema.safeParse({ ...full, sheetDate: '01/12/2026' }).success)
  assert.ok(!extractionResultSchema.safeParse({ ...full, labs: [{ ...lab, page: -1 }] }).success)
})

test('review decision: approving needs the printed unit and a confirmed sampledAt; rejecting does not', () => {
  const ok = { version: 1, sampledAt: '2026-12-01', decisions: [{ valueId: VALUE, action: 'approve', unit: 'mg/dL' }] }
  assert.ok(reviewDecisionBodySchema.safeParse(ok).success)
  assert.ok(!reviewDecisionBodySchema.safeParse({ ...ok, decisions: [{ valueId: VALUE, action: 'approve' }] }).success)
  assert.ok(reviewDecisionBodySchema.safeParse({ ...ok, decisions: [{ valueId: VALUE, action: 'reject' }] }).success)
  const { sampledAt, ...noDate } = ok
  assert.ok(sampledAt && !reviewDecisionBodySchema.safeParse(noDate).success)
  const { version, ...noVersion } = ok
  assert.ok(version && !reviewDecisionBodySchema.safeParse(noVersion).success)
})

test('manual entry: unit and sampledAt required; 0, negative and NaN refused; smallest positive passes', () => {
  const ok = { code: 'bilirubin', value: 1.2, unit: 'mg/dL', sampledAt: '2026-12-01', dialysis: false }
  assert.ok(manualLabEntryBodySchema.safeParse(ok).success)
  assert.ok(manualLabEntryBodySchema.safeParse({ ...ok, value: Number.MIN_VALUE }).success)
  for (const value of [0, -1, Number.NaN, Number.POSITIVE_INFINITY])
    assert.ok(!manualLabEntryBodySchema.safeParse({ ...ok, value }).success, String(value))
  for (const k of ['unit', 'sampledAt']) {
    const { [k]: _, ...rest } = ok
    assert.ok(!manualLabEntryBodySchema.safeParse(rest).success, k)
  }
})

test('M3 events parse with ids-only payloads; other types or states are refused', () => {
  const env = {
    id: '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d',
    occurredAt: '2026-12-24T00:00:00.000Z',
    aggregateId: DOC,
    aggregateVersion: 1,
    patientId: PATIENT,
    actor: { kind: 'system' },
    correlationId: 'c-1',
  }
  const cases = [
    [documentUploadedEvent, 'document.uploaded.v1', { documentId: DOC }],
    [documentScannedEvent, 'document.scanned.v1', { documentId: DOC, scanStatus: 'clean' }],
    [labExtractRequestedEvent, 'lab.extractRequested.v1', { documentId: DOC }],
    [labExtractedEvent, 'lab.extracted.v1', { documentId: DOC }],
    [labApprovedEvent, 'lab.approved.v1', { labResultIds: [VALUE], documentId: null }],
  ]
  for (const [schema, type, payload] of cases) {
    assert.ok(schema.safeParse({ ...env, type, version: 1, payload }).success, type)
    assert.ok(!schema.safeParse({ ...env, type: `${type}x`, version: 1, payload }).success, `${type} type`)
  }
  const scanned = { ...env, type: 'document.scanned.v1', version: 1 }
  assert.ok(
    !documentScannedEvent.safeParse({ ...scanned, payload: { documentId: DOC, scanStatus: 'pending' } }).success,
  )
  assert.ok(
    !labApprovedEvent.safeParse({
      ...env,
      type: 'lab.approved.v1',
      version: 1,
      payload: { labResultIds: [], documentId: null },
    }).success,
  )
})
