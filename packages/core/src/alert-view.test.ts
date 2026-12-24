// M5-L8a, L8b, L9a: what staff read about an alert (HZ-01, HZ-52, HZ-67, HZ-68, HZ-70).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { AlertResult, AlertSummary } from '@liver-care/contracts'
import {
  alertBanners,
  alertHistory,
  alertState,
  alertWriteError,
  closesReport,
  newOpenAlerts,
  reportSummary,
  sendLine,
  waitedFor,
} from './alert-view.ts'

const NOW = Date.parse('2026-12-24T10:00:00Z')
const ago = (min: number) => new Date(NOW - min * 60_000).toISOString()
const alert = (extra: Partial<AlertResult> = {}): AlertResult => ({
  id: 'a',
  reportId: 'r',
  patientId: 'p',
  status: 'open',
  level: 1,
  receivedAt: ago(4),
  reportedAt: null,
  escalateAt: null,
  overdue: false,
  exhausted: false,
  acknowledgement: null,
  version: 1,
  ...extra,
})
const calm: AlertSummary = {
  policyConfigured: true,
  rotaCoversNow: true,
  open: 3,
  overdue: 2,
  noDeadline: 0,
  exhausted: 0,
  stalled: 0,
  acknowledged: 1,
  unattended: 0,
  unclassifiedReports: 0,
  cautionReports: 0,
}

test('waiting time reads in minutes, hours, days, and never runs backwards', () => {
  assert.equal(waitedFor(ago(0), NOW), '0 phút')
  assert.equal(waitedFor(ago(59), NOW), '59 phút')
  assert.equal(waitedFor(ago(60), NOW), '1 giờ')
  assert.equal(waitedFor(ago(185), NOW), '3 giờ 5 phút')
  assert.equal(waitedFor(ago(60 * 52), NOW), '2 ngày 4 giờ')
  assert.equal(waitedFor(ago(-5), NOW), '0 phút')
})

test('an alert nobody took reads as danger at every stage, louder as it goes', () => {
  assert.deepEqual(alertState(alert(), NOW), { text: 'Chưa ai nhận, đã chờ 4 phút', tone: 'danger' })
  assert.match(alertState(alert({ overdue: true, level: 2 }), NOW).text, /đang ở mức 2/)
  assert.match(alertState(alert({ overdue: true, exhausted: true }), NOW).text, /cần gọi điện/)
})

test('taken but not handled is never shown as done; a taker who left is danger again (HZ-68)', () => {
  const by = (stillResponsible: boolean) =>
    alert({ status: 'acknowledged', acknowledgement: { by: 'ĐD Mẫu', at: ago(30), stillResponsible } })
  assert.deepEqual(alertState(by(true), NOW), { text: 'ĐD Mẫu đã nhận 30 phút trước, chưa xử lý', tone: 'caution' })
  assert.equal(alertState(by(false), NOW).tone, 'danger')
  assert.equal(alertState(alert({ status: 'resolved' }), NOW).tone, 'muted')
})

test('banners: none when all is well, one for each thing that is not', () => {
  assert.deepEqual(alertBanners(calm), [])
  const cases: [Partial<AlertSummary>, RegExp][] = [
    [{ exhausted: 1 }, /Gọi điện/],
    [{ unattended: 2 }, /không còn phụ trách/],
    [{ unclassifiedReports: 1 }, /chưa được phân loại/],
    [{ policyConfigured: false, rotaCoversNow: false }, /Chưa cấu hình/],
    [{ rotaCoversNow: false }, /không có ai lúc này/],
    [{ stalled: 1 }, /đang ngừng/],
  ]
  for (const [extra, text] of cases) {
    const banners = alertBanners({ ...calm, ...extra })
    assert.equal(banners.length, 1, JSON.stringify(extra))
    assert.match(banners[0].text, text)
  }
})

test('an unclassified report never reads as harmless (HZ-70)', () => {
  assert.equal(
    reportSummary({ severity: null, reasons: [], symptoms: ['khoTho'] }),
    'Chưa phân loại. Gia đình ghi: Khó thở',
  )
  assert.equal(reportSummary({ severity: null, reasons: [], symptoms: [] }), 'Chưa phân loại')
  assert.equal(reportSummary({ severity: 'danger', reasons: ['Khó thở', 'Sốt'], symptoms: ['khoTho'] }), 'Khó thở. Sốt')
  assert.equal(reportSummary({ severity: 'stable', reasons: [], symptoms: [] }), 'Không ghi nhận triệu chứng')
})

test('the sound is for alerts that were not on the last list, never for the first list', () => {
  assert.equal(newOpenAlerts(undefined, [{ id: '1' }]), 0)
  assert.equal(newOpenAlerts(new Set(['1']), [{ id: '1' }, { id: '2' }]), 1)
  assert.equal(newOpenAlerts(new Set(['1']), []), 0)
})

test('a write without an answer is not called a failure', () => {
  for (const e of [{}, { status: 0 }, { status: 502 }]) assert.match(alertWriteError(e, 'ack'), /Chưa rõ/)
  const moved = { status: 409, code: 'INVALID_TRANSITION' }
  assert.match(alertWriteError(moved, 'ack'), /Người khác đã xử lý xong/)
  assert.match(alertWriteError(moved, 'review'), /chưa có ai nhận, hoặc người khác/)
  assert.match(alertWriteError({ status: 404 }, 'ack'), /không còn quyền/)
  assert.match(alertWriteError({ status: 400 }, 'review'), /Chọn kết quả/)
})

test('only "could not reach" leaves the report open', () => {
  assert.deepEqual(
    [undefined, 'daGoiGiaDinh', 'huongDanDenVien', 'khongLienLacDuoc'].map((o) => closesReport(o as never)),
    [true, true, true, false],
  )
})

test('a hand-over never reads as somebody having seen it, and failures are said (M5-L19)', () => {
  assert.equal(
    sendLine({ channel: 'sms', handed: 3, failed: 1 }),
    'SMS: đã gửi cho 3 người, không gửi được cho 1 người',
  )
  assert.equal(sendLine({ channel: 'push', handed: 2, failed: 0 }), 'Thông báo đẩy: đã gửi cho 2 người')
  assert.equal(sendLine({ channel: 'sms', handed: 0, failed: 2 }), 'SMS: không gửi được cho ai (2 người)')
})

test('the history is one list by time, whatever the source; a send that reached nobody is marked', () => {
  const step = { level: 2, target: 'onDuty', cause: 'noRecipient', recipientCount: 0, at: ago(12) }
  const detail = {
    escalations: [step, { ...step, level: 3, target: 'head', cause: 'timeout', recipientCount: 1 }],
    sends: [
      { channel: 'push', level: 1, handed: 0, failed: 2, at: ago(16) },
      { channel: 'sms', level: 3, handed: 3, failed: 0, at: ago(11) },
    ],
    acknowledgement: { by: 'ĐD. Bình', at: ago(5), stillResponsible: true },
    reviews: [{ by: 'ĐD. Bình', at: ago(2), outcome: 'khongLienLacDuoc' }],
  }
  const lines = alertHistory(detail as never)
  assert.deepEqual(
    lines.map((l) => l.text),
    [
      'Thông báo đẩy: không gửi được cho ai (2 người)',
      'Bác sĩ trực không có ai nhận được',
      'chuyển tới trưởng khoa (1 người)',
      'SMS: đã gửi cho 3 người',
      'ĐD. Bình đã nhận',
      'ĐD. Bình, Không liên lạc được',
    ],
  )
  assert.deepEqual(
    lines.map((l) => !!l.failed),
    [true, false, false, false, false, false],
  )
  assert.deepEqual(alertHistory({ reviews: [] } as never), [])
})
