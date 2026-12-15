import { api, can, type Perm } from '@gan/core'
import { useMe, useQuery } from '@gan/ui'
import { Redirect, Tabs, router, usePathname } from 'expo-router'
import { CalendarClock, HeartPulse, MessagesSquare, Search, Siren } from 'lucide-react-native'
import { useEffect } from 'react'
import { FloatingTabBar, type TabSpec } from '@/lib/FloatingTabBar'
import { webOnly } from '@/lib/session'

export default function StaffTabs() {
  const me = useMe()
  const path = usePathname()
  const allowed = (p: Perm) => can(me, p)
  const canMsg = allowed('message:send')
  // Re-count on every navigation so the badge drops after a reply. Only staff who answer messages see it.
  const inbox = useQuery(async () => (canMsg ? api.inbox() : undefined), [path, canMsg])
  const unanswered = inbox.data?.filter((t) => t.unanswered).length

  const adminHere = !!me && webOnly(me)
  useEffect(() => {
    // [backend] refuses admin tokens for the mobile client id; here the session just ends.
    if (adminHere) api.logout()
  }, [adminHere])

  if (!me || adminHere) return <Redirect href="/" />
  if (me.kind === 'patient') return <Redirect href="/nguoi-benh" />

  const tabs = (
    [
      { name: 'index', label: 'Cảnh báo', icon: Siren, perm: 'symptom:review' },
      { name: 'benh-nhan', label: 'Bệnh nhân', icon: HeartPulse, perm: 'record:read' },
      { name: 'lich-hen', label: 'Lịch hẹn', icon: CalendarClock, perm: 'appointment:manage' },
      { name: 'tin-nhan', label: 'Tin nhắn', icon: MessagesSquare, perm: 'message:send', badge: unanswered },
    ] satisfies (TabSpec & { perm: Perm })[]
  ).filter((t) => allowed(t.perm))
  const hidden = (name: string) => (tabs.some((t) => t.name === name) ? {} : { href: null })

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => (
        <FloatingTabBar {...props} tabs={tabs} fab={allowed('record:read') ? { label: 'Tìm bệnh nhân', icon: Search, onPress: () => router.navigate('/nhan-vien/benh-nhan?tim=1') } : undefined} />
      )}
    >
      <Tabs.Screen name="index" options={{ title: 'Cảnh báo', ...hidden('index') }} />
      <Tabs.Screen name="benh-nhan" options={{ title: 'Bệnh nhân', ...hidden('benh-nhan') }} />
      <Tabs.Screen name="lich-hen" options={{ title: 'Lịch hẹn', ...hidden('lich-hen') }} />
      <Tabs.Screen name="tin-nhan" options={{ title: 'Tin nhắn', ...hidden('tin-nhan') }} />
    </Tabs>
  )
}
