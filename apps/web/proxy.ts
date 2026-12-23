import { type NextRequest, NextResponse } from 'next/server'

/**
 * Optimistic check only: no session cookie, no page. It does not prove who the user is;
 * Shell guards each route by permission and the API checks scope on every call.
 * Real mode (M2-L4): the BFF's httpOnly refresh cookie (`lc_rt`, lib/bff/server.ts); mock mode: the demo cookie.
 */
// Inline flag (same as lib/mode.ts REAL_AUTH): importing lib/mode would pull the whole mock into the proxy bundle.
const SESSION_COOKIE = process.env.NEXT_PUBLIC_BFF === '1' ? 'lc_rt' : 'lc_demo'

export function proxy(request: NextRequest) {
  if (request.cookies.get(SESSION_COOKIE)?.value) return NextResponse.next()
  const { pathname, search } = request.nextUrl
  const url = new URL('/login', request.url)
  if (pathname !== '/') url.searchParams.set('next', pathname + search)
  return NextResponse.redirect(url)
}

export const config = {
  matcher: [
    '/((?!login|activate|api|_next|icon\\.svg|apple-icon\\.png|demo-docs|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico|txt|pdf)$).*)',
  ],
}
