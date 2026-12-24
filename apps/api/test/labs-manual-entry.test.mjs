// M3.10a / FR-408, FR-409: manual entry normalization (HZ-05), out-of-range confirmation with a filled D5 table
// (the shipped table is empty — OQ-025), and `dialysis` for MELD-group creatinine on the sample date (HZ-19, HZ-20).

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'vitest'

const require = createRequire(import.meta.url)
const { normalizeEntry } = require('../dist/modules/labs/lab-results.service.js')

const ADULT = '2000-01-01'
const CHILD = '2024-01-01'
const entry = (over) => ({ code: 'bilirubin', value: 1, unit: 'mg/dL', sampledAt: '2026-12-01', ...over })
const failure = (fn) => {
  try {
    fn()
  } catch (e) {
    return { status: e.getStatus(), ...e.getResponse() }
  }
  assert.fail('expected a 400')
}

test('mg/dL → µmol/L (SRS Phụ lục 6.1–6.2); canonical unit kept as given', () => {
  assert.deepEqual(normalizeEntry(entry({ value: 2 }), CHILD), { value: 34.2, unit: 'µmol/L', dialysis: null })
  assert.deepEqual(normalizeEntry(entry({ value: 5e-324, unit: 'µmol/L' }), CHILD).value, 5e-324)
})

test('unknown key or a unit that does not fit the key → 400 VALIDATION_FAILED, never guessed', () => {
  for (const [over, path] of [
    [{ code: 'notALab' }, 'code'],
    [{ unit: 'U/L' }, 'unit'],
    [{ unit: 'none' }, 'unit'],
  ]) {
    const err = failure(() => normalizeEntry(entry(over), CHILD))
    assert.equal(err.status, 400)
    assert.equal(err.code, 'VALIDATION_FAILED')
    assert.equal(err.details[0].path, path)
  }
})

test('D5 out of range: refused without the confirmation flag, stored with it; empty table needs no flag', () => {
  const ranges = { bilirubin: { max: 500 } }
  assert.equal(normalizeEntry(entry({ value: 30 }), CHILD).value, 513) // empty default table
  assert.equal(
    failure(() => normalizeEntry(entry({ value: 30 }), CHILD, ranges)).details[0].path,
    'outOfRangeConfirmed',
  )
  assert.equal(normalizeEntry(entry({ value: 30, outOfRangeConfirmed: true }), CHILD, ranges).value, 513)
  assert.equal(normalizeEntry(entry({ value: 500, unit: 'µmol/L' }), CHILD, ranges).value, 500) // inclusive bound
})

test('dialysis: required for creatinine in the MELD group (≥ 12 y on the sample date), null otherwise', () => {
  const cre = (over) => entry({ code: 'creatinine', unit: 'µmol/L', value: 80, ...over })
  assert.equal(failure(() => normalizeEntry(cre(), ADULT)).details[0].path, 'dialysis')
  assert.equal(normalizeEntry(cre({ dialysis: true }), ADULT).dialysis, true)
  assert.equal(normalizeEntry(cre({ dialysis: false }), ADULT).dialysis, false)
  // Age on the sample date decides: born 2012-06-01, 12 years old from 2024-06-01.
  assert.equal(normalizeEntry(cre({ sampledAt: '2024-05-31' }), '2012-06-01').dialysis, null)
  assert.equal(
    failure(() => normalizeEntry(cre({ sampledAt: '2024-06-01' }), '2012-06-01')).details[0].path,
    'dialysis',
  )
  assert.equal(normalizeEntry(cre({ dialysis: true }), CHILD).dialysis, null) // PELD group: not asked
  assert.equal(normalizeEntry(entry({ dialysis: true }), ADULT).dialysis, null) // not creatinine
})

test('sampledAt after today in Vietnam or before the date of birth → 400 (AF-05)', () => {
  const now = new Date('2026-12-01T18:30:00Z') // 01:30 on 2 December in Vietnam
  const at = (sampledAt) => () => normalizeEntry(entry({ sampledAt }), CHILD, {}, now)
  const code = (fn) => failure(fn).details.map((d) => `${d.path}:${d.code}`)
  assert.equal(at('2026-12-02')().value, 17.1)
  assert.deepEqual(code(at('2026-12-03')), ['sampledAt:future'])
  assert.equal(at(CHILD)().value, 17.1)
  assert.deepEqual(code(at('2023-12-31')), ['sampledAt:beforeBirth'])
})
