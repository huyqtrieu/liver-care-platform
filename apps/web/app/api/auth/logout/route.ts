import { cookies } from 'next/headers'
import { callApi, clearTokens, withSession } from '@/lib/bff/server'

/** Revokes the session's refresh family at the API (M2-L4a); the cookies go even when the API call fails. */
export async function POST(req: Request) {
  const res = await withSession((token) => callApi('/v1/auth/logout', { method: 'POST', token, from: req.headers }))
  clearTokens(await cookies())
  return res.status === 503 ? res : new Response(null, { status: 204 })
}
