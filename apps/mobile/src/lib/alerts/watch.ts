import type { AlertSummary } from '@liver-care/contracts'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'
import { alertSummary } from '@/lib/api/alerts'
import { REAL_API } from '@/lib/api/mode'
import { useStaffLocked } from '@/lib/StaffLock'

/**
 * Alert counts for the tab badge and the banners (M5-L9a, D-16): polled while the staff app is open, in front and
 * unlocked. In every other state nothing arrives until push exists (M5-L18), and the lock screen says so (HZ-60).
 */
export interface Watch {
  summary?: AlertSummary
  updatedAt?: number
  stale: boolean
}
const EVERY_MS = 30_000
let state: Watch = { stale: false }
const subs = new Set<() => void>()
const set = (next: Watch) => {
  state = next
  for (const f of subs) f()
}
export async function refreshWatch() {
  try {
    set({ summary: await alertSummary('polling'), updatedAt: Date.now(), stale: false })
  } catch {
    set({ ...state, stale: true })
  }
}
const subscribe = (f: () => void) => {
  subs.add(f)
  return () => void subs.delete(f)
}
export const useAlertWatch = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  )

/** Mounted once, by the staff tabs. */
export function useWatchAlerts(uid: string | undefined) {
  const locked = useStaffLocked()
  const [front, setFront] = useState(true)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setFront(s === 'active'))
    return () => sub.remove()
  }, [])
  // Somebody else signed in: nothing of the last person's scope stays.
  useEffect(() => {
    if (uid) set({ stale: false })
  }, [uid])
  const active = REAL_API && !!uid && !locked && front
  useEffect(() => {
    if (!active) return
    void refreshWatch()
    const timer = setInterval(() => void refreshWatch(), EVERY_MS)
    return () => clearInterval(timer)
  }, [active])
}
