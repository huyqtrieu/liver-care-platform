import { contacts, emergencySigns } from '@liver-care/core'
import { Body, Btn, Caption, Heading, SeverityTag, Surface } from '@liver-care/ui'
import { type Href, router } from 'expo-router'
import type { ReactNode } from 'react'
import { Linking } from 'react-native'
import { XStack, YStack } from 'tamagui'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'

/** Static safety guidance (M5-L10a, FR-203, FR-206): no record, no network, no permission needed (HZ-59, HZ-69). */
const dial = (n: string) => Linking.openURL(`tel:${n.replace(/\s/g, '')}`)
export const CallEmergency = () => (
  <Btn tone="danger" onPress={() => dial(contacts.emergency)}>{`Gọi cấp cứu ${contacts.emergency}`}</Btn>
)
export const CallDepartment = ({ first }: { first?: boolean }) => (
  <Btn tone={first ? 'danger' : 'secondary'} onPress={() => dial(contacts.department)}>
    {`Gọi khoa ${contacts.department}`}
  </Btn>
)
const Signs = ({ list }: { list: string[] }) => (
  <YStack gap={8}>
    {list.map((t) => (
      <Body key={t}>• {t}</Body>
    ))}
  </YStack>
)

/** Shown whenever the app has no severity from the server to go by. */
export function SafetyCard({ emergencyHref, children }: { emergencyHref: Href; children?: ReactNode }) {
  return (
    <Surface padding={16} gap={12} borderColor="$danger" backgroundColor="$dangerSoft">
      {children}
      <Body strong>Có một trong các dấu hiệu này thì gọi {contacts.emergency} ngay:</Body>
      <Signs list={emergencySigns.danger} />
      <CallEmergency />
      <Body>Dấu hiệu khác làm bạn lo: gọi khoa, không chờ gửi được báo cáo.</Body>
      <CallDepartment />
      <Btn tone="secondary" onPress={() => router.push(emergencyHref, { withAnchor: true })}>
        Xem khi khẩn cấp
      </Btn>
    </Surface>
  )
}

const callNowGroups = [
  { who: 'Mọi người bệnh', list: emergencySigns.callNow },
  { who: 'Trẻ dưới 12 tuổi', list: emergencySigns.child },
  { who: 'Trẻ đã mổ Kasai', list: [emergencySigns.kasai] },
  { who: 'Người đã ghép gan', list: [emergencySigns.transplant] },
]

/** "Khi khẩn cấp" on the real API: every group is listed and named, so nothing depends on loading the record. */
export function RealEmergency({ bottomSpace }: { bottomSpace?: number }) {
  return (
    <Page bottomSpace={bottomSpace}>
      <ScreenHeader back="trang trước" title="Khi khẩn cấp" />
      <YStack gap={12}>
        <CallEmergency />
        <CallDepartment />
        <Caption>{contacts.departmentLabel}</Caption>
      </YStack>
      <Surface padding={16} gap={8} borderColor="$danger">
        <XStack alignItems="center" gap={8}>
          <SeverityTag severity="danger" />
          <Heading>Đến cấp cứu ngay</Heading>
        </XStack>
        <Signs list={emergencySigns.danger} />
      </Surface>
      <Surface padding={16} gap={12} borderColor="$danger">
        <XStack alignItems="center" gap={8}>
          <SeverityTag severity="danger" />
          <Heading>Gọi khoa ngay</Heading>
        </XStack>
        {callNowGroups.map((g) => (
          <YStack key={g.who} gap={4}>
            <Caption fontWeight="600">{g.who}</Caption>
            <Signs list={g.list} />
          </YStack>
        ))}
      </Surface>
      <Surface padding={16} gap={8}>
        <XStack alignItems="center" gap={8}>
          <SeverityTag severity="caution" />
          <Heading>Báo khoa trong ngày</Heading>
        </XStack>
        <Signs list={emergencySigns.caution} />
      </Surface>
      <Caption>{emergencySigns.bring}</Caption>
    </Page>
  )
}
