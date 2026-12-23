import { authTokensSchema, reauthBodySchema } from '@liver-care/contracts'
import { authFailureOf } from '@liver-care/core'
import { cookies } from 'next/headers'
import {
  accessToken,
  apiDown,
  callApi,
  clearTokens,
  failure,
  invalidBody,
  readBody,
  reply,
  setTokens,
} from '@/lib/bff/server'

/**
 * FR-1009 reauth after idle (M2-L9): password + TOTP continue the same session (API M2-L3), so the page and its draft
 * stay. New cookies on success; the browser learns only the expiry times. Past the session cap the cookies go.
 */
export async function POST(req: Request) {
  const body = await readBody(req, reauthBodySchema)
  if (!body) return invalidBody()
  const store = await cookies()
  const token = accessToken(store)
  if (!token) return failure(401, 'AUTH_REQUIRED', 'Session ended')
  try {
    const r = await callApi('/v1/auth/reauth', { method: 'POST', body, token, from: req.headers })
    if (r.status !== 200) {
      if (authFailureOf(r) === 'sessionMax') clearTokens(store)
      return reply(r)
    }
    const tokens = authTokensSchema.parse(r.body)
    setTokens(store, tokens)
    return Response.json({ idleExpiresAt: tokens.idleExpiresAt, sessionExpiresAt: tokens.sessionExpiresAt })
  } catch {
    return apiDown()
  }
}
