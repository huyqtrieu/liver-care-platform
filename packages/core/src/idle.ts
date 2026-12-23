import { authPolicy } from './access'

/**
 * FR-1009 (M2-L9, L10 reuses it): idle lock of a staff session, decided from the server's `idleExpiresAt` (token
 * responses) or from the time of the last interactive request + 15 min. Warning from minute 13, lock at minute 15.
 */
export const IDLE_MS = authPolicy.staffIdleMin * 60_000
export const IDLE_WARN_MS = authPolicy.staffIdleWarnMin * 60_000

export type IdlePhase = 'active' | 'warning' | 'locked'

export function idlePhase(idleExpiresAt: number, now: number): { phase: IdlePhase; msLeft: number } {
  const msLeft = idleExpiresAt - now
  if (msLeft <= 0) return { phase: 'locked', msLeft: 0 }
  return { phase: msLeft <= IDLE_MS - IDLE_WARN_MS ? 'warning' : 'active', msLeft }
}

/** What kind of request a client sends: only what the person did counts as activity (FR-1009). */
export type RequestKind = 'interactive' | 'polling' | 'background' | 'refresh'

/** `X-Activity` header for a request: `passive` for everything the person did not start (polling, refresh, prefetch). */
export const activityHeader = (kind: RequestKind): Record<string, string> =>
  kind === 'interactive' ? {} : { 'x-activity': 'passive' }
