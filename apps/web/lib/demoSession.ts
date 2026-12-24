import type { MeResponse } from '@liver-care/contracts'
import { api, auth, type Me } from '@liver-care/core'
import { resetWatch } from '@/lib/client/alertWatch'
import { logout } from '@/lib/client/auth'
import { whenSessionEnds } from '@/lib/client/fetch'
import { getMe } from '@/lib/client/me'
import { MOCK_FOR_ROLE, REAL_AUTH } from '@/lib/mode'

const browser = typeof window !== 'undefined'
let leaving = false
let pending: Promise<Me | undefined> | undefined

/**
 * [mock] Keeps the demo principal across reloads: sessionStorage 'gan_uid' for this tab, plus a cookie
 * proxy.ts can read. The cookie is NOT secure (readable by scripts, holds a bare user id): demo only.
 * Real mode (M2-L4): the BFF keeps the tokens in httpOnly cookies; only the session start is stored here.
 */
export function persist(me?: Me) {
  if (!browser) return
  if (me) {
    leaving = false
    // Absolute session start, for the 12 h limit in IdleGuard; kept across reloads of the same tab.
    if (!sessionStorage.getItem('gan_since')) sessionStorage.setItem('gan_since', String(Date.now()))
    if (REAL_AUTH) return
    sessionStorage.setItem('gan_uid', me.id)
    document.cookie = `lc_demo=${encodeURIComponent(me.id)}; path=/; SameSite=Strict`
  } else {
    sessionStorage.removeItem('gan_uid')
    sessionStorage.removeItem('gan_since')
    if (!REAL_AUTH) document.cookie = 'lc_demo=; path=/; SameSite=Strict; max-age=0'
  }
}

/** Real sign-in → the mock account of the same role, under the real name (GAP-28 bridge, see lib/mode.ts). */
export async function adopt(real: MeResponse): Promise<Me | undefined> {
  const mockId = MOCK_FOR_ROLE[real.role]
  const mock = mockId ? await api.restoreSession(mockId) : undefined
  if (!mock) return undefined
  const me = { ...mock, name: real.name }
  auth.set(me)
  return me
}

/** The signed-in principal, restoring it after a reload: from this tab's storage (mock) or the BFF session (real). */
export async function restore(): Promise<Me | undefined> {
  if (auth.get() || !browser) return auth.get()
  if (REAL_AUTH) {
    // Shell and the module load both ask on first paint: one /api/me call.
    pending ??= getMe(false)
      .then(adopt, () => undefined)
      .finally(() => {
        pending = undefined
      })
    return pending
  }
  const uid = sessionStorage.getItem('gan_uid')
  return uid ? api.restoreSession(uid) : undefined
}

/** True while an explicit sign-out is redirecting, so Shell does not add ?next= to it. */
export const isLeaving = () => leaving

export async function signOut(router: { replace: (href: string) => void }, reason?: 'expired') {
  leaving = true
  // The cookies are cleared by the BFF even when the API is down; a failed call must not keep the user signed in.
  if (REAL_AUTH) await logout().catch(() => undefined)
  await api.logout(reason)
  persist(undefined)
  resetWatch()
  sessionStorage.clear()
  router.replace('/login')
}

if (browser) {
  // Persistence follows every auth change (sign-in, break-glass grant, lockout) without each caller remembering.
  auth.subscribe(() => persist(auth.get()))
  // A 401 from the BFF means the session is over (idle, 12 h cap, reuse, revoked): back to the sign-in page.
  whenSessionEnds(() => {
    if (leaving) return
    leaving = true
    void api.logout('expired').then(() => {
      persist(undefined)
      window.location.assign(`/login?next=${encodeURIComponent(location.pathname + location.search)}`)
    })
  })
  // restoreSession sets auth synchronously, so this runs before any page's first query fires.
  void restore()
}
