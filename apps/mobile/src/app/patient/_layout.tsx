import { useMe } from '@liver-care/ui'
import { Redirect, router, Tabs, usePathname } from 'expo-router'
import { FolderHeart, Home, MessageCircle, Pill } from 'lucide-react-native'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { REAL_API } from '@/lib/api/mode'
import { DemoDataBanner } from '@/lib/DemoDataBanner'
import { FloatingTabBar, type TabSpec } from '@/lib/FloatingTabBar'
import { usePush } from '@/lib/push'
import { syncReminders } from '@/lib/reminders'
import { useWaitingBar } from '@/lib/report/WaitingBar'
import { nextRoute, useCan } from '@/lib/session'

// Symptom entry is the centre "+" rather than a tab: it is the one action the bar exists for.
const tabs: TabSpec[] = [
  { name: 'index', label: 'Hôm nay', icon: Home },
  { name: 'medications', label: 'Thuốc', icon: Pill },
  { name: 'messages', label: 'Tin nhắn', icon: MessageCircle },
  { name: 'record', label: 'Hồ sơ', icon: FolderHeart },
]

// Screens on the real API: no "sample data" line over them (GAP-28).
const REAL_PATHS = ['/patient/symptoms', '/patient/record/emergency', '/patient/notifications']

export default function PatientTabs() {
  const me = useMe()
  const path = usePathname()
  const canReport = useCan('symptom:report')

  usePush(me?.id)
  const bar = useWaitingBar(REAL_API && me?.kind === 'patient', path)
  // D-31: every time the app opens or returns, whatever screen it shows.
  useEffect(() => {
    if (me?.kind !== 'patient') return
    void syncReminders()
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void syncReminders()
    })
    return () => sub.remove()
  }, [me?.id, me?.kind])

  // Signing out lands here too: the redirect unmounts every patient screen and its cached data.
  if (!me) return <Redirect href="/" />
  if (me.kind === 'staff') return <Redirect href="/staff" />
  // Consent per record (M2-L17); emergency help and symptom reports stay open while it is pending (HZ-59).
  const next = nextRoute(me, path)
  if (next !== '/patient') return <Redirect href={next} />

  return (
    <DemoDataBanner hidden={REAL_PATHS.includes(path)} bar={bar}>
      <Tabs
        // Remount on record switch so no screen keeps showing the previous patient's data.
        key={me.patientId}
        screenOptions={{ headerShown: false }}
        tabBar={(props) => (
          <FloatingTabBar
            {...props}
            tabs={tabs}
            fab={
              canReport ? { label: 'Ghi triệu chứng', onPress: () => router.navigate('/patient/symptoms') } : undefined
            }
          />
        )}
      >
        <Tabs.Screen name="index" options={{ title: 'Hôm nay' }} />
        <Tabs.Screen name="medications" options={{ title: 'Thuốc' }} />
        <Tabs.Screen name="notifications" options={{ title: 'Thông báo' }} />
        <Tabs.Screen name="symptoms" options={{ title: 'Triệu chứng' }} />
        <Tabs.Screen name="messages" options={{ title: 'Tin nhắn' }} />
        <Tabs.Screen name="record" options={{ title: 'Hồ sơ' }} />
      </Tabs>
    </DemoDataBanner>
  )
}
