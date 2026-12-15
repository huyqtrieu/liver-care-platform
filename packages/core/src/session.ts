import type { Me } from './types'

// [mock] in-memory principal. [backend] derive it from a 15-min access token on every request.
let me: Me | undefined
const subs = new Set<() => void>()

export const auth = {
  get: (): Me | undefined => me,
  set(next?: Me) {
    me = next
    subs.forEach((f) => f())
  },
  subscribe(f: () => void) {
    subs.add(f)
    return () => void subs.delete(f)
  },
}

export class ForbiddenError extends Error {}
export class AuthError extends Error {}
