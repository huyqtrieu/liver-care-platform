import { IDLE_MS } from '@liver-care/core'

/**
 * Client copy of the server's idle deadline (FR-1009, M2-L9): moved by every interactive BFF request that succeeded
 * (the API moved `lastActivityAt` then) and by token responses (`idleExpiresAt`). IdleGuard reads it every second.
 */
let idleExpiresAt = 0
let locked = false
const subs = new Set<() => void>()
const emit = () => {
  for (const f of subs) f()
}

export const idleClock = {
  expiresAt: () => idleExpiresAt,
  isLocked: () => locked,
  /** An interactive request that left at `startedAt` succeeded; never moves the deadline back. */
  touch(startedAt: number) {
    idleExpiresAt = Math.max(idleExpiresAt, startedAt + IDLE_MS)
    emit()
  },
  /** A token response (sign-in, reauth) states the deadline itself. */
  set(iso: string) {
    idleExpiresAt = new Date(iso).getTime()
    locked = false
    emit()
  },
  /** The API answered 401 `idle`: lock now, whatever the local clock says. */
  lock() {
    locked = true
    emit()
  },
  subscribe(f: () => void) {
    subs.add(f)
    return () => void subs.delete(f)
  },
}
