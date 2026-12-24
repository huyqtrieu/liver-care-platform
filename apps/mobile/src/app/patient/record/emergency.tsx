import { api, contacts, emergencySigns } from '@liver-care/core'
import { Body, Btn, Caption, Heading, SeverityTag, Skeleton, Surface, useQuery } from '@liver-care/ui'
import { Linking } from 'react-native'
import { XStack, YStack } from 'tamagui'
import { REAL_API } from '@/lib/api/mode'
import { Page } from '@/lib/Page'
import { RealEmergency } from '@/lib/report/EmergencyHelp'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { usePid } from '@/lib/session'
import { isChild } from '@/lib/who'

const call = (n: string) => Linking.openURL(`tel:${n.replace(/\s/g, '')}`)

const signs = (list: string[]) => (
  <YStack gap={8}>
    {list.map((t) => (
      <Body key={t}>• {t}</Body>
    ))}
  </YStack>
)

export default function Emergency() {
  return REAL_API ? <RealEmergency /> : <MockEmergency />
}

function MockEmergency() {
  const pid = usePid()
  const q = useQuery(() => api.patient(pid), [pid])
  const p = q.data
  // Child-only and Kasai signs are added per patient, so an adult is not told about stool cards.
  const callNow = p
    ? [
        ...emergencySigns.callNow,
        ...(isChild(p) ? emergencySigns.child : []),
        ...(p.kasaiDate ? [emergencySigns.kasai] : []),
        ...(p.transplantedAt ? [emergencySigns.transplant] : []),
      ]
    : []

  return (
    <Page>
      <ScreenHeader back="trang trước" title="Khi khẩn cấp" />

      {/* The two calls come before any reading. */}
      <YStack gap={12}>
        <Btn tone="danger" onPress={() => call(contacts.emergency)}>
          {`Gọi cấp cứu ${contacts.emergency}`}
        </Btn>
        <Btn tone="secondary" onPress={() => call(contacts.department)}>
          {`Gọi khoa ${contacts.department}`}
        </Btn>
        <Caption>{contacts.departmentLabel}</Caption>
      </YStack>

      {/* One card per urgency tier, headed like the triage result. */}
      {!p ? (
        <YStack gap={12}>
          <Skeleton height={150} borderRadius={16} />
          <Skeleton height={150} borderRadius={16} />
        </YStack>
      ) : (
        <>
          <Surface padding={16} gap={8} borderColor="$danger">
            <XStack alignItems="center" gap={8}>
              <SeverityTag severity="danger" />
              <Heading>Đến cấp cứu ngay</Heading>
            </XStack>
            {signs(emergencySigns.danger)}
          </Surface>
          {/* Same tiers as the symptom result screen, so one sign never gets two instructions. */}
          <Surface padding={16} gap={8} borderColor="$danger">
            <XStack alignItems="center" gap={8}>
              <SeverityTag severity="danger" />
              <Heading>Gọi khoa ngay</Heading>
            </XStack>
            {signs(callNow)}
          </Surface>
          <Surface padding={16} gap={8}>
            <XStack alignItems="center" gap={8}>
              <SeverityTag severity="caution" />
              <Heading>Báo khoa trong ngày</Heading>
            </XStack>
            {signs(emergencySigns.caution)}
          </Surface>
        </>
      )}
      <Caption>{emergencySigns.bring}</Caption>
    </Page>
  )
}
