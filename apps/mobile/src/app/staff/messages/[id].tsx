import { api, fmt, score } from '@liver-care/core'
import { ScoreValue, useQuery } from '@liver-care/ui'
import { router, useLocalSearchParams } from 'expo-router'
import { YStack } from 'tamagui'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { Thread } from '@/lib/Thread'

export default function StaffThread() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const q = useQuery(() => api.patient(id), [id])
  const p = q.data
  const s = p && score(p)

  return (
    <Thread
      patientId={id}
      header={
        // Who is on the other side, plus the score chip as the way into the record while answering.
        <ScreenHeader
          back="tin nhắn"
          title={p?.name ?? 'Đang tải'}
          description={
            p
              ? `${fmt.age(p.dob)}, ${p.caregiver.relation === 'Bản thân' ? 'người bệnh tự nhắn' : `${p.caregiver.relation.toLowerCase()} ${p.caregiver.name} nhắn`}`
              : undefined
          }
          action={
            p ? (
              <YStack
                role="button"
                aria-label={`Mở hồ sơ ${p.name}`}
                onPress={() => router.push(`/staff/patients/${p.id}`)}
                cursor="pointer"
                opacity={{ press: 0.7 }}
                width={58}
                height={54}
                borderRadius={16}
                backgroundColor="$surfaceMuted"
                alignItems="center"
                justifyContent="center"
              >
                <ScoreValue size="cell" kind={s?.kind} value={s?.value} />
              </YStack>
            ) : undefined
          }
        />
      }
      emptyBody="Bắt đầu cuộc trò chuyện. Người bệnh nhận được thông báo khi khoa nhắn."
    />
  )
}
