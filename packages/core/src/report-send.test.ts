// M5-L10b: the family app never says more than the server confirmed (HZ-03, HZ-40, HZ-70, HZ-71).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  attemptFor,
  endedReminders,
  FAMILY_WAIT,
  guidanceOf,
  pickWaiting,
  receiptText,
  reportReminder,
  reportReminderText,
  sendFailure,
  sendStateText,
  waitState,
} from './report-send.ts'

test('refused before storing → not received; anything else → unknown', () => {
  for (const status of [400, 401, 403, 404, 429, 503])
    assert.equal(sendFailure({ status }), 'notStored', String(status))
  for (const status of [0, 500, 502, 504, undefined]) assert.equal(sendFailure({ status }), 'unknown', String(status))
})

test('a refusal after a try without an answer stays unknown: the first one may be stored', () => {
  assert.equal(sendFailure({ status: 403 }, true), 'unknown')
})

test('seen and handled only from the server; "no symptoms" never promises a reader', () => {
  const when = () => '14:00'
  const none = { acknowledgedAt: null, handledAt: null, noSymptoms: false }
  assert.equal(receiptText(none, when), sendStateText.stored)
  assert.match(receiptText({ ...none, acknowledgedAt: 'x' }, when), /đã xem lúc 14:00/)
  assert.match(receiptText({ ...none, acknowledgedAt: 'x', handledAt: 'y' }, when), /đã xử lý/)
  assert.match(receiptText({ ...none, noSymptoms: true }, when), /không vào danh sách chờ/)
})

test('no state claims that somebody at the department has read it', () => {
  assert.match(sendStateText.stored, /chưa có người xem/)
  assert.match(sendStateText.notStored, /CHƯA nhận/)
  for (const text of Object.values(sendStateText)) assert.ok(!/đã xem|trong ngày/.test(text), text)
})

test('guidance follows the server; without a result, or unclassified, it falls back to safety', () => {
  assert.equal(guidanceOf({ severity: 'danger', callNow: false }), 'emergency')
  assert.equal(guidanceOf({ severity: 'danger', callNow: true }), 'callNow')
  assert.equal(guidanceOf({ severity: 'caution', callNow: false }), 'watch')
  assert.equal(guidanceOf({ severity: 'stable', callNow: false }), 'noted')
  assert.equal(guidanceOf({ severity: null, callNow: false }), 'safety')
  assert.equal(guidanceOf(undefined), 'safety')
})

test('a resend keeps key and time; a new sign or another child makes a new report (HZ-71)', () => {
  const first = attemptFor(undefined, 'an', { symptoms: ['vangDa'] }, { key: 'k1', at: 't1' })
  const again = { key: 'k2', at: 't2' }
  assert.equal(attemptFor(first, 'an', { symptoms: ['vangDa'] }, again), first)
  assert.equal(attemptFor(first, 'an', { symptoms: ['vangDa', 'khoTho'] }, again).key, 'k2')
  assert.equal(attemptFor(first, 'binh', { symptoms: ['vangDa'] }, again).key, 'k2')
})

const T0 = Date.parse('2026-12-24T07:00:00Z')
const MIN = 60_000
const report = {
  severity: 'danger',
  callNow: false,
  noSymptoms: false,
  receivedAt: new Date(T0).toISOString(),
  acknowledgedAt: null,
  handledAt: null,
} as const
const at = (min: number, patch: object = {}) => waitState({ ...report, ...patch }, T0 + min * MIN, () => '14:00')
const seen = { acknowledgedAt: 'x' }

test('the wait limit: nothing just before it, the right advice at it (OQ-108)', () => {
  const limit = FAMILY_WAIT.ackMin
  assert.equal(at(limit - 1 / 60), undefined)
  assert.match(at(limit)?.action ?? '', /^Không chờ khoa: gọi 115/)
  assert.match(at(limit, { callNow: true })?.action ?? '', /^Gọi khoa ngay/)
  assert.match(at(limit, { severity: null })?.action ?? '', /gọi 115/)
})

test('"Đã nhận" never takes the 115 advice away, only "đã xử lý" ends it (HZ-68)', () => {
  assert.deepEqual(at(3, seen), {
    kind: 'emergency',
    seen: true,
    lead: 'Khoa đã xem lúc 14:00.',
    action: 'Vẫn gọi 115 hoặc đến cấp cứu ngay.',
  })
  assert.match(at(3, { ...seen, callNow: true })?.action ?? '', /Chưa ai gọi lại thì gọi khoa/)
  for (const min of [3, 30, 60 * 48]) assert.equal(at(min, { ...seen, handledAt: 'y' }), undefined)
})

test('nothing for what never waits: no symptoms (also unclassified), stable, caution', () => {
  for (const patch of [{ severity: null, noSymptoms: true }, { severity: 'stable' }, { severity: 'caution' }])
    for (const min of [30, 60 * 48]) assert.equal(at(min, patch), undefined, JSON.stringify(patch))
})

test('an old report is no longer an alarm, but still says 115 first', () => {
  const old = FAMILY_WAIT.staleHours * 60
  assert.equal(at(old - 1)?.kind, 'emergency')
  for (const patch of [{}, seen, { callNow: true }, { severity: null }]) {
    assert.equal(at(old, patch)?.kind, 'stale')
    assert.match(at(old, patch)?.action ?? '', /^Dấu hiệu nặng: gọi 115 ngay/)
  }
})

test('without an acknowledgement on the phone it says "chưa thấy", never that nobody has read it', () => {
  assert.match(at(30)?.lead ?? '', /^Chưa thấy/)
})

test('the bar: today before the day before yesterday, 115 first, untaken first, newest first (HZ-24)', () => {
  const now = T0 + 60 * MIN
  const ago = (min: number, patch: object = {}) => ({
    ...report,
    ...patch,
    receivedAt: new Date(now - min * MIN).toISOString(),
  })
  const pick = (...reports: ReturnType<typeof ago>[]) => pickWaiting(reports, now, () => '14:00')?.report
  const old115 = ago(60 * 48)
  const call = ago(30, { callNow: true })
  const e115 = ago(40)
  assert.equal(pick(old115, call), call)
  assert.equal(pick(call, e115), e115)
  const taken = ago(20, seen)
  assert.equal(pick(taken, e115), e115)
  const newer = ago(15)
  assert.equal(pick(e115, newer), newer)
  const mild = Array.from({ length: 20 }, () => ago(5, { severity: 'stable' }))
  assert.equal(pick(...mild, e115), e115)
  assert.equal(pick(...mild, ago(1)), undefined)
  // A 115 sign sent a minute ago: never "gọi khoa" for the older report over it.
  const fresh = ago(1)
  assert.equal(pick(call, fresh), fresh)
  assert.match(pickWaiting([call, fresh], now, () => '')?.wait.action ?? '', /^Không chờ khoa: gọi 115/)
  assert.equal(pick({ ...call, ...seen }, fresh), fresh)
  assert.equal(pick(old115, fresh), fresh)
})

test('the reminder: set on every press, moved to the wait limit once stored, in phone time also when the phone is wrong', () => {
  for (const wrongMin of [0, 60, -60]) {
    // The phone shows `wrongMin` too much; the server got the report one minute after the press.
    const pressedAt = T0 + (wrongMin - 1) * MIN
    const base = { noSymptoms: false, pressedAt, offsetMs: -wrongMin * MIN, now: pressedAt }
    assert.deepEqual(reportReminder(base), { at: pressedAt + FAMILY_WAIT.unsentMin * MIN, text: 'unsent' })
    assert.deepEqual(reportReminder({ ...base, report, now: T0 + wrongMin * MIN }), {
      at: T0 + (wrongMin + FAMILY_WAIT.ackMin) * MIN,
      text: 'waiting',
    })
  }
})

test('no reminder for what never waits, for a report that was handled, or for a time that has passed', () => {
  const base = { noSymptoms: false, pressedAt: T0, offsetMs: 0, now: T0 }
  assert.equal(reportReminder({ ...base, noSymptoms: true }), undefined)
  for (const patch of [
    { severity: 'caution' },
    { severity: 'stable' },
    { severity: null, noSymptoms: true },
    { handledAt: 'y' },
  ])
    assert.equal(reportReminder({ ...base, report: { ...report, ...patch } as typeof report }), undefined)
  assert.ok(reportReminder({ ...base, report: { ...report, severity: null } as never }))
  assert.equal(reportReminder({ ...base, now: T0 + 5 * MIN }), undefined)
  assert.equal(reportReminder({ ...base, report, now: T0 + 60 * MIN }), undefined)
})

test('dropped: handled reports and other accounts; kept: unanswered, not known to have arrived, other features', () => {
  const mine = { accountId: 'me', patientId: 'p' }
  const scheduled = [
    { id: 'lc.report.a', data: { ...mine, reportId: 'handled' } },
    { id: 'lc.report.b', data: { ...mine, reportId: 'waiting' } },
    { id: 'lc.report.c', data: mine },
    { id: 'lc.report.d', data: { ...mine, accountId: 'other', reportId: 'waiting' } },
    { id: 'lc.appt.e', data: null },
  ]
  const reports = [
    { ...report, id: 'handled', handledAt: 'y' },
    { ...report, id: 'waiting', acknowledgedAt: 'x' },
  ]
  assert.deepEqual(endedReminders(scheduled, { reports }), ['lc.report.a'])
  assert.deepEqual(endedReminders(scheduled, { accountId: 'me' }), ['lc.report.d'])
})

test('a lock screen shows 115 first and nothing about the child (NFR-019, FR-203)', () => {
  for (const { title, body } of Object.values(reportReminderText)) {
    assert.match(body, /gọi 115 ngay.*gọi khoa/)
    assert.ok(!/triệu chứng|Nguy hiểm|bé|ghép|gan/i.test(title + body), body)
  }
})
