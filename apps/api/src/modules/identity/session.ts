import { authPolicy } from '@liver-care/core'

/** Staff idle limit (SRS 6.8: 15 minutes, FR-1009). */
export const IDLE_MS = authPolicy.staffIdleMin * 60_000

/** Idle once `staffIdleMin` has passed since the last interactive request; reauth (M2) is the only way back. */
export const isIdle = (lastActivityAt: Date, now: Date): boolean => now.getTime() - lastActivityAt.getTime() >= IDLE_MS

/** `X-Activity: passive` marks background polling, which must not keep a session alive (FR-1009, contracts). */
export const isInteractive = (header: string | string[] | undefined): boolean => header !== 'passive'
