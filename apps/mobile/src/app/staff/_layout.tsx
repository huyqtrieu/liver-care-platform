import { api, hasPerm, type Perm } from '@liver-care/core'
import { useMe, useQuery } from '@liver-care/ui'
import { Redirect, router, Tabs, usePathname } from 'expo-router'
import { CalendarClock, HeartPulse, MessagesSquare, Search, Siren } from 'lucide-react-native'
import { useEffect } from 'react'
import { useAlertWatch, useWatchAlerts } from '@/lib/alerts/watch'
import { REAL_API } from '@/lib/api/mode'
import { DemoDataBanner } from '@/lib/DemoDataBanner'
import { FloatingTabBar, type TabSpec } from '@/lib/FloatingTabBar'
import { usePush } from '@/lib/push'
import { webOnly } from '@/lib/session'

export default function StaffTabs() {
  const me = useMe()
  const path = usePathname()
  const allowed = (p: Perm) => hasPerm(me, p)
  const canMsg = allowed('message:send')
  // Re-count on every navigation so the badge drops after a reply. Only staff who answer messages see it.
  const inbox = useQuery(async () => (canMsg ? api.inbox() : undefined), [path, canMsg])
  const unanswered = inbox.data?.filter((t) => t.unanswered).length

  // M5-L9a: open danger alerts on the tab, from any screen of the app.
  useWatchAlerts(allowed('alert:ack') ? me?.id : undefined)
  const danger = useAlertWatch().summary?.open
  usePush(me?.id)

  // Screens on the API carry no "sample data" line, so no sample count may show there either.
  const real = path === '/staff' || path.startsWith('/staff/alerts')
  const adminHere = !!me && webOnly(me)
  useEffect(() => {
    // [backend] refuses admin tokens for the mobile client id; here the session just ends.
    if (adminHere) api.logout()
  }, [adminHere])

  if (!me || adminHere) return <Redirect href="/" />
  if (me.kind === 'patient') return <Redirect href="/patient" />

  const tabs = (
    [
      {
        name: 'index',
        label: 'Cảnh báo',
        icon: Siren,
        perm: 'symptom:review',
        badge: danger,
        badgeText: 'cảnh báo chưa ai nhận',
      },
      { name: 'patients', label: 'Bệnh nhân', icon: HeartPulse, perm: 'record:read' },
      { name: 'appointments', label: 'Lịch hẹn', icon: CalendarClock, perm: 'appointment:manage' },
      {
        name: 'messages',
        label: 'Tin nhắn',
        icon: MessagesSquare,
        perm: 'message:send',
        badge: REAL_API && real ? undefined : unanswered,
      },
    ] satisfies (TabSpec & { perm: Perm })[]
  ).filter((t) => allowed(t.perm))
  const hidden = (name: string) => (tabs.some((t) => t.name === name) ? {} : { href: null })

  return (
    <DemoDataBanner hidden={real}>
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={(props) => (
          <FloatingTabBar
            {...props}
            tabs={tabs}
            fab={
              allowed('record:read')
                ? { label: 'Tìm bệnh nhân', icon: Search, onPress: () => router.navigate('/staff/patients?tim=1') }
                : undefined
            }
          />
        )}
      >
        <Tabs.Screen name="index" options={{ title: 'Cảnh báo', ...hidden('index') }} />
        <Tabs.Screen name="alerts/[id]" options={{ title: 'Chi tiết cảnh báo', href: null }} />
        <Tabs.Screen name="patients" options={{ title: 'Bệnh nhân', ...hidden('patients') }} />
        <Tabs.Screen name="appointments" options={{ title: 'Lịch hẹn', ...hidden('appointments') }} />
        <Tabs.Screen name="messages" options={{ title: 'Tin nhắn', ...hidden('messages') }} />
      </Tabs>
    </DemoDataBanner>
  )
}
