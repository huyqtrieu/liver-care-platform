import { callApi, withSession } from '@/lib/bff/server'

/** Who is signed in (M2-L4a `GET /v1/me`): name, role, status, team ids. */
export async function GET(req: Request) {
  return withSession((token) => callApi('/v1/me', { token, from: req.headers }))
}
