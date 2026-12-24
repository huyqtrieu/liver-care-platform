// M3.11 / FR-404, FR-409: per-value decisions of an AI read — on-sheet unit picked by the reviewer (never guessed),
// out-of-range confirmation with a filled D5 table (the shipped table is empty — OQ-025), `dialysis` for MELD-group
// creatinine (HZ-05, HZ-20), each decision naming one undecided value of the read once.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'vitest'

const require = createRequire(import.meta.url)
const { reviewEntries } = require('../dist/modules/labs/lab-results.service.js')

const ADULT = '2000-01-01'
const CHILD = '2024-01-01'
const VALUES = [
  { id: 'v-bili', key: 'bilirubin', value: 2, decision: 'pending' },
  { id: 'v-cre', key: 'creatinine', value: 1, decision: 'pending' },
  { id: 'v-text', key: 'hbsag', value: null, decision: 'pending' },
  { id: 'v-done', key: 'alt', value: 40, decision: 'approved' },
]
const body = (...decisions) => ({ version: 1, sampledAt: '2026-12-01', decisions })
const failure = (fn) => {
  try {
    fn()
  } catch (e) {
    return { status: e.getStatus(), ...e.getResponse() }
  }
  assert.fail('expected an error')
}

test('approve normalizes with the reviewer unit; reject yields nothing', () => {
  assert.deepEqual(
    reviewEntries(
      body({ valueId: 'v-bili', action: 'approve', unit: 'mg/dL' }, { valueId: 'v-cre', action: 'reject' }),
      VALUES,
      CHILD,
    ),
    [{ valueId: 'v-bili', code: 'bilirubin', value: 34.2, unit: 'µmol/L', dialysis: null }],
  )
})

test('missing or unfitting unit, a non-numeric value → 400 at the decision path', () => {
  for (const [d, path] of [
    [{ valueId: 'v-bili', action: 'approve' }, 'decisions.0.unit'],
    [{ valueId: 'v-bili', action: 'approve', unit: 'U/L' }, 'decisions.0.unit'],
    [{ valueId: 'v-text', action: 'approve', unit: 'none' }, 'decisions.0.action'],
  ]) {
    const err = failure(() => reviewEntries(body(d), VALUES, CHILD))
    assert.deepEqual([err.status, err.code, err.details[0].path], [400, 'VALIDATION_FAILED', path])
  }
})

test('unknown or repeated value → 400; an already decided value → 409 INVALID_TRANSITION', () => {
  const unknown = failure(() => reviewEntries(body({ valueId: 'nope', action: 'reject' }), VALUES, CHILD))
  assert.equal(unknown.details[0].path, 'decisions.0.valueId')
  const twice = failure(() =>
    reviewEntries(body({ valueId: 'v-cre', action: 'reject' }, { valueId: 'v-cre', action: 'reject' }), VALUES, CHILD),
  )
  assert.equal(twice.details[0].path, 'decisions.1.valueId')
  const done = failure(() => reviewEntries(body({ valueId: 'v-done', action: 'reject' }), VALUES, CHILD))
  assert.deepEqual([done.status, done.code], [409, 'INVALID_TRANSITION'])
})

test('D5 out of range: refused without the confirmation flag, approved with it; empty table needs no flag', () => {
  const ranges = { bilirubin: { max: 30 } }
  const d = { valueId: 'v-bili', action: 'approve', unit: 'mg/dL' }
  assert.equal(reviewEntries(body(d), VALUES, CHILD)[0].value, 34.2)
  const err = failure(() => reviewEntries(body(d), VALUES, CHILD, ranges))
  assert.deepEqual([err.status, err.details[0].path], [400, 'decisions.0.outOfRangeConfirmed'])
  assert.equal(reviewEntries(body({ ...d, outOfRangeConfirmed: true }), VALUES, CHILD, ranges)[0].value, 34.2)
})

test('MELD-group creatinine needs dialysis (HZ-20); PELD group does not ask', () => {
  const d = { valueId: 'v-cre', action: 'approve', unit: 'mg/dL' }
  assert.equal(failure(() => reviewEntries(body(d), VALUES, ADULT)).details[0].path, 'decisions.0.dialysis')
  assert.equal(reviewEntries(body({ ...d, dialysis: false }), VALUES, ADULT)[0].dialysis, false)
  assert.equal(reviewEntries(body({ ...d, dialysis: true }), VALUES, CHILD)[0].dialysis, null)
})

test('a sample date in the future or before birth → 400 at sampledAt, not at a decision (AF-05)', () => {
  const approve = { valueId: 'v-bili', action: 'approve', unit: 'mg/dL' }
  for (const [sampledAt, code] of [
    ['2999-01-01', 'future'],
    ['1990-01-01', 'beforeBirth'],
  ]) {
    const err = failure(() => reviewEntries({ ...body(approve), sampledAt }, VALUES, CHILD))
    assert.deepEqual([err.status, err.details[0].path, err.details[0].code], [400, 'sampledAt', code])
  }
})
