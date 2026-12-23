import { mfaChallengeSchema, staffLoginBodySchema } from '@liver-care/contracts'
import { apiDown, callApi, invalidBody, readBody, reply } from '@/lib/bff/server'

/** FR-1001 step 1 → the MFA challenge (no session yet, no cookie). Every failure is the API's single 401. */
export async function POST(req: Request) {
  const body = await readBody(req, staffLoginBodySchema)
  if (!body) return invalidBody()
  try {
    const r = await callApi('/v1/auth/staff/login', { method: 'POST', body, from: req.headers })
    if (r.status !== 200) return reply(r)
    return Response.json(mfaChallengeSchema.parse(r.body))
  } catch {
    return apiDown()
  }
}
