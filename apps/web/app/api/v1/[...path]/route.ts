import { callApi, withSession } from '@/lib/bff/server'

/** Pass-through to `apps/api` /v1 for the vertical slices after M2-L4 (GAP-28): same method, query and JSON body. */
async function forward(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params
  const { search } = new URL(req.url)
  const target = `/v1/${path.map(encodeURIComponent).join('/')}${search}`
  const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await req.json().catch(() => undefined)
  return withSession((token) => callApi(target, { method: req.method, body, token, from: req.headers }))
}

export { forward as DELETE, forward as GET, forward as PATCH, forward as POST, forward as PUT }
