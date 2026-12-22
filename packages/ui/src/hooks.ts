import { auth } from '@liver-care/core'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { AccessibilityInfo } from 'react-native'

/** The signed-in principal; re-renders on sign-in, sign-out and break-glass changes. */
export const useMe = () => useSyncExternalStore(auth.subscribe, auth.get, auth.get)

/** Minimal loader: keeps the skeleton up until the first response. */
export function useQuery<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<string>()
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    let live = true
    setLoading(true)
    fn()
      .then((d) => live && (setData(d), setError(undefined)))
      .catch((e: Error) => live && setError(e.message))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(load, [load])
  return { data, setData, error, loading, reload: load }
}

/**
 * Optimistic write: apply the change now, send it, roll back on failure.
 * `error` holds the last failure so the screen can say what was undone.
 */
export function useOptimistic<T>(state: T | undefined, setState: (v: T) => void) {
  const [error, setError] = useState<string>()
  const ref = useRef(state)
  ref.current = state

  const run = useCallback(
    async (next: T, request: () => Promise<unknown>) => {
      const previous = ref.current
      setError(undefined)
      setState(next)
      try {
        await request()
      } catch (e) {
        if (previous !== undefined) setState(previous)
        setError((e as Error).message)
      }
    },
    [setState],
  )

  return { run, error, clearError: () => setError(undefined) }
}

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
