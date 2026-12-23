import { api, fmt, linkLevelLabel, type PatientLink } from '@liver-care/core'
import {
  Avatar,
  Body,
  Btn,
  Caption,
  EmptyState,
  Heading,
  Icon,
  Notice,
  Skeleton,
  Surface,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { Redirect, router } from 'expo-router'
import { ChevronRight } from 'lucide-react-native'
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { Page } from '@/lib/Page'
import { signOut } from '@/lib/realSession'
import { ScreenHeader } from '@/lib/ScreenHeader'

const relationText = (l: PatientLink, dob: string) =>
  l.basis === 'self'
    ? 'Hồ sơ của tôi'
    : l.basis === 'guardian'
      ? `Con của bạn · ${fmt.age(dob)}`
      : `${l.relation || 'Người thân'} · ${linkLevelLabel[l.level]}`

export default function PickRecord() {
  const me = useMe()
  const q = useQuery(() => api.myRecords(), [me?.id])
  const [error, setError] = useState<string>()

  if (!me || me.kind !== 'patient') return <Redirect href="/" />

  const pick = (pid: string) => {
    try {
      api.selectPatient(pid)
      router.replace('/patient')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <Page bottomSpace={32}>
      {/* Back only when switching from Hồ sơ; right after sign-in there is nothing to go back to. */}
      <ScreenHeader
        back={me.patientId ? 'Hồ sơ' : undefined}
        title="Chọn hồ sơ"
        description="Số điện thoại này được liên kết với nhiều hồ sơ. Chọn hồ sơ muốn xem."
      />
      {error ? <Notice text={error} onClose={() => setError(undefined)} /> : null}
      {q.error ? (
        <Notice text={q.error} onRetry={q.reload} />
      ) : !q.data ? (
        <YStack gap={10} aria-busy aria-label="Đang tải hồ sơ">
          {[0, 1].map((i) => (
            <Surface key={i} padding={16} gap={14} flexDirection="row" alignItems="center">
              <Skeleton width={48} height={48} borderRadius={9999} />
              <YStack flex={1} gap={8}>
                <Skeleton width="55%" height={16} />
                <Skeleton width="40%" height={12} />
              </YStack>
            </Surface>
          ))}
        </YStack>
      ) : !q.data.length ? (
        <EmptyState
          title="Số này chưa được liên kết với hồ sơ nào"
          body="Khoa tạo tài khoản khi bạn đến khám. Hỏi điều dưỡng tại quầy."
        />
      ) : (
        <YStack gap={10}>
          {/* Own record first. */}
          {[...q.data]
            .sort((a, b) => Number(b.link.basis === 'self') - Number(a.link.basis === 'self'))
            .map(({ link, patient }) => (
              <Surface
                key={link.id}
                role="button"
                aria-label={`${patient.name}, ${relationText(link, patient.dob)}`}
                onPress={() => pick(patient.id)}
                padding={16}
                gap={14}
                minHeight={48}
                flexDirection="row"
                alignItems="center"
                cursor="pointer"
                backgroundColor={{ default: '$surface', press: '$brandSoft' }}
                borderColor={me.patientId === patient.id ? '$brand' : { default: '$line', press: '$brand' }}
              >
                <Avatar name={patient.name} size={48} />
                <YStack flex={1} gap={4}>
                  <Heading>{patient.name}</Heading>
                  <Body small muted>
                    {relationText(link, patient.dob)}
                  </Body>
                  <Caption>Mã hồ sơ {patient.code}</Caption>
                </YStack>
                <Icon as={ChevronRight} size={18} color="$inkSubtle" />
              </Surface>
            ))}
        </YStack>
      )}
      {/* Way out when the wrong phone signed in. */}
      {!me.patientId && (
        <Btn
          tone="quiet"
          alignSelf="flex-start"
          paddingHorizontal={8}
          marginLeft={-8}
          onPress={() => signOut().then(() => router.replace('/'))}
        >
          Đăng xuất
        </Btn>
      )}
    </Page>
  )
}
