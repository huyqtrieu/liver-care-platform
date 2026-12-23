// M2-L8c (GAP-24, HZ-55): every link status, a 429 and a blocked account map to their own message. Wording: proposal.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'

// Core src imports are extensionless ('./labels'); resolve them to the .ts file as core.test.ts does.
registerHooks({ resolve: (s, c, next) => next(s.startsWith('./') && !/\.[cm]?[jt]s$/.test(s) ? `${s}.ts` : s, c) })
const { otpSupport, signInNotice } = await import('./signInNotice.ts')

type Outcome = Parameters<typeof signInNotice>[0]
const titleOf = (o: Outcome) => signInNotice(o)?.title

test('an active link goes on, whatever the other links say', () => {
  assert.equal(signInNotice({ kind: 'signedIn', linkStatuses: ['active'] }), null)
  assert.equal(signInNotice({ kind: 'signedIn', linkStatuses: ['revoked', 'active', 'pending'] }), null)
})

test('each of the five other statuses and "no link" has its own message', () => {
  const titles = ['invited', 'pending', 'reconfirm', 'revoked', 'expired'].map((s) =>
    titleOf({ kind: 'signedIn', linkStatuses: [s as 'invited'] }),
  )
  const none = titleOf({ kind: 'signedIn', linkStatuses: [] })
  assert.equal(new Set([...titles, none]).size, 6)
  assert.match(none ?? '', /chưa được liên kết/)
  assert.match(titleOf({ kind: 'signedIn', linkStatuses: ['pending'] }) ?? '', /chờ khoa xác minh/)
  assert.match(titleOf({ kind: 'signedIn', linkStatuses: ['revoked'] }) ?? '', /thu hồi/)
})

test('several links, none active: the one the person can act on soonest speaks', () => {
  assert.match(titleOf({ kind: 'signedIn', linkStatuses: ['revoked', 'pending'] }) ?? '', /chờ khoa xác minh/)
  assert.match(titleOf({ kind: 'signedIn', linkStatuses: ['expired', 'reconfirm', 'invited'] }) ?? '', /xác nhận lại/)
  assert.match(titleOf({ kind: 'signedIn', linkStatuses: ['revoked', 'expired'] }) ?? '', /hết hạn/)
})

test('429 states the wait in words from retryAfter', () => {
  assert.match(signInNotice({ kind: 'rateLimited', retryAfterSec: 1 })?.body ?? '', /1 giây/)
  assert.match(signInNotice({ kind: 'rateLimited', retryAfterSec: 3300 })?.body ?? '', /55 phút/)
  assert.match(signInNotice({ kind: 'rateLimited', retryAfterSec: 3600 })?.body ?? '', /1 giờ/)
})

test('an account that is not active: invited reads like an inactive link, locked asks to call', () => {
  assert.match(signInNotice({ kind: 'account', status: 'invited' })?.title ?? '', /chưa được kích hoạt/)
  for (const status of ['locked', 'deactivated'])
    assert.match(signInNotice({ kind: 'account', status })?.title ?? '', /khóa/)
})

test('the support line names the department number and the emergency route', () => {
  assert.equal(otpSupport.label, 'Không nhận được mã?')
  assert.match(otpSupport.body, /115/)
  assert.ok(otpSupport.phone.length > 0)
})
