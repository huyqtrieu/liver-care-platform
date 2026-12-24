import type { ErrorEnvelope } from '@liver-care/contracts'
import { activityHeader, clockOffsetMs, type RequestKind } from '@liver-care/core'
import { idleClock } from './idle'

/** A BFF error with the API's contract `code` (ADR-010); callers branch on `code` and `status`, never on `message`. */
export class BffError extends Error {
  readonly status: number
  readonly code?: ErrorEnvelope['code']
  /** `path:code` of each `details` entry (field-level reasons on 400). */
  readonly details: string[]
  /** `details` code of the `reason` entry of a 401 (`idle`, `sessionMax`, …). */
  readonly reason?: string
  /** Seconds, on 429. */
  readonly retryAfter?: number
  constructor(
    status: number,
    code?: ErrorEnvelope['code'],
    details: ErrorEnvelope['details'] = [],
    retryAfter?: number,
  ) {
    super(code ?? `HTTP ${status}`)
    this.name = 'BffError'
    this.status = status
    this.code = code
    this.details = details.map((d) => `${d.path}:${d.code}`)
    this.reason = details.find((d) => d.path === 'reason')?.code
    this.retryAfter = retryAfter
  }
}

const READ_TIMEOUT_MS = 15_000

let clockOffset: number | null = null
/** Server time from the last BFF response's `Date` header (D-31); `null` until one arrived (then the server decides). */
export const serverNow = () => (clockOffset === null ? null : Date.now() + clockOffset)

let onSessionEnded: (() => void) | undefined
/** Called once per 401 from a session route: the session is gone (idle, cap, reuse, revoked). */
export const whenSessionEnds = (f: () => void) => {
  onSessionEnded = f
}

/**
 * Browser → BFF (same origin; cookies travel by themselves). The BFF already refreshed an expired access token, so a
 * 401 here means the session is over — except `idle`, which locks the screen for reauth (FR-1009, M2-L9). `session:
 * false` for the sign-in steps, where 401 is just a wrong answer. `kind`: what the person did is `interactive` (the
 * default for a call made from a click or a submit); polling and prefetch pass `polling`/`background` (`passive`).
 */
export async function bff<T>(
  path: string,
  init: {
    method?: string
    body?: unknown
    session?: boolean
    kind?: RequestKind
    headers?: Record<string, string>
  } = {},
) {
  const kind = init.kind ?? 'interactive'
  const startedAt = Date.now()
  const res = await fetch(path, {
    method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
    headers: {
      ...init.headers,
      ...activityHeader(kind),
      ...(init.body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    credentials: 'same-origin',
    cache: 'no-store',
    // A read that never ends would stop the alert watch without a word (HZ-60). Writes may take their time.
    signal: init.method || init.body !== undefined ? undefined : AbortSignal.timeout(READ_TIMEOUT_MS),
  })
  clockOffset = clockOffsetMs(res.headers.get('date')) ?? clockOffset
  if (res.ok) {
    if (kind === 'interactive') idleClock.touch(startedAt)
    return (res.status === 204 ? undefined : await res.json()) as T
  }
  const env = (await res.json().catch(() => null)) as Partial<ErrorEnvelope> | null
  const err = new BffError(res.status, env?.code, env?.details, env?.retryAfter)
  if (res.status === 401 && init.session !== false) {
    if (err.reason === 'idle') idleClock.lock()
    else onSessionEnded?.()
  }
  throw err
}
