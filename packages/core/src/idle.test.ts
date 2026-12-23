// M2-L9 (FR-1009, HZ-60): idle phases at the minute-13 and minute-15 boundaries; X-Activity per request kind.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'

registerHooks({ resolve: (s, c, next) => next(s.startsWith('./') && !/\.[cm]?[jt]s$/.test(s) ? `${s}.ts` : s, c) })
const { activityHeader, IDLE_MS, idlePhase } = await import('./idle.ts')

const start = Date.UTC(2026, 11, 23, 8, 0, 0)
const expires = start + IDLE_MS
const at = (min: number, sec = 0) => start + (min * 60 + sec) * 1000

test('15 min idle window: active until 12:59, warning from 13:00, still open at 14:59, locked at 15:00', () => {
  assert.equal(idlePhase(expires, at(12, 59)).phase, 'active')
  assert.equal(idlePhase(expires, at(13)).phase, 'warning')
  assert.equal(idlePhase(expires, at(14, 59)).phase, 'warning')
  assert.equal(idlePhase(expires, at(14, 59)).msLeft, 1000)
  assert.deepEqual(idlePhase(expires, at(15)), { phase: 'locked', msLeft: 0 })
  assert.equal(idlePhase(expires, at(40)).phase, 'locked')
})

test('X-Activity: only what the person did goes without "passive"', () => {
  assert.deepEqual(activityHeader('interactive'), {})
  for (const kind of ['polling', 'background', 'refresh'] as const)
    assert.deepEqual(activityHeader(kind), { 'x-activity': 'passive' }, kind)
})
