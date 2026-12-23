// M2-L10 (NFR-019, SRS 6.8): the staff app locks after 5 min in the background, not before.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'

registerHooks({ resolve: (s, c, next) => next(s.startsWith('./') && !/\.[cm]?[jt]s$/.test(s) ? `${s}.ts` : s, c) })
const { lockOnReturn } = await import('./app-lock.ts')

test('background 4:59 → no lock; 5:00 → lock; never backgrounded → no lock', () => {
  const t0 = Date.UTC(2026, 11, 23, 8)
  assert.equal(lockOnReturn(t0, t0 + (4 * 60 + 59) * 1000), false)
  assert.equal(lockOnReturn(t0, t0 + 5 * 60_000), true)
  assert.equal(lockOnReturn(undefined, t0), false)
})
