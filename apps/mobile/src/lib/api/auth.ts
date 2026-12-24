import type { AuthTokens, MeResponse, MfaChallenge, OtpSent, PatientSignIn } from '@liver-care/contracts'
import { RateLimitedError } from '@liver-care/core'
import { pushSignedOut } from '../push'
import { ApiError, api, publicApi, withAccessToken } from './client'
import { tokenStore } from './tokens'

/** M2-L5 staff sign-in and the caregiver OTP of M2-L8b, against the real API. Same calls for every role. */
export const staffLogin = (username: string, password: string) =>
  publicApi<MfaChallenge>('/v1/auth/staff/login', { body: { username, password } })

export async function staffMfa(challengeToken: string, code: string): Promise<void> {
  await tokenStore.set(await publicApi<AuthTokens>('/v1/auth/staff/mfa', { body: { challengeToken, code } }))
}

/** Who is signed in: the role comes from here, never from the client. */
export const me = (kind: 'interactive' | 'background' = 'interactive') => api<MeResponse>('/v1/me', { kind })

export async function logout(): Promise<void> {
  // The local pair goes even when the API is unreachable: a failed call never keeps the person signed in.
  const told = await api<void>('/v1/auth/logout', { method: 'POST' }).then(
    () => true,
    () => false,
  )
  await tokenStore.clear()
  // Without an answer the phone would go on ringing for this account (D-27).
  await pushSignedOut(told)
}

/** FR-1009 after idle: password + TOTP continue the same session with a new pair. */
export async function reauth(password: string, code: string): Promise<void> {
  await tokenStore.set(
    await withAccessToken<AuthTokens>('/v1/auth/reauth', { method: 'POST', body: { password, code } }),
  )
}

export async function requestOtp(phone: string): Promise<OtpSent> {
  try {
    return await publicApi<OtpSent>('/v1/auth/patient/otp', { body: { phone } })
  } catch (e) {
    if (e instanceof ApiError && e.status === 429) throw new RateLimitedError(e.retryAfter ?? 60)
    throw e
  }
}

/** Right code → caregiver session stored; the link statuses tell the screen what to say (M2-L8c). */
export async function verifyOtp(phone: string, code: string): Promise<PatientSignIn['linkStatuses']> {
  const { linkStatuses, ...tokens } = await publicApi<PatientSignIn>('/v1/auth/patient/otp/verify', {
    body: { phone, code },
  })
  await tokenStore.set(tokens)
  return linkStatuses
}
