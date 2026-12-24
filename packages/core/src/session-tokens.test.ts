// M2-L4 (FR-1002, HZ-60): one refresh for every request waiting on an expired access token.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type ApiReply, authFailureOf, createSessionTokens, SessionEnded } from './session-tokens.ts'

const at = '2026-12-23T10:00:00.000Z'
const tokens = (n: number) => ({
  accessToken: `a${n}`,
  accessExpiresAt: at,
  refreshToken: `r${n}`,
  idleExpiresAt: at,
  sessionExpiresAt: at,
})
const unauthorized = (reason?: string): ApiReply => ({
  status: 401,
  body: { code: 'AUTH_REQUIRED', details: reason ? [{ path: 'reason', code: reason, message: '' }] : undefined },
})
const ok: ApiReply = { status: 200, body: { data: 1 } }

/** An API where only `valid` access tokens pass; refresh hands out the next pair after a tick. */
const fakeApi = (opts: { refreshReply?: (rt: string) => ApiReply | Promise<ApiReply> } = {}) => {
  let n = 1
  const state = { refreshCalls: 0, valid: new Set<string>() }
  const refresh = async (rt: string) => {
    state.refreshCalls++
    await new Promise((r) => setTimeout(r, 5))
    if (opts.refreshReply) return opts.refreshReply(rt)
    n++
    state.valid.add(`a${n}`)
    return { status: 200, body: tokens(n) }
  }
  const call = async (access: string): Promise<ApiReply> =>
    state.valid.has(access) ? ok : unauthorized('accessExpired')
  return { state, refresh, call }
}

test('authFailureOf: reads details.reason of a 401 only', () => {
  assert.equal(authFailureOf(unauthorized('idle')), 'idle')
  assert.equal(authFailureOf(unauthorized('nonsense')), undefined)
  assert.equal(authFailureOf(unauthorized()), undefined)
  assert.equal(authFailureOf({ status: 403, body: { details: [{ path: 'reason', code: 'idle' }] } }), undefined)
  assert.equal(authFailureOf({ status: 401, body: null }), undefined)
})

test('valid access token: no refresh, same tokens back', async () => {
  const api = fakeApi()
  api.state.valid.add('a1')
  const s = createSessionTokens({ refresh: api.refresh })
  const r = await s.run(tokens(1), api.call)
  assert.equal(r.reply.status, 200)
  assert.equal(r.refreshed, undefined)
  assert.equal(api.state.refreshCalls, 0)
})

test('accessExpired: one refresh, the call is retried with the new access token', async () => {
  const api = fakeApi()
  const s = createSessionTokens({ refresh: api.refresh })
  const r = await s.run(tokens(1), api.call)
  assert.equal(r.reply.status, 200)
  assert.equal(r.refreshed?.accessToken, 'a2')
  assert.equal(api.state.refreshCalls, 1)
})

test('5 concurrent requests with the same expired session → exactly 1 refresh', async () => {
  const api = fakeApi()
  const s = createSessionTokens({ refresh: api.refresh })
  const all = await Promise.all(Array.from({ length: 5 }, () => s.run(tokens(1), api.call)))
  assert.equal(api.state.refreshCalls, 1)
  assert.ok(all.every((r) => r.reply.status === 200 && r.refreshed?.refreshToken === 'r2'))
})

test('grace: a late request with the old refresh token reuses the result within graceMs, refreshes after it', async () => {
  let clock = 0
  const api = fakeApi()
  const s = createSessionTokens({ refresh: api.refresh, graceMs: 10_000, now: () => clock })
  await s.run(tokens(1), api.call)
  api.state.valid.clear() // the new access token expired too
  clock = 10_000
  const late = await s.run(tokens(1), async (a) => (a === 'a2' ? ok : unauthorized('accessExpired')))
  assert.equal(late.refreshed?.refreshToken, 'r2')
  assert.equal(api.state.refreshCalls, 1)
  clock = 10_001
  await s.run(tokens(1), api.call)
  assert.equal(api.state.refreshCalls, 2)
})

for (const reason of ['refreshReused', 'sessionMax', 'idle'] as const) {
  test(`call 401 ${reason} → SessionEnded(${reason}), no refresh`, async () => {
    const api = fakeApi()
    const s = createSessionTokens({ refresh: api.refresh })
    await assert.rejects(
      s.run(tokens(1), async () => unauthorized(reason)),
      (e: unknown) => e instanceof SessionEnded && e.reason === reason,
    )
    assert.equal(api.state.refreshCalls, 0)
  })

  test(`refresh 401 ${reason} → SessionEnded(${reason}) for every waiting request`, async () => {
    const api = fakeApi({ refreshReply: () => unauthorized(reason) })
    const s = createSessionTokens({ refresh: api.refresh })
    const runs = Array.from({ length: 3 }, () => s.run(tokens(1), api.call))
    for (const r of runs) await assert.rejects(r, (e: unknown) => e instanceof SessionEnded && e.reason === reason)
    assert.equal(api.state.refreshCalls, 1)
  })
}

test('401 without a reason (revoked, deactivated) → SessionEnded(invalid)', async () => {
  const s = createSessionTokens({ refresh: fakeApi().refresh })
  await assert.rejects(
    s.run(tokens(1), async () => unauthorized()),
    (e: unknown) => e instanceof SessionEnded && e.reason === 'invalid',
  )
})

test('refresh network failure: not SessionEnded, and the next request may refresh again', async () => {
  let fail = true
  const api = fakeApi()
  const refresh = async (rt: string) => {
    if (fail) throw new TypeError('fetch failed')
    return api.refresh(rt)
  }
  const s = createSessionTokens({ refresh })
  await assert.rejects(s.run(tokens(1), api.call), (e: unknown) => e instanceof TypeError)
  fail = false
  const r = await s.run(tokens(1), api.call)
  assert.equal(r.reply.status, 200)
})

test('refresh 503: concurrent requests share the failure, the next request refreshes again at once (AF-11)', async () => {
  let down = true
  const api = fakeApi()
  let calls = 0
  const refresh = async (rt: string): Promise<ApiReply> => {
    calls++
    return down ? { status: 503, body: { code: 'SERVICE_UNAVAILABLE' } } : api.refresh(rt)
  }
  const s = createSessionTokens({ refresh, now: () => 0 })
  const runs = await Promise.allSettled([s.run(tokens(1), api.call), s.run(tokens(1), api.call)])
  assert.ok(runs.every((r) => r.status === 'rejected' && !(r.reason instanceof SessionEnded)))
  assert.equal(calls, 1)
  down = false
  const r = await s.run(tokens(1), api.call)
  assert.equal(r.refreshed?.refreshToken, 'r2')
  assert.equal(calls, 2)
})

test('still accessExpired after the refresh → the 401 goes back to the caller, no second refresh', async () => {
  const api = fakeApi()
  const s = createSessionTokens({ refresh: api.refresh })
  const r = await s.run(tokens(1), async () => unauthorized('accessExpired'))
  assert.equal(r.reply.status, 401)
  assert.equal(api.state.refreshCalls, 1)
})

test('non-401 errors pass through untouched', async () => {
  const s = createSessionTokens({ refresh: fakeApi().refresh })
  const r = await s.run(tokens(1), async () => ({ status: 403, body: { code: 'SCOPE_DENIED' } }))
  assert.equal(r.reply.status, 403)
})
