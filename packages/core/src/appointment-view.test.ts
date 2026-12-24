// M4-L8 (FR-601, FR-602, D-08, D-17; HZ-66): Vietnam days across the UTC date line, refused-write messages.
import assert from 'node:assert/strict'
import { test } from 'node:test'

const { appointmentWriteError, vnDateKey, vnDayLabel, vnDayRange, vnInstant } = await import('./appointment-view.ts')

test('Vietnam day turns at 17:00Z', () => {
  assert.equal(vnDateKey('2026-12-24T16:59:59.999Z'), '2026-12-24')
  assert.equal(vnDateKey('2026-12-24T17:00:00.000Z'), '2026-12-25')
  assert.equal(vnDateKey(Date.parse('2026-12-31T17:00:00.000Z')), '2027-01-01')
})

test('booking time is Vietnam time, stored in UTC', () => {
  assert.equal(vnInstant('2026-12-25', '00:00'), '2026-12-24T17:00:00.000Z')
  assert.equal(vnInstant('2026-12-25', '08:30'), '2026-12-25T01:30:00.000Z')
  assert.equal(vnInstant('2027-01-01', '06:59'), '2026-12-31T23:59:00.000Z')
})

test('day label comes from the date key, the same in every device time zone', () => {
  const tz = process.env.TZ
  try {
    for (const zone of ['Pacific/Honolulu', 'Asia/Ho_Chi_Minh', 'Pacific/Kiritimati']) {
      process.env.TZ = zone
      assert.equal(vnDayLabel('2026-12-27'), 'CN 27/12', zone)
      assert.equal(vnDayLabel('2027-01-01'), 'T6 01/01', zone)
    }
  } finally {
    if (tz === undefined) delete process.env.TZ
    else process.env.TZ = tz
  }
})

test('day range is the Vietnam day around now, both sides of the turn', () => {
  const before = Date.parse('2026-12-24T16:59:59.999Z')
  const after = before + 1
  assert.deepEqual(vnDayRange(before), { from: '2026-12-23T17:00:00.000Z', to: '2026-12-24T17:00:00.000Z' })
  assert.deepEqual(vnDayRange(after), { from: '2026-12-24T17:00:00.000Z', to: '2026-12-25T17:00:00.000Z' })
  assert.deepEqual(vnDayRange(after, 1), { from: '2026-12-25T17:00:00.000Z', to: '2026-12-26T17:00:00.000Z' })
})

test('conflicts reload the list; other refusals do not', () => {
  assert.equal(appointmentWriteError({ status: 409, code: 'VERSION_CONFLICT' }).reload, true)
  assert.match(appointmentWriteError({ status: 409, code: 'VERSION_CONFLICT' }).text, /người khác thay đổi/)
  assert.equal(appointmentWriteError({ status: 409, code: 'INVALID_TRANSITION' }).reload, true)
  assert.match(appointmentWriteError({ status: 409, code: 'INVALID_TRANSITION' }).text, /chưa tới giờ hẹn/)
  assert.equal(appointmentWriteError({ status: 404, code: 'NOT_FOUND' }).reload, true)
  assert.deepEqual(appointmentWriteError({ status: 400, code: 'VALIDATION_FAILED' }), {
    text: 'Thông tin chưa hợp lệ. Hủy lịch cần nhập lý do.',
    reload: false,
  })
  assert.equal(appointmentWriteError({ status: 403, code: 'SCOPE_DENIED' }).reload, false)
  assert.match(appointmentWriteError({}).text, /kết nối/)
  assert.match(appointmentWriteError({ status: 500 }).text, /Thử lại/)
})

test('no answer from the server: the write may be saved, so the list reloads', () => {
  // Status missing = no network; 503 = the web BFF could not reach the API.
  for (const e of [{}, { status: 503, code: 'SERVICE_UNAVAILABLE' }, { status: 504 }])
    assert.equal(appointmentWriteError(e).reload, true)
  assert.match(appointmentWriteError({}).text, /chưa rõ/)
})
