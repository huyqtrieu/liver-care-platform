import type { MfaChallenge, ReauthBody, StaffLoginBody, StaffMfaBody } from '@liver-care/contracts'
import { bff } from './fetch'

/** Expiry times only: the tokens stay in the BFF's httpOnly cookies (ADR-011). */
export type SessionTimes = { idleExpiresAt: string; sessionExpiresAt: string }

export const login = (body: StaffLoginBody) => bff<MfaChallenge>('/api/auth/login', { body, session: false })

export const verifyMfa = (body: StaffMfaBody) => bff<SessionTimes>('/api/auth/mfa', { body, session: false })

export const logout = () => bff<void>('/api/auth/logout', { method: 'POST', session: false })

/** FR-1009 after idle (M2-L9): same session, new tokens. 401 = wrong answer here, not a session that ended. */
export const reauth = (body: ReauthBody) => bff<SessionTimes>('/api/auth/reauth', { body, session: false })
