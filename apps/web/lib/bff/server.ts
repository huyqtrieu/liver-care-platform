import type { AuthTokens, ErrorCode } from '@liver-care/contracts'
import {
  type ApiReply,
  activityHeader,
  createSessionTokens,
  SessionEnded,
  type SessionEndReason,
} from '@liver-care/core'
import { cookies } from 'next/headers'

/**
 * Server side of the web BFF (ADR-011, M2-L4). Tokens live only in httpOnly cookies set here; the browser never sees
 * them. Route handlers call `callApi` (no session) or `withSession` (access token, shared refresh on expiry).
 */

const ACCESS = 'lc_at'
const REFRESH = 'lc_rt'
// proxy.ts checks REFRESH ('lc_rt') by name for its optimistic redirect: rename both together.
// Headers from the browser that the API reads; nothing else is forwarded.
const FORWARDED = ['x-request-id', 'x-activity', 'idempotency-key']

const apiBase = () => {
  const base = process.env.API_BASE_URL
  if (!base) throw new Error('API_BASE_URL is not set')
  return base
}

export interface ApiCall {
  method?: string
  body?: unknown
  token?: string
  /** Incoming request headers, for the forwarded ones. */
  from?: Headers
}

export async function callApi(path: string, { method = 'GET', body, token, from }: ApiCall = {}): Promise<ApiReply> {
  const headers = new Headers({ accept: 'application/json' })
  if (body !== undefined) headers.set('content-type', 'application/json')
  if (token) headers.set('authorization', `Bearer ${token}`)
  for (const h of FORWARDED) {
    const v = from?.get(h)
    if (v) headers.set(h, v)
  }
  const res = await fetch(new URL(path, apiBase()), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  })
  const text = await res.text()
  let parsed: unknown = null
  try {
    parsed = text ? JSON.parse(text) : null
  } catch {
    // A non-JSON body (proxy error page) is never passed on.
  }
  return { status: res.status, body: parsed }
}

// no-store: replies carry health data and video tokens (M4-L10), never kept by the browser or a proxy.
export const reply = ({ status, body }: ApiReply) =>
  status === 204 || body === null
    ? new Response(null, { status })
    : Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

export const failure = (status: number, code: ErrorCode, message: string, reason?: string) =>
  Response.json(
    {
      statusCode: status,
      error: ({ 400: 'Bad Request', 401: 'Unauthorized' } as Record<number, string>)[status] ?? 'Service Unavailable',
      code,
      message,
      ...(reason ? { details: [{ path: 'reason', code: reason, message }] } : {}),
    },
    { status },
  )

const sessionEnded = (reason: SessionEndReason) =>
  failure(401, 'AUTH_REQUIRED', 'Session ended', reason === 'invalid' ? undefined : reason)

export const apiDown = () => failure(503, 'SERVICE_UNAVAILABLE', 'API unreachable')

/** Request body parsed by a contract schema; `undefined` when it is not JSON or does not match (values never echoed). */
export async function readBody<T>(req: Request, schema: { safeParse(v: unknown): { success: boolean; data?: T } }) {
  const parsed = schema.safeParse(await req.json().catch(() => undefined))
  return parsed.success ? (parsed.data as T) : undefined
}

export const invalidBody = () => failure(400, 'VALIDATION_FAILED', 'Invalid body')

type CookieStore = Awaited<ReturnType<typeof cookies>>

export function setTokens(store: CookieStore, tokens: AuthTokens) {
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/',
    // Both cookies live until the hard session cap; an expired access token is still needed to trigger the refresh.
    expires: new Date(tokens.sessionExpiresAt),
  }
  store.set(ACCESS, tokens.accessToken, options)
  store.set(REFRESH, tokens.refreshToken, options)
}

/** The session's access token, expired or not (reauth presents it, M2-L3). */
export const accessToken = (store: CookieStore) => store.get(ACCESS)?.value

export function clearTokens(store: CookieStore) {
  store.delete(ACCESS)
  store.delete(REFRESH)
}

// One instance per server process, shared by every route bundle and kept across dev reloads.
// shortcut: in-memory single-flight is per process; V1 runs one web container. Several replicas → sticky sessions.
const holder = globalThis as typeof globalThis & { lcSessions?: ReturnType<typeof createSessionTokens> }
holder.lcSessions ??= createSessionTokens({
  // A refresh is never the person's doing: `X-Activity: passive` (FR-1009, M2-L9).
  refresh: (refreshToken) =>
    callApi('/v1/auth/refresh', {
      method: 'POST',
      body: { refreshToken },
      from: new Headers(activityHeader('refresh')),
    }),
})
const sessions = holder.lcSessions

/**
 * Runs `call` with the session's access token. Expired access → one shared refresh, new cookies, one retry.
 * Session over (sessionMax, refreshReused, revoked) → cookies cleared, 401 with the reason. Idle keeps the cookies:
 * reauth (M2-L3/L9) continues the same session with them.
 */
export async function withSession(call: (accessToken: string) => Promise<ApiReply>): Promise<Response> {
  const store = await cookies()
  const accessToken = store.get(ACCESS)?.value
  const refreshToken = store.get(REFRESH)?.value
  if (!accessToken || !refreshToken) return sessionEnded('invalid')
  try {
    const { reply: r, refreshed } = await sessions.run({ accessToken, refreshToken }, call)
    if (refreshed) setTokens(store, refreshed)
    return reply(r)
  } catch (e) {
    if (e instanceof SessionEnded) {
      if (e.reason !== 'idle') clearTokens(store)
      return sessionEnded(e.reason)
    }
    return apiDown()
  }
}
