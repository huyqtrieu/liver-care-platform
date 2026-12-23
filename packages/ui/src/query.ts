import { useCallback, useEffect, useRef, useState } from 'react'
import { exhaustMap, interval } from 'rxjs'

// Kept free of react-native imports so `node --test` can render these hooks (test/query.test.mjs).

/** Minimal loader: keeps the skeleton up until the first response. */
export function useQuery<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<string>()
  const [loading, setLoading] = useState(true)
  // Bumped by every load and its cleanup: a response from an older generation is dropped.
  const gen = useRef(0)
  const latest = useRef(fn)
  latest.current = fn

  const load = useCallback(() => {
    const at = ++gen.current
    const live = () => at === gen.current
    setLoading(true)
    fn()
      .then((d) => {
        if (!live()) return
        setData(d)
        setError(undefined)
      })
      .catch((e: Error) => live() && setError(e.message))
      .finally(() => live() && setLoading(false))
    return () => {
      if (gen.current === at) gen.current++
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  /** Background refetch for polling: no skeleton, never rejects, still sets or clears `error`. */
  const refresh = useCallback(() => {
    const at = gen.current
    return latest.current().then(
      (d) => {
        if (at !== gen.current) return
        setData(d)
        setError(undefined)
      },
      (e: Error) => at === gen.current && setError(e.message),
    )
  }, [])

  useEffect(load, [load])
  return { data, setData, error, loading, reload: load, refresh }
}

/** Runs `fn` every `ms` while `active`; exhaustMap drops ticks while a run is in flight, so runs never overlap. */
export function usePoll(fn: () => Promise<unknown>, ms: number, active: boolean) {
  const latest = useRef(fn)
  useEffect(() => {
    latest.current = fn
  })
  useEffect(() => {
    if (!active) return
    const sub = interval(ms)
      .pipe(exhaustMap(() => latest.current().catch(() => undefined)))
      .subscribe()
    return () => sub.unsubscribe()
  }, [ms, active])
}
