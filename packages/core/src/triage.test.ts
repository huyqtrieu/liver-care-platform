// M5-L6a: SRS 6.4 truth table, row by row (FR-202, FR-203). Provisional values, waiting for the department: this pins what
// version `tam-1` means, it does not say the thresholds are right. A rule change needs a new version and a new table.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TRIAGE_RULES_VERSION, triage } from './triage.ts'
import type { SymptomKey } from './types.ts'

type Input = Parameters<typeof triage>[0]
const run = (input: Partial<Input>) => triage({ symptoms: [], ...input })
const danger = (reasons: string[], callNow: boolean) => ({ severity: 'danger', reasons, callNow })
const caution = (reason: string) => ({ severity: 'caution', reasons: [reason] })
const STABLE = { severity: 'stable', reasons: [] }

test('the table below belongs to this version', () => {
  assert.equal(TRIAGE_RULES_VERSION, 'tam-1')
})

test('115 signs: danger, and not "call the department"', () => {
  const signs: [SymptomKey, string][] = [
    ['xuatHuyet', 'Xuất huyết tiêu hóa'],
    ['lomo', 'Lơ mơ, li bì'],
    ['luLan', 'Lú lẫn'],
    ['khoTho', 'Khó thở'],
  ]
  for (const [key, reason] of signs) assert.deepEqual(run({ symptoms: [key] }), danger([reason], false), key)
})

test('the other danger signs: call the department now', () => {
  assert.deepEqual(run({ symptoms: ['quenThuoc'] }), danger(['Quên thuốc chống thải ghép'], true))
  assert.deepEqual(run({ urine: 'ratIt' }), danger(['Gần như không tiểu'], true))
  for (const stoolColor of [1, 2, 3] as const)
    assert.deepEqual(run({ stoolColor }), danger([`Phân bạc màu (thẻ số ${stoolColor})`], true))
  assert.deepEqual(run({ symptoms: ['phanBac'] }), danger(['Phân bạc màu'], true))
  assert.deepEqual(run({ symptoms: ['phanBac'], stoolColor: 5 }), danger(['Phân bạc màu'], true))
})

test('fever: danger from 38.5, caution just below or unmeasured', () => {
  assert.deepEqual(run({ symptoms: ['sot'], temperature: 38.5 }), danger(['Sốt 38,5 °C'], true))
  assert.deepEqual(run({ temperature: 38.5 }), danger(['Sốt 38,5 °C'], true))
  assert.deepEqual(run({ symptoms: ['sot'], temperature: 38.4 }), caution('Sốt'))
  assert.deepEqual(run({ symptoms: ['sot'] }), caution('Sốt'))
  assert.deepEqual(run({ temperature: 38.4 }), STABLE)
})

test('caution signs', () => {
  const signs: [SymptomKey, string][] = [
    ['vangDa', 'Vàng da tăng'],
    ['chuongBung', 'Chướng bụng'],
    ['nuocTieuIt', 'Tiểu ít'],
    ['nonOi', 'Nôn ói'],
    ['phu', 'Phù'],
    ['chuongBungCang', 'Bụng chướng căng'],
    ['tieuChay', 'Tiêu chảy'],
    ['vetMo', 'Vết mổ bất thường'],
  ]
  for (const [key, reason] of signs) assert.deepEqual(run({ symptoms: [key] }), caution(reason), key)
  assert.deepEqual(run({ urine: 'it' }), caution('Tiểu ít'))
})

test('no branch for these today, so stable: open with the department (OQ-041)', () => {
  assert.deepEqual(run({ symptoms: ['dauBung'] }), STABLE)
  assert.deepEqual(run({ symptoms: ['ngua'] }), STABLE)
  for (const stoolColor of [4, 5, 6, 7] as const) assert.deepEqual(run({ stoolColor }), STABLE)
  assert.deepEqual(run({ urine: 'binhThuong' }), STABLE)
})

test('danger lists the caution reasons too, and one 115 sign outweighs "call the department"', () => {
  assert.deepEqual(run({ symptoms: ['vangDa', 'quenThuoc', 'khoTho'] }), {
    severity: 'danger',
    reasons: ['Khó thở', 'Quên thuốc chống thải ghép', 'Vàng da tăng'],
    callNow: false,
  })
})
