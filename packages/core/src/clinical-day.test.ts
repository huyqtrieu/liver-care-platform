// Audit 2026-12-23: clinical age and "same day" use the Vietnamese calendar (SRS 2.4), whatever the process time zone.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ageMonths, vnDay } from './format.ts'
import { isDuplicate } from './labs.ts'

test('vnDay: 23:30 UTC is already the next day in Vietnam', () => {
  assert.equal(vnDay(new Date('2036-03-14T23:30:00Z')), '2036-03-15')
  assert.equal(vnDay(new Date('2036-03-14T16:59:59Z')), '2036-03-14')
})

test('ageMonths: the 12th birthday starts at 00:00 Vietnam time (PELD → MELD switch at 144 months)', () => {
  const dob = '2024-03-15'
  assert.equal(ageMonths(dob, new Date('2036-03-14T16:59:59Z')), 143) // 23:59:59 on the 14th in Vietnam
  assert.equal(ageMonths(dob, new Date('2036-03-14T17:00:00Z')), 144) // 00:00 on the 15th in Vietnam
  assert.equal(ageMonths(dob, new Date('2036-03-14T23:30:00Z')), 144) // a 06:30 sample on the birthday
})

test('ageMonths: under 12 months boundary (PELD 0.436 term) at 11 vs 12', () => {
  assert.equal(ageMonths('2025-06-10', new Date('2026-06-09T05:00:00Z')), 11)
  assert.equal(ageMonths('2025-06-10', new Date('2026-06-10T05:00:00Z')), 12)
})

test('isDuplicate: same value on the same Vietnamese day only', () => {
  const series = [{ at: '2026-12-22T18:00:00Z', value: 30 }] // 01:00 on the 23rd in Vietnam
  assert.equal(isDuplicate(series, '2026-12-23T09:00:00Z', 30), true)
  assert.equal(isDuplicate(series, '2026-12-22T09:00:00Z', 30), false)
  assert.equal(isDuplicate(series, '2026-12-23T09:00:00Z', 31), false)
})
