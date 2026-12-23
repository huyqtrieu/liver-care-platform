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

/** 429 on asking for a code (FR-1005): the wait comes from the server (`retryAfter`, seconds). */
export class RateLimitedError extends Error {
  readonly retryAfterSec: number
  constructor(retryAfterSec: number) {
    super('Bạn đã yêu cầu mã quá nhiều lần.')
    this.retryAfterSec = retryAfterSec
  }
}

/** Right code, but the account is not `active` (403 ACCOUNT_LOCKED with its status, M2-L8b). */
export class AccountStatusError extends Error {
  readonly status: string
  constructor(status: string) {
    super('Tài khoản chưa dùng được.')
    this.status = status
  }
}
