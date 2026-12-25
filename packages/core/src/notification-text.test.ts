// D-29, criterion h: what goes to a lock screen or an SMS names nobody and nothing medical (FR-1204, NFR-019).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { alertSms, inboxText, pushRoute, pushText } from './notification-text.ts'

const MEDICAL =
  /gan|ghép|ghep|bệnh|benh|triệu chứng|trieu chung|xét nghiệm|xet nghiem|thuốc|thuoc|nguy hiểm|nguy hiem|bé|trẻ/i

test('push and SMS: no medical word, no number, no link', () => {
  for (const text of [...Object.values(pushText), alertSms]) {
    assert.doesNotMatch(text, MEDICAL, text)
    assert.doesNotMatch(text, /\d|https?:|www\./, text)
  }
})

test('the SMS is one plain segment', () => {
  assert.ok(alertSms.length <= 160)
  assert.match(alertSms, /^[\x20-\x7e]+$/)
})

test('the list in the app holds no digit either: details come from the API', () => {
  for (const text of Object.values(inboxText)) assert.doesNotMatch(text, /\d/, text)
})

test('a tap: staff go to the alert or the visits, a family to its own list', () => {
  const notice = { id: 'n1', targetId: 'a1' }
  assert.deepEqual(pushRoute(true, { ...notice, kind: 'dangerAlert' }).params, { id: 'a1', alert: 'a1' })
  assert.equal(pushRoute(true, { ...notice, kind: 'appointmentChanged' }).pathname, '/staff/appointments')
  assert.equal(pushRoute(true, { ...notice, kind: 'documentRejected' }).pathname, '/staff')
  assert.deepEqual(pushRoute(false, { ...notice, kind: 'reportSeen' }).params, { open: 'n1' })
})
