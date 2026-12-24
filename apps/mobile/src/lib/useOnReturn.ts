import { useFocusEffect } from 'expo-router'
import { useCallback } from 'react'
import { AppState } from 'react-native'

/**
 * Re-reads a screen when it gets focus and when the app comes back to the foreground on it: tabs stay mounted, so a
 * danger report that arrived while the phone was in a pocket would otherwise stay hidden (HZ-60).
 */
export function useOnReturn(refresh: () => unknown) {
  useFocusEffect(
    useCallback(() => {
      const cancel = refresh()
      const sub = AppState.addEventListener('change', (s) => {
        if (s === 'active') refresh()
      })
      return () => {
        sub.remove()
        // `useQuery().reload` returns its cancel: a slow answer must not land after the screen lost focus.
        if (typeof cancel === 'function') cancel()
      }
    }, [refresh]),
  )
}
