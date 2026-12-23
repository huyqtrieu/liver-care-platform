import { authTokensSchema, staffMfaBodySchema } from '@liver-care/contracts'
import { cookies } from 'next/headers'
import { apiDown, callApi, invalidBody, readBody, reply, setTokens } from '@/lib/bff/server'

/** FR-1001 step 2: the token pair goes into httpOnly cookies; the browser only learns the expiry times. */
export async function POST(req: Request) {
  const body = await readBody(req, staffMfaBodySchema)
  if (!body) return invalidBody()
  try {
    const r = await callApi('/v1/auth/staff/mfa', { method: 'POST', body, from: req.headers })
    if (r.status !== 200) return reply(r)
    const tokens = authTokensSchema.parse(r.body)
    setTokens(await cookies(), tokens)
    return Response.json({ idleExpiresAt: tokens.idleExpiresAt, sessionExpiresAt: tokens.sessionExpiresAt })
  } catch {
    return apiDown()
  }
}
