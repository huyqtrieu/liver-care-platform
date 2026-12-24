import {
  type AuthFailureReason,
  type AuthTokens,
  authFailureReasonSchema,
  authTokensSchema,
} from '@liver-care/contracts'

/**
 * M2-L4 (FR-1002, HZ-60): refresh an expired access token once for every request waiting on it. Pure: the web BFF and
 * the mobile client (M2-L5) pass their own HTTP call. Two parallel refreshes with the same refresh token would look like
 * reuse to the API and revoke the whole session family, so requests holding the same refresh token share one refresh.
 */

/** A response as the caller saw it: HTTP status + parsed JSON body (error envelope on failure). */
export interface ApiReply {
  status: number
  body: unknown
}

/** The session is over: sign in again. `invalid` = 401 without a known reason (revoked, deactivated, unknown token). */
export type SessionEndReason = Exclude<AuthFailureReason, 'accessExpired'> | 'invalid'

export class SessionEnded extends Error {
  readonly reason: SessionEndReason
  constructor(reason: SessionEndReason) {
    super(`Session ended: ${reason}`)
    this.name = 'SessionEnded'
    this.reason = reason
  }
}

/** `details[].code` of the `reason` entry of a 401 envelope (ADR-010), if it is one the contract knows. */
export const authFailureOf = (reply: ApiReply): AuthFailureReason | undefined => {
  if (reply.status !== 401) return undefined
  const details = (reply.body as { details?: { path?: unknown; code?: unknown }[] } | null)?.details
  const code = Array.isArray(details) ? details.find((d) => d?.path === 'reason')?.code : undefined
  const parsed = authFailureReasonSchema.safeParse(code)
  return parsed.success ? parsed.data : undefined
}

const ended = (reply: ApiReply): SessionEndReason | undefined => {
  if (reply.status !== 401) return undefined
  const reason = authFailureOf(reply)
  return reason === 'accessExpired' ? undefined : (reason ?? 'invalid')
}

export interface SessionTokensOptions {
  /** POST /v1/auth/refresh with this refresh token. Throws only on network failure. */
  refresh: (refreshToken: string) => Promise<ApiReply>
  /** How long a finished refresh still answers requests that left with the old cookie. Default 10 s. */
  graceMs?: number
  now?: () => number
}

export function createSessionTokens({ refresh, graceMs = 10_000, now = Date.now }: SessionTokensOptions) {
  // Keyed by the refresh token being spent. `settledAt` is set once the refresh finishes; entries past grace are dropped.
  const flights = new Map<string, { promise: Promise<AuthTokens>; settledAt?: number }>()

  const refreshOnce = (refreshToken: string): Promise<AuthTokens> => {
    const t = now()
    for (const [k, f] of flights) if (f.settledAt !== undefined && t - f.settledAt > graceMs) flights.delete(k)
    const hit = flights.get(refreshToken)
    if (hit) return hit.promise
    const flight: { promise: Promise<AuthTokens>; settledAt?: number } = {
      promise: refresh(refreshToken).then(
        (reply) => {
          flight.settledAt = now()
          // Outage (e.g. 503): forget it like a network failure, or every request within grace gets the stale error.
          if (reply.status !== 200 && reply.status !== 401) flights.delete(refreshToken)
          const end = reply.status === 401 ? (ended(reply) ?? 'invalid') : undefined
          if (end) throw new SessionEnded(end)
          return authTokensSchema.parse(reply.body)
        },
        (err: unknown) => {
          // Network failure: forget it so the next request may try again; the session is not over.
          flights.delete(refreshToken)
          throw err
        },
      ),
    }
    flights.set(refreshToken, flight)
    return flight.promise
  }

  return {
    /**
     * Calls `call` with the access token; on 401 `accessExpired` refreshes (shared) and calls once more. Any other 401
     * throws `SessionEnded`. `refreshed` is set only after a refresh: the caller stores the new pair.
     */
    async run<R extends ApiReply>(
      tokens: Pick<AuthTokens, 'accessToken' | 'refreshToken'>,
      call: (accessToken: string) => Promise<R>,
    ): Promise<{ reply: R; refreshed?: AuthTokens }> {
      const first = await call(tokens.accessToken)
      const firstEnd = ended(first)
      if (firstEnd) throw new SessionEnded(firstEnd)
      if (authFailureOf(first) !== 'accessExpired') return { reply: first }
      const next = await refreshOnce(tokens.refreshToken)
      const second = await call(next.accessToken)
      const secondEnd = ended(second)
      if (secondEnd) throw new SessionEnded(secondEnd)
      // A second accessExpired goes back to the caller as a 401: never loop.
      return { reply: second, refreshed: next }
    },
  }
}
