// M3.14: manual lab entry form rules (FR-408, FR-409; HZ-05, HZ-07, HZ-20). Synthetic dates only.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  checkLabEntry,
  dialysisAsked,
  type LabEntryDraft,
  labApproveState,
  labEntryServerErrors,
  parseSampledAt,
} from './labEntry.ts'
import { labUnitOptions } from './labUnits.ts'

const NOW = new Date('2026-12-24T05:00:00Z')
const CHILD = '2020-01-15'
const draft = (over: Partial<LabEntryDraft> = {}): LabEntryDraft => ({
  code: 'bilirubin',
  value: '1,2',
  unit: 'mg/dL',
  sampledAt: '20/12/2026',
  outOfRangeConfirmed: false,
  ...over,
})

test('unit options: catalogue unit plus the FR-409 conversion only', () => {
  assert.deepEqual(labUnitOptions('bilirubin'), ['µmol/L', 'mg/dL'])
  assert.deepEqual(labUnitOptions('creatinine'), ['µmol/L', 'mg/dL'])
  assert.deepEqual(labUnitOptions('albumin'), ['g/L', 'g/dL'])
  assert.deepEqual(labUnitOptions('ast'), ['U/L'])
  assert.deepEqual(labUnitOptions('inr'), ['none'])
})

test('an empty form names every required field; unit and date are never filled in (HZ-05, HZ-04)', () => {
  const c = checkLabEntry({ value: '', sampledAt: '', outOfRangeConfirmed: false }, CHILD, { now: NOW })
  assert.deepEqual(Object.keys(c.errors).sort(), ['code', 'sampledAt', 'unit', 'value'])
  assert.equal(c.body, undefined)
  const noUnit = checkLabEntry(draft({ unit: undefined }), CHILD, { now: NOW })
  assert.deepEqual(Object.keys(noUnit.errors), ['unit'])
  assert.equal(noUnit.preview, undefined)
})

test('a unit that does not fit the key is refused', () => {
  assert.ok(checkLabEntry(draft({ code: 'ast', unit: 'mg/dL' }), CHILD, { now: NOW }).errors.unit)
})

test('value: 0, negative and text refused; the smallest positive passes; comma decimals read', () => {
  for (const value of ['0', '-1', 'abc', ' '])
    assert.ok(checkLabEntry(draft({ value }), CHILD, { now: NOW }).errors.value)
  assert.equal(checkLabEntry(draft({ value: '0,001' }), CHILD, { now: NOW }).body?.value, 0.001)
})

test('preview converts mg/dL to the stored unit (FR-409) and the body is the contract shape', () => {
  const c = checkLabEntry(draft(), CHILD, { now: NOW })
  assert.ok(c.preview && Math.abs(c.preview.value - 20.52) < 1e-9)
  assert.equal(c.preview.unit, 'µmol/L')
  assert.deepEqual(c.body, { code: 'bilirubin', value: 1.2, unit: 'mg/dL', sampledAt: '2026-12-20' })
})

test('sampled date: dd/mm/yyyy, real days only, today passes and tomorrow does not', () => {
  assert.equal(parseSampledAt('24/12/2026', '2026-12-24'), '2026-12-24')
  assert.equal(parseSampledAt('25/12/2026', '2026-12-24'), undefined)
  assert.equal(parseSampledAt('31/02/2026', '2026-12-24'), undefined)
  assert.equal(parseSampledAt('2026-12-20', '2026-12-24'), undefined)
  assert.equal(parseSampledAt('1/2/2025', '2026-12-24'), '2025-02-01')
})

test('dialysis asked for creatinine from 12 years on the sample date, the same split as the api (HZ-20)', () => {
  assert.equal(dialysisAsked('creatinine', '2012-06-01', '2024-05-31'), false)
  assert.equal(dialysisAsked('creatinine', '2012-06-01', '2024-06-01'), true)
  assert.equal(dialysisAsked('bilirubin', '2000-01-01', '2024-06-01'), false)
  const cre = draft({ code: 'creatinine', unit: 'µmol/L', value: '80', sampledAt: '01/06/2024' })
  const asked = checkLabEntry(cre, '2012-06-01', { now: NOW })
  assert.equal(asked.dialysisAsked, true)
  assert.ok(asked.errors.dialysis)
  assert.equal(checkLabEntry({ ...cre, dialysis: false }, '2012-06-01', { now: NOW }).body?.dialysis, false)
  const child = checkLabEntry({ ...cre, dialysis: true }, CHILD, { now: NOW })
  assert.equal(child.dialysisAsked, false)
  assert.equal(child.body && 'dialysis' in child.body, false)
})

test('out of range: confirmation asked by the range table or by the server, then sent', () => {
  const ranges = { bilirubin: { max: 20 } }
  const flagged = checkLabEntry(draft(), CHILD, { now: NOW, ranges })
  assert.equal(flagged.confirmAsked, true)
  assert.ok(flagged.errors.outOfRangeConfirmed)
  assert.equal(checkLabEntry(draft({ value: '1' }), CHILD, { now: NOW, ranges }).confirmAsked, false)
  const confirmed = checkLabEntry(draft({ outOfRangeConfirmed: true }), CHILD, { now: NOW, ranges })
  assert.equal(confirmed.body?.outOfRangeConfirmed, true)
  assert.equal(checkLabEntry(draft(), CHILD, { now: NOW }).confirmAsked, false)
  assert.equal(checkLabEntry(draft(), CHILD, { now: NOW, serverAskedConfirm: true }).confirmAsked, true)
})

test('400 details land on their field; an unknown path is reported as other', () => {
  assert.deepEqual(Object.keys(labEntryServerErrors(['unit:unit', 'dialysis:required']).errors), ['unit', 'dialysis'])
  assert.equal(labEntryServerErrors(['outOfRangeConfirmed:outOfRange']).other, false)
  assert.equal(labEntryServerErrors(['documentId:documentId']).other, true)
  assert.equal(labEntryServerErrors([]).other, true)
})

test('approve: only pending, never by the person who entered it, not before who-am-I is known (D23)', () => {
  const row = { status: 'pending', enteredBy: 'u1' } as const
  assert.deepEqual(labApproveState(row, 'u2'), { canApprove: true })
  assert.deepEqual(labApproveState(row, 'u1'), { canApprove: false, reason: 'Người nhập không tự duyệt' })
  assert.equal(labApproveState(row, undefined).canApprove, false)
  assert.equal(labApproveState({ ...row, status: 'approved' }, 'u2').canApprove, false)
})
