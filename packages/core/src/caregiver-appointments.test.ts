// M4-L9 (FR-602, FR-1302; D-22, D-23, D-31; HZ-63, HZ-66): caregiver join and cancel buttons by server time.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'

// Core src imports are extensionless; resolve them to the .ts file as video-window.test.ts does.
registerHooks({ resolve: (s, c, next) => next(s.startsWith('./') && !/\.[cm]?[jt]s$/.test(s) ? `${s}.ts` : s, c) })
const { caregiverCanCancel, caregiverJoinButton } = await import('./caregiver-appointments.ts')

const MIN = 60_000
const AT = '2027-01-12T03:00:00.000Z'
const at = Date.parse(AT)
const video = { at: AT, status: 'daXacNhan', mode: 'video' } as const

test('join: hidden unless a confirmed video visit', () => {
  assert.deepEqual(caregiverJoinButton({ ...video, mode: 'trucTiep' }, 0, at), { show: false, enabled: false })
  for (const status of ['choXacNhan', 'hoanTat', 'huy'] as const)
    assert.deepEqual(caregiverJoinButton({ ...video, status }, 0, at), { show: false, enabled: false }, status)
})

test('join: window edges by server time (−10:00 open, −10:01 shown disabled, +60:00 open, +60:01 hidden)', () => {
  assert.deepEqual(caregiverJoinButton(video, 0, at - 10 * MIN), { show: true, enabled: true })
  assert.deepEqual(caregiverJoinButton(video, 0, at - 10 * MIN - 1000), { show: true, enabled: false })
  assert.deepEqual(caregiverJoinButton(video, 0, at + 60 * MIN), { show: true, enabled: true })
  assert.deepEqual(caregiverJoinButton(video, 0, at + 60 * MIN + 1000), { show: false, enabled: false })
})

test('join: a device clock 15 min off is corrected by the offset on both edges', () => {
  // Device 15 min slow: server is at −10:00 while the device reads −25:00.
  assert.equal(caregiverJoinButton(video, 15 * MIN, at - 25 * MIN).enabled, true)
  assert.equal(caregiverJoinButton(video, 15 * MIN, at - 25 * MIN - 1000).enabled, false)
  // Device 15 min fast: server is at +60:00 while the device reads +75:00.
  assert.equal(caregiverJoinButton(video, -15 * MIN, at + 75 * MIN).enabled, true)
  assert.equal(caregiverJoinButton(video, -15 * MIN, at + 75 * MIN + 1000).show, false)
})

test('join: unknown offset → enabled whatever the device clock, the server decides (D-31)', () => {
  assert.deepEqual(caregiverJoinButton(video, null, at - 5 * 60 * MIN), { show: true, enabled: true })
  assert.deepEqual(caregiverJoinButton(video, null, at + 5 * 60 * MIN), { show: true, enabled: true })
})

test('cancel: a view link never cancels; choXacNhan only by the booker (D-22)', () => {
  const pending = { ...video, status: 'choXacNhan', bookedByMe: true } as const
  assert.equal(caregiverCanCancel(pending, 'full', 0, at - 60 * MIN), true)
  assert.equal(caregiverCanCancel({ ...pending, bookedByMe: false }, 'full', 0, at - 60 * MIN), false)
  assert.equal(caregiverCanCancel(pending, 'view', 0, at - 60 * MIN), false)
  assert.equal(caregiverCanCancel({ ...video, bookedByMe: true }, 'view', 0, at - 60 * MIN), false)
})

test('cancel: daXacNhan by any full link before the appointment by server time (D-23, lead 0)', () => {
  const confirmed = { ...video, bookedByMe: false }
  assert.equal(caregiverCanCancel(confirmed, 'full', 0, at - 1000), true)
  assert.equal(caregiverCanCancel(confirmed, 'full', 0, at), false)
  // Device 15 min slow: it still reads before the time, the server is past it.
  assert.equal(caregiverCanCancel(confirmed, 'full', 15 * MIN, at - 15 * MIN), false)
  assert.equal(caregiverCanCancel(confirmed, 'full', 15 * MIN, at - 15 * MIN - 1000), true)
  // Configured deadline (OQ-030): 2 h before.
  const rules = { caregiverCancelLeadMs: 120 * MIN, caregiverCancelPendingBookerOnly: true }
  assert.equal(caregiverCanCancel(confirmed, 'full', 0, at - 120 * MIN - 1000, rules), true)
  assert.equal(caregiverCanCancel(confirmed, 'full', 0, at - 120 * MIN, rules), false)
})

test('cancel: terminal statuses never', () => {
  for (const status of ['hoanTat', 'huy'] as const)
    assert.equal(caregiverCanCancel({ ...video, status, bookedByMe: true }, 'full', 0, at - 60 * MIN), false)
})
