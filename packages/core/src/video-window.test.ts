// M4-L3 (FR-1302, D-05, D-06, D-17, D-31; HZ-63, HZ-66): window edges, TTL min, clock skew, messages, Vietnam time.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'

// Core src imports are extensionless ('./labels'); resolve them to the .ts file as core.test.ts does.
registerHooks({ resolve: (s, c, next) => next(s.startsWith('./') && !/\.[cm]?[jt]s$/.test(s) ? `${s}.ts` : s, c) })
const { appointmentTimeVn, clockOffsetMs, videoDeniedMessage, videoTokenExpiry, videoWindow } = await import(
  './video-window.ts'
)
const { contacts } = await import('./labels.ts')

const AT = Date.parse('2027-01-05T02:00:00.000Z')
const S = 1000
const M = 60 * S
const open = (now: number, extra: Partial<Parameters<typeof videoWindow>[0]> = {}) =>
  videoWindow({ at: AT, status: 'daXacNhan', mode: 'video', now, ...extra })

test('window is the closed interval [at − 10:00, at + 60:00]', () => {
  assert.deepEqual(open(AT - 10 * M - S), { open: false, reason: 'early' })
  assert.deepEqual(open(AT - 10 * M), { open: true })
  assert.deepEqual(open(AT), { open: true })
  assert.deepEqual(open(AT + 60 * M), { open: true })
  assert.deepEqual(open(AT + 60 * M + S), { open: false, reason: 'late' })
})

test('only daXacNhan and only video, even inside the window', () => {
  for (const status of ['choXacNhan', 'hoanTat', 'huy'] as const)
    assert.deepEqual(open(AT, { status }), { open: false, reason: 'notConfirmed' })
  assert.deepEqual(open(AT, { mode: 'trucTiep' }), { open: false, reason: 'notVideo' })
})

test('ISO input and a custom config are honoured', () => {
  const config = { openBeforeMs: 5 * M, closeAfterMs: 30 * M, tokenMaxMs: 60 * M, tokenAfterWindowMs: 0 }
  assert.deepEqual(open(AT - 6 * M, { at: new Date(AT).toISOString(), config }), { open: false, reason: 'early' })
  assert.deepEqual(open(AT + 30 * M, { config }), { open: true })
})

test('device clock off by ±15 min: corrected now opens and closes at the server edges', () => {
  for (const skew of [15 * M, -15 * M]) {
    // Device time = server time + skew; the Date header carries server time (seconds precision).
    for (const [serverNow, expected] of [
      [AT - 10 * M - S, false],
      [AT - 10 * M, true],
      [AT + 60 * M, true],
      [AT + 60 * M + S, false],
    ] as const) {
      const deviceNow = serverNow + skew
      const offset = clockOffsetMs(new Date(serverNow).toUTCString(), deviceNow)
      assert.equal(offset, -skew)
      assert.equal(open(deviceNow + (offset ?? 0)).open, expected, `skew ${skew / M} min, server ${serverNow - AT}`)
    }
  }
  // Uncorrected, a device 15 min fast would open before the server edge.
  assert.equal(open(AT - 10 * M - S + 15 * M).open, true)
})

test('clockOffsetMs: missing or unreadable header → null', () => {
  assert.equal(clockOffsetMs(null, AT), null)
  assert.equal(clockOffsetMs(undefined, AT), null)
  assert.equal(clockOffsetMs('', AT), null)
  assert.equal(clockOffsetMs('not a date', AT), null)
  assert.equal(clockOffsetMs('Tue, 05 Jan 2027 02:00:00 GMT', AT - 90 * S), 90 * S)
})

test('TTL = min(iat + 2 h, at + 120 min): both branches and the tie', () => {
  // iat early: iat + 2 h comes first.
  assert.equal(videoTokenExpiry(AT - 10 * M, AT), AT + 110 * M)
  // iat late: window end + 60 min comes first.
  assert.equal(videoTokenExpiry(AT + 30 * M, AT), AT + 120 * M)
  // Tie at iat = at.
  assert.equal(videoTokenExpiry(AT, AT), AT + 120 * M)
  assert.equal(videoTokenExpiry(new Date(AT + S).toISOString(), new Date(AT).toISOString()), AT + 120 * M)
  assert.equal(videoTokenExpiry(AT - S, AT), AT + 120 * M - S)
})

test('message picker: each reason has its own title; every message points to the department', () => {
  const reasons = ['early', 'late', 'notConfirmed', 'notVideo', 'otherDevice'] as const
  const titles = new Set<string>()
  for (const code of reasons) {
    const m = videoDeniedMessage({ details: [{ path: 'reason', code, message: 'x' }] })
    titles.add(m.title)
    assert.match(m.fallback, /khám trực tiếp/)
    assert.ok(m.fallback.includes(contacts.departmentLabel))
    assert.ok(m.fallback.includes(contacts.emergency))
    assert.equal(m.phone, contacts.department)
  }
  assert.equal(titles.size, reasons.length)
  assert.match(videoDeniedMessage({ details: [{ path: 'reason', code: 'early' }] }).body, /10 phút/)
  assert.match(videoDeniedMessage({ details: [{ path: 'reason', code: 'late' }] }).body, /60 phút/)
})

test('errors without a known details.reason get the generic message', () => {
  const generic = videoDeniedMessage(undefined).title
  assert.equal(generic, 'Không vào được phòng khám video')
  for (const error of [
    null,
    {},
    { details: [] }, // SCOPE_DENIED for no permission, admin 403
    { details: { reason: 'early' } },
    { details: [{ path: 'other', code: 'early' }] },
    { details: [{ path: 'reason', code: 'unknown' }] },
    { details: [null, 'x'] },
  ])
    assert.equal(videoDeniedMessage(error).title, generic)
  assert.equal(videoDeniedMessage(null).fallback, videoDeniedMessage({ details: [] }).fallback)
})

test('Vietnam time crosses the day boundary: 17:00Z = 00:00 next day', () => {
  assert.equal(appointmentTimeVn('2027-01-04T16:59:00Z'), '23:59 04/01/2027')
  assert.equal(appointmentTimeVn('2027-01-04T17:00:00Z'), '00:00 05/01/2027')
  assert.equal(appointmentTimeVn('2026-12-31T17:00:00Z'), '00:00 01/01/2027')
  assert.equal(appointmentTimeVn(AT), '09:00 05/01/2027')
})
