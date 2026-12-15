import { useMe } from '@gan/ui'
import { Redirect, Tabs, router } from 'expo-router'
import { FolderHeart, Home, MessageCircle, Pill } from 'lucide-react-native'
import { FloatingTabBar, type TabSpec } from '@/lib/FloatingTabBar'
import { useCan } from '@/lib/session'

// Symptom entry is the centre "+" rather than a tab: it is the one action the bar exists for.
const tabs: TabSpec[] = [
  { name: 'index', label: 'Hôm nay', icon: Home },
  { name: 'thuoc', label: 'Thuốc', icon: Pill },
  { name: 'tin-nhan', label: 'Tin nhắn', icon: MessageCircle },
  { name: 'ho-so', label: 'Hồ sơ', icon: FolderHeart },
]

export default function PatientTabs() {
  const me = useMe()
  const canReport = useCan('symptom:report')

  // Signing out lands here too: the redirect unmounts every patient screen and its cached data.
  if (!me) return <Redirect href="/" />
  if (me.kind === 'staff') return <Redirect href="/nhan-vien" />
  if (me.needsConsent) return <Redirect href="/dang-nhap/kich-hoat" />
  if (!me.patientId) return <Redirect href="/dang-nhap/chon-ho-so" />

  return (
    <Tabs
      // Remount on record switch so no screen keeps showing the previous patient's data.
      key={me.patientId}
      screenOptions={{ headerShown: false }}
      tabBar={(props) => (
        <FloatingTabBar {...props} tabs={tabs} fab={canReport ? { label: 'Ghi triệu chứng', onPress: () => router.navigate('/nguoi-benh/trieu-chung') } : undefined} />
      )}
    >
      <Tabs.Screen name="index" options={{ title: 'Hôm nay' }} />
      <Tabs.Screen name="thuoc" options={{ title: 'Thuốc' }} />
      <Tabs.Screen name="trieu-chung" options={{ title: 'Triệu chứng' }} />
      <Tabs.Screen name="tin-nhan" options={{ title: 'Tin nhắn' }} />
      <Tabs.Screen name="ho-so" options={{ title: 'Hồ sơ' }} />
    </Tabs>
  )
}
