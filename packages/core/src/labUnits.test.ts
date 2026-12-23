// M3.1: FR-409 unit normalization + D5 plausibility flag (HZ-05). Factors: SRS Phụ lục 6.1–6.2.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { labUnitSchema } from '@liver-care/contracts'
import { type LabKey, labKeys } from './labs.ts'
import { canonicalLabUnit, LAB_PLAUSIBLE_RANGES, normalizeLabValue } from './labUnits.ts'

const ok = (value: number, unit: string, needsConfirmation = false) => ({ ok: true, value, unit, needsConfirmation })
const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual}`)

test('every catalogue unit is a contract LabUnit', () => {
  for (const k of labKeys) assert.ok(labUnitSchema.options.includes(canonicalLabUnit(k)), k)
})

test('bilirubin and creatinine mg/dL → µmol/L (×17,1 and ×88,4); albumin g/dL → g/L (×10)', () => {
  const bili = normalizeLabValue('bilirubin', 2, 'mg/dL')
  const cre = normalizeLabValue('creatinine', 1.5, 'mg/dL')
  const alb = normalizeLabValue('albumin', 3.5, 'g/dL')
  assert.ok(bili.ok && cre.ok && alb.ok)
  close(bili.value, 34.2)
  close(cre.value, 132.6)
  close(alb.value, 35)
  assert.deepEqual([bili.unit, cre.unit, alb.unit], ['µmol/L', 'µmol/L', 'g/L'])
})

test('canonical unit passes unchanged', () => {
  assert.deepEqual(normalizeLabValue('bilirubin', 200, 'µmol/L'), ok(200, 'µmol/L'))
  assert.deepEqual(normalizeLabValue('inr', 1.2, 'none'), ok(1.2, 'none'))
  assert.deepEqual(normalizeLabValue('sodium', 137, 'mmol/L'), ok(137, 'mmol/L'))
})

test('only the conversions FR-409 lists: other units refused, never guessed', () => {
  for (const [k, u] of [
    ['biliDirect', 'mg/dL'],
    ['hb', 'g/L'],
    ['creatinine', 'g/dL'],
    ['albumin', 'mg/dL'],
    ['bilirubin', 'g/dL'],
    ['sodium', 'mg/dL'],
    ['inr', '%'],
    ['inr', ''],
    ['bilirubin', 'umol/L'],
    ['bilirubin', 'MG/DL'],
  ] as [LabKey, string][]) {
    assert.deepEqual(normalizeLabValue(k, 1, u), { ok: false, reason: 'unit' }, `${k} ${u}`)
  }
  assert.deepEqual(normalizeLabValue('bilirubin', 1, undefined), { ok: false, reason: 'unit' })
})

const SCORE_INPUTS: [LabKey, string, string | undefined][] = [
  ['bilirubin', 'µmol/L', 'mg/dL'],
  ['creatinine', 'µmol/L', 'mg/dL'],
  ['albumin', 'g/L', 'g/dL'],
  ['inr', 'none', undefined],
  ['sodium', 'mmol/L', undefined],
]

test('PELD/MELD inputs: 0, negative, NaN, ±Infinity refused; smallest positive accepted', () => {
  for (const [k, canonical, printed] of SCORE_INPUTS) {
    for (const u of printed ? [canonical, printed] : [canonical]) {
      for (const v of [0, -0, -Number.MIN_VALUE, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
        assert.deepEqual(normalizeLabValue(k, v, u), { ok: false, reason: 'value' }, `${k} ${u} ${v}`)
      }
      const r = normalizeLabValue(k, Number.MIN_VALUE, u)
      assert.ok(r.ok && r.value > 0 && r.unit === canonical, `${k} ${u}`)
    }
  }
})

test('D5 table empty by default (chờ khoa, OQ-025) → no flag even for extreme values', () => {
  assert.deepEqual(LAB_PLAUSIBLE_RANGES, {})
  for (const [k, canonical] of SCORE_INPUTS) {
    assert.deepEqual(normalizeLabValue(k, 1e9, canonical), ok(1e9, canonical))
  }
})

test('D5 table with a range: inclusive bounds, checked after conversion', () => {
  const ranges = { bilirubin: { min: 1, max: 100 }, sodium: { min: 100 } }
  assert.deepEqual(normalizeLabValue('bilirubin', 1, 'µmol/L', ranges), ok(1, 'µmol/L'))
  assert.deepEqual(normalizeLabValue('bilirubin', 100, 'µmol/L', ranges), ok(100, 'µmol/L'))
  assert.deepEqual(normalizeLabValue('bilirubin', 0.99, 'µmol/L', ranges), ok(0.99, 'µmol/L', true))
  assert.deepEqual(normalizeLabValue('bilirubin', 100.01, 'µmol/L', ranges), ok(100.01, 'µmol/L', true))
  const mgdl = normalizeLabValue('bilirubin', 6, 'mg/dL', ranges)
  assert.ok(mgdl.ok && mgdl.needsConfirmation)
  assert.deepEqual(normalizeLabValue('sodium', 99, 'mmol/L', ranges), ok(99, 'mmol/L', true))
  assert.deepEqual(normalizeLabValue('sodium', 1e6, 'mmol/L', ranges), ok(1e6, 'mmol/L'))
  assert.deepEqual(normalizeLabValue('inr', 50, 'none', ranges), ok(50, 'none'))
})
