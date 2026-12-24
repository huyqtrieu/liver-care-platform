import type { ErrorEnvelope } from '@liver-care/contracts'
import {
  type ApiReply,
  activityHeader,
  clockOffsetMs,
  createSessionTokens,
  type RequestKind,
  SessionEnded,
} from '@liver-care/core'
import { API_BASE } from './mode'
import { tokenStore } from './tokens'

/** A failed call with the contract `code` (ADR-010); screens branch on `code`, `status`, `reason`, never on text. */
export class ApiError extends Error {
  readonly status: number
  readonly code?: ErrorEnvelope['code']
  /** `path:code` of each `details` entry. */
  readonly details: string[]
  readonly reason?: string
  readonly retryAfter?: number
  constructor(status: number, envelope?: Partial<ErrorEnvelope> | null) {
    super(envelope?.code ?? `HTTP ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.code = envelope?.code
    this.details = (envelope?.details ?? []).map((d) => `${d.path}:${d.code}`)
    this.reason = envelope?.details?.find((d) => d.path === 'reason')?.code
    this.retryAfter = envelope?.retryAfter
  }
}

type Init = { method?: string; body?: unknown; kind?: RequestKind; headers?: Record<string, string> }

// React Native sets no request timeout: without one a dead connection keeps the screen waiting for ever.
const TIMEOUT_MS = 15_000

let offsetMs: number | null = null
/** Server time − device time from the last response's `Date` header (D-31); `null` until one is read. */
export const serverClockOffset = () => offsetMs

async function raw(
  path: string,
  { method, body, kind = 'interactive', headers }: Init,
  token?: string,
): Promise<ApiReply> {
  if (!API_BASE) throw new Error('EXPO_PUBLIC_API_BASE_URL is not set')
  const res = await fetch(`${API_BASE.replace(/\/$/, '')}${path}`, {
    method: method ?? (body === undefined ? 'GET' : 'POST'),
    headers: {
      accept: 'application/json',
      ...activityHeader(kind),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  offsetMs = clockOffsetMs(res.headers.get('date')) ?? offsetMs
  const text = await res.text()
  let parsed: unknown = null
  try {
    parsed = text ? JSON.parse(text) : null
  } catch {
    // A non-JSON body (proxy error page) is never passed on.
  }
  return { status: res.status, body: parsed }
}

const unwrap = <T>(r: ApiReply): T => {
  if (r.status >= 200 && r.status < 300) return r.body as T
  throw new ApiError(r.status, r.body as Partial<ErrorEnvelope> | null)
}

// One refresh for every request holding the same refresh token (single-flight, HZ-55 / HZ-60): two parallel refreshes
// would look like reuse to the API and end the session.
const sessions = createSessionTokens({
  refresh: (refreshToken) => raw('/v1/auth/refresh', { method: 'POST', body: { refreshToken }, kind: 'refresh' }),
})

let onEnded: (() => void) | undefined
let onIdle: (() => void) | undefined
/** The session is over (12 h cap, reuse, revoked, signed out elsewhere): back to sign-in. */
export const whenSessionEnds = (f: () => void) => {
  onEnded = f
}
/** 401 `idle` (staff, FR-1009): lock for reauth; the tokens stay, reauth continues the same session. */
export const whenIdle = (f: () => void) => {
  onIdle = f
}

// An unreadable store (phone still locked) is not a signed-out person: fail this call, keep the session.
const storedTokens = () =>
  tokenStore.get().catch(() => {
    throw new ApiError(0, { code: 'SERVICE_UNAVAILABLE' })
  })

/**
 * Authenticated call. `kind`: what the person did is `interactive` (default); polling and prefetch pass `polling` /
 * `background` (`X-Activity: passive`, FR-1009). An expired access token is refreshed once, shared, then retried.
 */
export async function api<T>(path: string, init: Init = {}): Promise<T> {
  const tokens = await storedTokens()
  if (!tokens) {
    onEnded?.()
    throw new ApiError(401, { code: 'AUTH_REQUIRED' })
  }
  try {
    const { reply, refreshed } = await sessions.run(tokens, (at) => raw(path, init, at))
    if (refreshed) await tokenStore.set(refreshed)
    return unwrap<T>(reply)
  } catch (e) {
    if (!(e instanceof SessionEnded)) {
      if (e instanceof ApiError) throw e
      throw new ApiError(0, { code: 'SERVICE_UNAVAILABLE' })
    }
    if (e.reason === 'idle') onIdle?.()
    else {
      await tokenStore.clear()
      onEnded?.()
    }
    throw new ApiError(401, { code: 'AUTH_REQUIRED', details: [{ path: 'reason', code: e.reason, message: e.reason }] })
  }
}

/** Background helper (polling, prefetch): never counts as the person's activity. */
export const apiBackground = <T>(path: string) => api<T>(path, { kind: 'polling' })

/** Sign-in steps: no session yet; 401 is a wrong answer here, not an ended session. */
export const publicApi = async <T>(path: string, init: Init = {}): Promise<T> => {
  try {
    return unwrap<T>(await raw(path, init))
  } catch (e) {
    if (e instanceof ApiError) throw e
    throw new ApiError(0, { code: 'SERVICE_UNAVAILABLE' })
  }
}

/** Reauth (FR-1009) presents the session's own access token, expired or not; no refresh in between. */
export const withAccessToken = async <T>(path: string, init: Init): Promise<T> => {
  const tokens = await storedTokens()
  if (!tokens) throw new ApiError(401, { code: 'AUTH_REQUIRED' })
  try {
    return unwrap<T>(await raw(path, init, tokens.accessToken))
  } catch (e) {
    if (e instanceof ApiError) throw e
    throw new ApiError(0, { code: 'SERVICE_UNAVAILABLE' })
  }
}
