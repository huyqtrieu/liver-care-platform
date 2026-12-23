import { carePalette, useMe } from '@liver-care/ui'
import { Redirect, router, Tabs, usePathname } from 'expo-router'
import { FolderHeart, Home, MessageCircle, Pill } from 'lucide-react-native'
import { Platform } from 'react-native'
import { Theme, YStack } from 'tamagui'
import { DemoDataBanner } from '@/lib/DemoDataBanner'
import { FloatingTabBar, type TabSpec } from '@/lib/FloatingTabBar'
import { nextRoute, useCan } from '@/lib/session'

// Symptom entry is the centre "+" rather than a tab: it is the one action the bar exists for.
const tabs: TabSpec[] = [
  { name: 'index', label: 'Hôm nay', icon: Home },
  { name: 'medications', label: 'Thuốc', icon: Pill },
  { name: 'messages', label: 'Tin nhắn', icon: MessageCircle },
  { name: 'record', label: 'Hồ sơ', icon: FolderHeart },
]

// Tamagui's theme class sets semantic vars; on web its generated style props read --c-color-*,
// so put the same patient-only palette on a wrapper that contains the navigator.
const careVars =
  Platform.OS === 'web'
    ? (Object.fromEntries(Object.entries(carePalette).map(([name, value]) => [`--c-color-${name}`, value])) as never)
    : undefined

export default function PatientTabs() {
  const me = useMe()
  const path = usePathname()
  const canReport = useCan('symptom:report')

  // Signing out lands here too: the redirect unmounts every patient screen and its cached data.
  if (!me) return <Redirect href="/" />
  if (me.kind === 'staff') return <Redirect href="/staff" />
  // Consent per record (M2-L17); emergency help and symptom reports stay open while it is pending (HZ-59).
  const next = nextRoute(me, path)
  if (next !== '/patient') return <Redirect href={next} />

  return (
    <Theme name="care" forceClassName>
      <YStack flex={1} style={careVars}>
        <DemoDataBanner />
        <Tabs
          // Remount on record switch so no screen keeps showing the previous patient's data.
          key={me.patientId}
          screenOptions={{ headerShown: false }}
          tabBar={(props) => (
            <FloatingTabBar
              {...props}
              tabs={tabs}
              fab={
                canReport
                  ? { label: 'Ghi triệu chứng', onPress: () => router.navigate('/patient/symptoms') }
                  : undefined
              }
            />
          )}
        >
          <Tabs.Screen name="index" options={{ title: 'Hôm nay' }} />
          <Tabs.Screen name="medications" options={{ title: 'Thuốc' }} />
          <Tabs.Screen name="symptoms" options={{ title: 'Triệu chứng' }} />
          <Tabs.Screen name="messages" options={{ title: 'Tin nhắn' }} />
          <Tabs.Screen name="record" options={{ title: 'Hồ sơ' }} />
        </Tabs>
      </YStack>
    </Theme>
  )
}
