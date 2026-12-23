import type { ErrorEnvelope } from '@liver-care/contracts'

/** A BFF error with the API's contract `code` (ADR-010); callers branch on `code` and `status`, never on `message`. */
export class BffError extends Error {
  readonly status: number
  readonly code?: ErrorEnvelope['code']
  /** `path:code` of each `details` entry (field-level reasons on 400). */
  readonly details: string[]
  constructor(status: number, code?: ErrorEnvelope['code'], details: ErrorEnvelope['details'] = []) {
    super(code ?? `HTTP ${status}`)
    this.name = 'BffError'
    this.status = status
    this.code = code
    this.details = details.map((d) => `${d.path}:${d.code}`)
  }
}

let onSessionEnded: (() => void) | undefined
/** Called once per 401 from a session route: the session is gone (idle, cap, reuse, revoked). */
export const whenSessionEnds = (f: () => void) => {
  onSessionEnded = f
}

/**
 * Browser → BFF (same origin; cookies travel by themselves). The BFF already refreshed an expired access token, so a
 * 401 here means the session is over. `session: false` for the sign-in steps, where 401 is just a wrong answer.
 */
export async function bff<T>(path: string, init: { method?: string; body?: unknown; session?: boolean } = {}) {
  const res = await fetch(path, {
    method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
    headers: init.body === undefined ? undefined : { 'content-type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    credentials: 'same-origin',
    cache: 'no-store',
  })
  if (res.ok) return (res.status === 204 ? undefined : await res.json()) as T
  const env = (await res.json().catch(() => null)) as Partial<ErrorEnvelope> | null
  if (res.status === 401 && init.session !== false) onSessionEnded?.()
  throw new BffError(res.status, env?.code, env?.details)
}
