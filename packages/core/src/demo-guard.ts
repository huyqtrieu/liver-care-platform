/**
 * GAP-18 (M2-L4): demo sign-in shortcuts must not ship in a production build. `next build` always runs with
 * NODE_ENV=production, so a Vercel preview (VERCEL_ENV=preview) is the one production build allowed to show them
 * (decision of the project owner, 2026-12-23).
 */
export function demoBuildError(env: Record<string, string | undefined>): string | undefined {
  if (env.NEXT_PUBLIC_DEMO !== '1' || env.NODE_ENV !== 'production') return undefined
  if (env.VERCEL_ENV === 'preview') return undefined
  return 'NEXT_PUBLIC_DEMO=1 is not allowed in a production build (GAP-18); only a Vercel preview may enable it.'
}
