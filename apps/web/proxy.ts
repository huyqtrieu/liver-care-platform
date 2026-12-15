import { NextResponse, type NextRequest } from 'next/server'

/**
 * Optimistic check only: no demo cookie, no page. It does not prove who the user is;
 * Shell guards each route by permission and the API checks scope on every call.
 * [backend] verify the session server-side; the AI route does its own check.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.get('gan_demo')?.value) return NextResponse.next()
  const { pathname, search } = request.nextUrl
  const url = new URL('/dang-nhap', request.url)
  if (pathname !== '/') url.searchParams.set('next', pathname + search)
  return NextResponse.redirect(url)
}

export const config = {
  matcher: ['/((?!dang-nhap|kich-hoat|api|_next|icon\\.svg|apple-icon\\.png|demo-docs|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico|txt|pdf)$).*)'],
}
