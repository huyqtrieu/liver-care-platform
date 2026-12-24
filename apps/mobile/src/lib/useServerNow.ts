import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { serverClockOffset } from './api/client'

const read = () => Date.now() + (serverClockOffset() ?? 0)

/** Server time that moves on by itself: a wait must show when it is over, also without a network (HZ-52). */
export function useServerNow(everyMs = 30_000): number {
  const [now, setNow] = useState(read)
  useEffect(() => {
    const tick = () => setNow(read())
    const timer = setInterval(tick, everyMs)
    // Timers sleep while the app is in the background.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && tick())
    return () => {
      clearInterval(timer)
      sub.remove()
    }
  }, [everyMs])
  return now
}
