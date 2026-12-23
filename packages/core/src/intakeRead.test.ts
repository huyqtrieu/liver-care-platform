// M3.12b (FR-402, FR-406, FR-407, GAP-20): extract refusals and document states map to the intake's steps.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AUTO_READ_WAIT_MS, extractRefusal, intakeRead } from './intakeRead.ts'

const NOW = 1_000_000
const clean = (ai: 'none' | 'reading' | 'extracted' | 'approved' | 'rejected' | 'failed') =>
  ({ scanStatus: 'clean', ai }) as const

test('extract errors map in gate order', () => {
  assert.deepEqual(extractRefusal({ status: 503, code: 'SERVICE_UNAVAILABLE' }, NOW), { kind: 'aiOff' })
  assert.deepEqual(extractRefusal({ status: 403, code: 'CONSENT_REQUIRED' }, NOW), { kind: 'noConsent' })
  assert.deepEqual(extractRefusal({ status: 403, code: 'SCOPE_DENIED' }, NOW), { kind: 'denied' })
  assert.deepEqual(extractRefusal({ status: 409, code: 'DOCUMENT_NOT_CLEAN' }, NOW), { kind: 'stale' })
  assert.deepEqual(extractRefusal({ status: 409, code: 'INVALID_TRANSITION' }, NOW), { kind: 'stale' })
  assert.deepEqual(extractRefusal({ status: 429, code: 'RATE_LIMITED', retryAfter: 90 }, NOW), {
    kind: 'rateLimited',
    retryAt: NOW + 90_000,
  })
  assert.deepEqual(extractRefusal({ status: 429 }, NOW), { kind: 'rateLimited', retryAt: NOW + 60_000 })
  assert.deepEqual(extractRefusal({ status: 500 }, NOW), { kind: 'error' })
})

test('scanning and reading poll; nothing can be requested', () => {
  for (const d of [{ scanStatus: 'pending', ai: 'none' } as const, clean('reading')]) {
    const r = intakeRead(d, undefined, NOW)
    assert.equal(r.poll, true)
    assert.equal(r.canRead, false)
    assert.equal(r.showValues, false)
  }
  assert.equal(intakeRead({ scanStatus: 'pending', ai: 'none' }, undefined, NOW).label, 'Đang quét virus')
  assert.equal(intakeRead(clean('reading'), undefined, NOW).label, 'AI đang đọc')
})

test('an infected or failed scan never offers a read, even after a refusal', () => {
  for (const scanStatus of ['infected', 'failed'] as const) {
    const r = intakeRead({ scanStatus, ai: 'none' }, { kind: 'aiOff' }, NOW)
    assert.equal(r.canRead, false)
    assert.equal(r.manualEntry, false)
  }
})

test('extracted and approved show values; rejected can be read again', () => {
  assert.equal(intakeRead(clean('extracted'), undefined, NOW).showValues, true)
  assert.equal(intakeRead(clean('approved'), undefined, NOW).showValues, true)
  assert.equal(intakeRead(clean('extracted'), undefined, NOW).canRead, false)
  const rej = intakeRead(clean('rejected'), undefined, NOW)
  assert.equal(rej.showValues, false)
  assert.equal(rej.canRead, true)
})

test('a failed read leads to manual entry and may be read again', () => {
  const r = intakeRead(clean('failed'), undefined, NOW)
  assert.equal(r.manualEntry, true)
  assert.equal(r.canRead, true)
})

test('503: service paused, manual entry, read again later', () => {
  const r = intakeRead(clean('none'), { kind: 'aiOff' }, NOW)
  assert.equal(r.label, 'Dịch vụ đọc tài liệu tạm ngừng')
  assert.match(r.note ?? '', /Dịch vụ đọc tài liệu tạm ngừng/)
  assert.equal(r.manualEntry, true)
  assert.equal(r.canRead, true)
})

test('403 consent: explains, manual entry, no read button', () => {
  const r = intakeRead(clean('none'), { kind: 'noConsent' }, NOW)
  assert.match(r.note ?? '', /chưa đồng ý/)
  assert.equal(r.manualEntry, true)
  assert.equal(r.canRead, false)
})

test('403 scope: no read, no manual entry offered', () => {
  const r = intakeRead(clean('none'), { kind: 'denied' }, NOW)
  assert.equal(r.canRead, false)
  assert.equal(r.manualEntry, false)
})

test('429 shows the wait until retryAt, then reading is allowed again', () => {
  const r = intakeRead(clean('failed'), { kind: 'rateLimited', retryAt: NOW + 30_000 }, NOW)
  assert.match(r.note ?? '', /Thử lại sau 30 giây/)
  assert.equal(r.canRead, false)
  assert.equal(r.manualEntry, true)
  const long = intakeRead(clean('none'), { kind: 'rateLimited', retryAt: NOW + 61 * 60_000 - 1 }, NOW)
  assert.match(long.note ?? '', /Thử lại sau 61 phút/)
  assert.equal(intakeRead(clean('none'), { kind: 'rateLimited', retryAt: NOW }, NOW).canRead, true)
})

test('a fresh clean upload waits for the automatic read before offering one', () => {
  const waiting = intakeRead(clean('none'), undefined, NOW, NOW - 1000)
  assert.equal(waiting.label, 'Chờ AI đọc')
  assert.equal(waiting.poll, true)
  assert.equal(waiting.canRead, false)
  const later = intakeRead(clean('none'), undefined, NOW, NOW - AUTO_READ_WAIT_MS)
  assert.equal(later.canRead, true)
  assert.equal(later.poll, false)
  // Older documents (not watched by this screen) can be read at once.
  assert.equal(intakeRead(clean('none'), undefined, NOW).canRead, true)
  // A stale 409 says nothing and changes nothing.
  assert.equal(intakeRead(clean('none'), { kind: 'stale' }, NOW).canRead, true)
})
