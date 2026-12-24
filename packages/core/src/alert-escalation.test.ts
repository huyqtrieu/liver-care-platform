// M5-L2: SRS 4.1e danger alert states and the escalation steps of FR-1207 (HZ-01, HZ-43, HZ-67).
// T below is a test value, not a proposal for the ward (OQ-032).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  type AlertStatusValue,
  alertTransition,
  type EscalationInput,
  firstDeadline,
  isDue,
  nextEscalation,
} from './alert-escalation.ts'

const T = 7 * 60_000
const NOW = Date.parse('2027-01-05T02:00:00.000Z')
const next = (level: number, reachable: number[], input: Partial<EscalationInput> = {}) =>
  nextEscalation({ level, reachable, ackTimeoutMs: T, now: NOW, ...input })

test('every state × action, written from SRS 4.1e', () => {
  const expected: Record<AlertStatusValue, Record<'ack' | 'resolve', unknown>> = {
    open: { ack: { ok: true, to: 'acknowledged' }, resolve: { ok: false, denial: 'notAcknowledged' } },
    acknowledged: { ack: { ok: true, to: 'acknowledged', unchanged: true }, resolve: { ok: true, to: 'resolved' } },
    resolved: { ack: { ok: false, denial: 'alreadyResolved' }, resolve: { ok: false, denial: 'alreadyResolved' } },
  }
  for (const from of Object.keys(expected) as AlertStatusValue[])
    for (const action of ['ack', 'resolve'] as const)
      assert.deepEqual(alertTransition(from, action), expected[from][action], `${from} ${action}`)
})

test('due at the deadline, not 1 ms before; never without a policy', () => {
  assert.equal(isDue(NOW, NOW - 1), false)
  assert.equal(isDue(NOW, NOW), true)
  assert.equal(isDue(null, Number.MAX_SAFE_INTEGER), false)
})

test('a new alert waits T from when the server got the report, or is due at once when level 1 is empty', () => {
  assert.equal(firstDeadline({ receivedAt: NOW, ackTimeoutMs: T, reachable: 2 }), NOW + T)
  assert.equal(firstDeadline({ receivedAt: NOW, ackTimeoutMs: T, reachable: 0 }), NOW)
})

test('moves up one level at a time and restarts T from now', () => {
  assert.deepEqual(next(1, [2, 1, 1]), {
    level: 2,
    escalateAt: NOW + T,
    exhausted: false,
    steps: [{ level: 2, cause: 'timeout', recipientCount: 1 }],
  })
})

test('a worker that was down for many T still moves one level only, with a full T ahead', () => {
  const late = next(1, [2, 1, 1], { now: NOW + 10 * T })
  assert.equal(late.level, 2)
  assert.equal(late.escalateAt, NOW + 11 * T)
})

test('an empty level is recorded and skipped at once (D-12)', () => {
  assert.deepEqual(next(1, [2, 0, 1]).steps, [
    { level: 2, cause: 'noRecipient', recipientCount: 0 },
    { level: 3, cause: 'timeout', recipientCount: 1 },
  ])
  assert.equal(next(1, [2, 0, 1]).exhausted, false)
})

test('the last level repeats every T and is marked exhausted (D-13)', () => {
  assert.deepEqual(next(3, [2, 1, 1]), {
    level: 3,
    escalateAt: NOW + T,
    exhausted: true,
    steps: [{ level: 3, cause: 'repeat', recipientCount: 1 }],
  })
})

test('an empty last level never repeats to nobody while another level has people', () => {
  assert.deepEqual(next(3, [2, 1, 0]).steps, [
    { level: 3, cause: 'noRecipient', recipientCount: 0 },
    { level: 2, cause: 'repeat', recipientCount: 1 },
  ])
  const r = next(1, [2, 0, 0])
  assert.deepEqual(r.steps.at(-1), { level: 1, cause: 'repeat', recipientCount: 2 })
  assert.equal(r.level, 3)
  assert.equal(r.exhausted, true)
})

test('nobody reachable anywhere: one pass, ends on the last level, exhausted', () => {
  const r = next(1, [0, 0, 0])
  assert.equal(r.level, 3)
  assert.equal(r.exhausted, true)
  assert.equal(r.escalateAt, NOW, 'tried again at the next pass, not after T')
  assert.deepEqual(
    r.steps.map((s) => `${s.level} ${s.cause}`),
    ['1 noRecipient', '2 noRecipient', '3 noRecipient', '3 repeat'],
  )
  assert.equal(r.steps.at(-1)?.recipientCount, 0)
})

test('an alert whose own level is empty records that before it moves on', () => {
  assert.deepEqual(next(1, [0, 1, 1]).steps, [
    { level: 1, cause: 'noRecipient', recipientCount: 0 },
    { level: 2, cause: 'passedOn', recipientCount: 1 },
  ])
})

test('a shorter chain loaded later: the level comes back to its end instead of failing', () => {
  const r = next(3, [2, 1])
  assert.equal(r.level, 2)
  assert.equal(r.exhausted, true)
})

test('refuses an empty chain and a T that is not positive', () => {
  assert.throws(() => next(1, []))
  for (const ackTimeoutMs of [0, -1, Number.NaN]) assert.throws(() => next(1, [1, 1], { ackTimeoutMs }))
})
