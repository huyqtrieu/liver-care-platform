import { auth } from '@liver-care/core'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { AccessibilityInfo } from 'react-native'

/** The signed-in principal; re-renders on sign-in, sign-out and break-glass changes. */
export const useMe = () => useSyncExternalStore(auth.subscribe, auth.get, auth.get)

/** Toggles every 900 ms so skeletons breathe; still when the user prefers reduced motion. */
export function usePulse() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    let id: ReturnType<typeof setInterval> | undefined
    let live = true
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (live && !reduce) id = setInterval(() => setOn((v) => !v), 900)
    })
    return () => {
      live = false
      clearInterval(id)
    }
  }, [])
  return on
}
