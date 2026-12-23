import { activationBodySchema } from '@liver-care/contracts'
import { apiDown, callApi, invalidBody, readBody, reply } from '@/lib/bff/server'

type Ctx = { params: Promise<{ token: string }> }
const path = async (ctx: Ctx) => `/v1/auth/activation/${encodeURIComponent((await ctx.params).token)}`

/** FR-1004 (M2-L14): the invite link is the credential, so no session is involved; the BFF only relays. */
export async function GET(req: Request, ctx: Ctx) {
  try {
    return reply(await callApi(await path(ctx), { from: req.headers }))
  } catch {
    return apiDown()
  }
}

export async function POST(req: Request, ctx: Ctx) {
  const body = await readBody(req, activationBodySchema)
  if (!body) return invalidBody()
  try {
    return reply(await callApi(await path(ctx), { method: 'POST', body, from: req.headers }))
  } catch {
    return apiDown()
  }
}
