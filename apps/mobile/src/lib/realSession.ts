import type { MeResponse } from '@liver-care/contracts'
import { api, auth, DEMO_IDS, lockOnStart, type Me, type Role } from '@liver-care/core'
import { me as fetchMe, logout } from './api/auth'
import { ApiError, whenIdle, whenSessionEnds } from './api/client'
import { REAL_API } from './api/mode'
import { backgroundStore, tokenStore } from './api/tokens'
import { clearPicked } from './pickPhotos'
import { clearReminders } from './reminders'
import { adoptReportReminders, clearReportReminders } from './reportReminders'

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

let startLocked = false
/** StaffLock's first render (AF-08): locked at once, so the screen underneath never flashes. */
export const startsLocked = () => startLocked

export async function adopt(real: MeResponse, restored = false): Promise<Me | undefined> {
  // Before restoreSession: it signs the mock account in, and that can already mount the staff screens.
  startLocked = lockOnStart(restored, restored ? await backgroundStore.get() : undefined, Date.now())
  const mockId = MOCK_FOR_ROLE[real.role]
  const mock = mockId ? await api.restoreSession(mockId) : undefined
  if (!mock) return undefined
  adoptReportReminders(real.id)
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
    return await adopt(await fetchMe('background'), true)
  } catch (e) {
    if (e instanceof ApiError && (e.status === 0 || e.status >= 500)) throw e
    return undefined
  }
}

export async function signOutReal(): Promise<void> {
  await logout()
  // After the session: a sync still running could set them again until then.
  await clearReminders()
  await clearReportReminders()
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
  void clearReminders()
  // Not the reminders of a report: a family whose session ended is the one that misses the answer (M5-R2).
  void api.logout('expired')
})
