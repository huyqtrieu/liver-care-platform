import { api, auth, type Me } from '@liver-care/core'

const browser = typeof window !== 'undefined'
let leaving = false

/**
 * [mock] Keeps the demo principal across reloads: sessionStorage 'gan_uid' for this tab, plus a cookie
 * proxy.ts can read. The cookie is NOT secure (readable by scripts, holds a bare user id): demo only.
 * [backend] a rotating refresh token in an httpOnly, Secure, SameSite=Strict cookie instead.
 */
export function persist(me?: Me) {
  if (!browser) return
  if (me) {
    leaving = false
    sessionStorage.setItem('gan_uid', me.id)
    // Absolute session start, for the 12 h limit in IdleGuard; kept across reloads of the same tab.
    if (!sessionStorage.getItem('gan_since')) sessionStorage.setItem('gan_since', String(Date.now()))
    document.cookie = `lc_demo=${encodeURIComponent(me.id)}; path=/; SameSite=Strict`
  } else {
    sessionStorage.removeItem('gan_uid')
    sessionStorage.removeItem('gan_since')
    document.cookie = 'lc_demo=; path=/; SameSite=Strict; max-age=0'
  }
}

/** The signed-in principal, restoring it from this tab's storage after a reload. */
export async function restore(): Promise<Me | undefined> {
  if (auth.get() || !browser) return auth.get()
  const uid = sessionStorage.getItem('gan_uid')
  return uid ? api.restoreSession(uid) : undefined
}

/** True while an explicit sign-out is redirecting, so Shell does not add ?next= to it. */
export const isLeaving = () => leaving

export async function signOut(router: { replace: (href: string) => void }, reason?: 'expired') {
  leaving = true
  await api.logout(reason)
  persist(undefined)
  sessionStorage.clear()
  router.replace('/login')
}

if (browser) {
  // Persistence follows every auth change (sign-in, break-glass grant, lockout) without each caller remembering.
  auth.subscribe(() => persist(auth.get()))
  // restoreSession sets auth synchronously, so this runs before any page's first query fires.
  void restore()
}
