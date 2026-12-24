import { api, fmt, score } from '@liver-care/core'
import { useQuery } from '@liver-care/ui'
import { router, useLocalSearchParams } from 'expo-router'
import { YStack } from 'tamagui'
import { ScoreChip } from '@/lib/ScoreChip'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { Thread } from '@/lib/Thread'
import { tap } from '@/lib/tap'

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
                {...tap(() => router.push(`/staff/patients/${p.id}`, { withAnchor: true }))}
                aria-label={`Mở hồ sơ ${p.name}${s ? `, ${s.kind} ${s.value}` : ''}`}
                opacity={{ press: 0.7 }}
              >
                <ScoreChip score={s} />
              </YStack>
            ) : undefined
          }
        />
      }
      emptyBody="Bắt đầu cuộc trò chuyện. Người bệnh nhận được thông báo khi khoa nhắn."
    />
  )
}
