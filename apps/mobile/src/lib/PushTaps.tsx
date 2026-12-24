import { pushRoute } from '@liver-care/core'
import { useMe } from '@liver-care/ui'
import * as Notifications from 'expo-notifications'
import { type Href, router } from 'expo-router'
import { useEffect, useRef } from 'react'
import { AppState } from 'react-native'
import { openNotification } from './api/notifications'
import { settlePush } from './push'
import { useStaffLocked } from './StaffLock'

/**
 * A tap on a push (M5-L18): the push says nothing, so the API is asked what it is about, and only for somebody signed in
 * whose staff lock is open. Until then the tap waits. Native only: render it when `PUSH`.
 */
export function PushTaps() {
  const tapped = Notifications.useLastNotificationResponse()?.notification.request.content.data?.n
  const me = useMe()
  const locked = useStaffLocked()
  const done = useRef<unknown>(undefined)
  const kind = me?.kind
  useEffect(() => {
    if (typeof tapped !== 'string' || tapped === done.current || !kind || locked) return
    done.current = tapped
    void Notifications.clearLastNotificationResponseAsync().catch(() => undefined)
    const staff = kind === 'staff'
    openNotification(tapped).then(
      (notice) => router.navigate(pushRoute(staff, notice) as Href),
      // Somebody else's, out of scope or offline: the list says what is there and what could not be loaded.
      () => router.navigate(staff ? '/staff' : '/patient/notifications'),
    )
  }, [tapped, kind, locked])
  // Also on the sign-in screen: that is where a phone stands after signing out without a network (D-27).
  useEffect(() => {
    const tidy = () => void settlePush().catch(() => undefined)
    tidy()
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') tidy()
    })
    return () => sub.remove()
  }, [])
  return null
}
