import type { MeResponse } from '@liver-care/contracts'
import { api, auth, DEMO_IDS, type Me, type Role } from '@liver-care/core'
import { me as fetchMe, logout } from './api/auth'
import { ApiError, whenIdle, whenSessionEnds } from './api/client'
import { REAL_API } from './api/mode'
import { tokenStore } from './api/tokens'
import { clearPicked } from './pickPhotos'

/**
 * GAP-28 bridge (M2-L5, as the web of M2-L4): after a real sign-in the screens still read the mock, so they run as the
 * mock account of the same role under the real name, with a "Dữ liệu mẫu" banner. Removed slice by slice.
 */
const MOCK_FOR_ROLE: Partial<Record<Role, string>> = {
  head: DEMO_IDS.d1,
  doctor: DEMO_IDS.d2,
  nurse: DEMO_IDS.n1,
  caregiver: 'u1',
}

export async function adopt(real: MeResponse): Promise<Me | undefined> {
  const mockId = MOCK_FOR_ROLE[real.role]
  const mock = mockId ? await api.restoreSession(mockId) : undefined
  if (!mock) return undefined
  // Consent ran on the real records before (M2-L17); the mock account asks nothing more.
  const me: Me = { ...mock, name: real.name, consentPending: [] }
  auth.set(me)
  return me
}

/**
 * App start: a stored pair → `GET /v1/me` → the bridged principal; nothing stored or a refused session → signed out.
 * Rejects when the server or the secure store cannot be reached: the session is still good, the start screen retries.
 */
export async function restoreReal(): Promise<Me | undefined> {
  if (!(await tokenStore.get())) return undefined
  try {
    return await adopt(await fetchMe('background'))
  } catch (e) {
    if (e instanceof ApiError && (e.status === 0 || e.status >= 500)) throw e
    return undefined
  }
}

export async function signOutReal(): Promise<void> {
  await logout()
  await api.logout()
  clearPicked()
}

/** Every "Đăng xuất" button: the real session too when there is one (M2-L5). */
export const signOut = () => (REAL_API ? signOutReal() : api.logout())

/** Idle lock requests from the API (401 `idle`): StaffLock listens. */
const idleSubs = new Set<() => void>()
export const onServerIdle = (f: () => void) => {
  idleSubs.add(f)
  return () => void idleSubs.delete(f)
}

whenIdle(() => {
  for (const f of idleSubs) f()
})
// A session that ended elsewhere (cap, reuse, revoked): the mock principal goes too, the layouts route to sign-in.
whenSessionEnds(() => {
  clearPicked()
  void api.logout('expired')
})
