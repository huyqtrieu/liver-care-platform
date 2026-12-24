// M4-L11 (D-30, D-35; HZ-63): "bác sĩ chưa vào" and the fallback after the configured wait.
import assert from 'node:assert/strict'
import { test } from 'node:test'

const { DOCTOR_WAIT_UNAPPROVED, doctorWait, isStaffParticipant } = await import('./caregiver-room.ts')

const wait = DOCTOR_WAIT_UNAPPROVED.fallbackAfterMs
const t0 = Date.parse('2027-01-05T02:00:00Z')

test('fallback shows from exactly the configured wait, not 1 ms before', () => {
  assert.deepEqual(doctorWait({ aloneSince: t0, now: t0 + wait - 1, staffIn: false }), {
    state: 'waiting',
    waitedMs: wait - 1,
    showFallback: false,
  })
  assert.deepEqual(doctorWait({ aloneSince: t0, now: t0 + wait, staffIn: false }), {
    state: 'waiting',
    waitedMs: wait,
    showFallback: true,
  })
})

test('staff in the room ends the wait whatever the time', () => {
  assert.deepEqual(doctorWait({ aloneSince: t0, now: t0 + 10 * wait, staffIn: true }), { state: 'withStaff' })
})

test('configured value is used instead of the unapproved default', () => {
  const config = { fallbackAfterMs: 60_000 }
  assert.equal(doctorWait({ aloneSince: t0, now: t0 + 59_999, staffIn: false, config }).state, 'waiting')
  const r = doctorWait({ aloneSince: t0, now: t0 + 60_000, staffIn: false, config })
  assert.ok(r.state === 'waiting' && r.showFallback)
})

test('a device clock behind aloneSince never gives a negative wait', () => {
  assert.deepEqual(doctorWait({ aloneSince: t0, now: t0 - 5_000, staffIn: false }), {
    state: 'waiting',
    waitedMs: 0,
    showFallback: false,
  })
})

test('staff by the signed role; caregiver, unknown, missing and inherited names are not', () => {
  for (const role of ['doctor', 'nurse', 'head']) assert.equal(isStaffParticipant({ role }), true)
  for (const role of ['caregiver', 'admin', 'toString', '']) assert.equal(isStaffParticipant({ role }), false)
  assert.equal(isStaffParticipant({}), false)
  assert.equal(isStaffParticipant(), false)
})
