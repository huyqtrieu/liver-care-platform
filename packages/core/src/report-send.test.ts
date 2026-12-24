// M5-L10b: the family app never says more than the server confirmed (HZ-03, HZ-40, HZ-70, HZ-71).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { attemptFor, guidanceOf, receiptText, sendFailure, sendStateText } from './report-send.ts'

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
