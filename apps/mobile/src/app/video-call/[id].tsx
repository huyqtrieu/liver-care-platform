import { api, fmt, score, visitKindLabel } from '@liver-care/core'
import { Avatar, Body, Btn, Caption, EmptyState, Icon, Num, palette, Skeleton, useQuery } from '@liver-care/ui'
import { router, useLocalSearchParams } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { type LucideIcon, Mic, MicOff, PhoneOff, Video, VideoOff } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { XStack, YStack } from 'tamagui'
import { REAL_API } from '@/lib/api/mode'
import { CaregiverRoom } from '@/lib/room/CaregiverRoom'
import { tap } from '@/lib/tap'

// shortcut: demo and staff entry (`?ben=staff`) stay call UI only, no media; the staff app moves to the API with FR-1704.

/** Round icon control with its action written under it, so state is never colour alone. */
function Control({
  label,
  icon,
  on,
  onPress,
  danger,
}: {
  label: string
  icon: LucideIcon
  on?: boolean
  onPress: () => void
  danger?: boolean
}) {
  return (
    <YStack alignItems="center" gap={8} width={84}>
      <YStack
        {...tap(onPress)}
        aria-label={label}
        aria-pressed={on}
        width={60}
        height={60}
        borderRadius={9999}
        alignItems="center"
        justifyContent="center"
        backgroundColor={danger ? '$danger' : on ? '$surface' : '$stageControl'}
        scale={{ press: 0.94 }}
      >
        <Icon as={icon} size={24} color={danger ? '$surface' : on ? '$ink' : '$surface'} />
      </YStack>
      <Caption fontWeight="600" color="$lineStrong" textAlign="center" aria-hidden>
        {label}
      </Caption>
    </YStack>
  )
}

export default function VideoVisit() {
  const { id, ben } = useLocalSearchParams<{ id: string; ben?: string }>()
  // Signed in for real, the caregiver gets the LiveKit room (M4-L11); a mock id answers 404 there and shows the fallback.
  return (
    <>
      {/* Dark room: the clock and battery need light text. */}
      <StatusBar style="light" />
      {REAL_API && ben !== 'staff' ? <CaregiverRoom aid={id} /> : <MockVisit id={id} staff={ben === 'staff'} />}
    </>
  )
}

function MockVisit({ id, staff }: { id: string; staff: boolean }) {
  const { top, bottom } = useSafeAreaInsets()
  // One visit by id: patients cannot list all appointments; the API checks video:join.
  const q = useQuery(() => api.appointment(id), [id])
  const [muted, setMuted] = useState(false)
  const [cameraOff, setCameraOff] = useState(false)
  const [seconds, setSeconds] = useState(0)

  // Waiting-room clock: tells the patient the call is alive while the doctor joins.
  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [])

  const a = q.data
  const sc = staff && a ? score(a.patient) : undefined
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0')
  const ss = String(seconds % 60).padStart(2, '0')

  if (!q.loading && !a) {
    return (
      <YStack flex={1} backgroundColor="$paper" paddingTop={top + 24} paddingHorizontal={20}>
        <EmptyState
          title="Không tìm thấy buổi khám"
          body="Buổi khám có thể đã bị dời hoặc hủy. Xem lại mục Lịch hẹn."
          action={{ label: 'Quay lại', onPress: () => router.back() }}
        />
      </YStack>
    )
  }

  return (
    <YStack
      flex={1}
      backgroundColor={palette.ink}
      paddingTop={top + 16}
      paddingBottom={bottom + 16}
      paddingHorizontal={20}
      gap={16}
    >
      <YStack gap={2}>
        {a ? (
          <>
            {staff ? (
              <>
                <Body strong color="$surface">
                  {a.patient.name}
                </Body>
                <Caption color="$lineStrong">
                  {`${visitKindLabel[a.kind]}, ${fmt.age(a.patient.dob)}, ${a.patient.diagnosis}`}
                  {sc ? (
                    <>
                      , {sc.kind}{' '}
                      <Num scale="small" fontSize="$1" color="$lineStrong">
                        {sc.value}
                      </Num>
                    </>
                  ) : null}
                </Caption>
              </>
            ) : (
              <Body strong color="$surface">
                {visitKindLabel[a.kind]}
                {a.with ? `, ${a.with}` : ''}
              </Body>
            )}
            <Caption color="$lineStrong">
              Hẹn lúc {fmt.time(a.at)} {fmt.date(a.at)}
            </Caption>
          </>
        ) : (
          <Skeleton width="60%" height={18} opacity={0.3} />
        )}
      </YStack>

      {/* Remote video area: waiting state until the doctor joins. */}
      <YStack
        flex={1}
        position="relative"
        borderRadius={16}
        backgroundColor="$stageWell"
        alignItems="center"
        justifyContent="center"
        gap={8}
        padding={24}
      >
        {staff && a ? <Avatar name={a.patient.name} size={88} /> : a?.with ? <Avatar name={a.with} size={88} /> : null}
        <Body color="$surface" strong textAlign="center" marginTop={8}>
          {staff ? 'Đang chờ người bệnh vào phòng' : 'Đang chờ bác sĩ vào phòng'}
        </Body>
        <Num color="$lineStrong" fontSize="$5" lineHeight="$5">
          {mm}:{ss}
        </Num>
        {staff ? (
          a?.reason ? (
            <Caption color="$lineStrong" textAlign="center">
              {a.reason}
            </Caption>
          ) : null
        ) : (
          <Caption color="$lineStrong" textAlign="center">
            Giữ máy. Chuẩn bị sổ khám, danh sách thuốc và ảnh kết quả gần nhất.
          </Caption>
        )}

        {/* Self-view, bottom-right corner. */}
        <YStack
          position="absolute"
          right={12}
          bottom={12}
          width={96}
          height={128}
          borderRadius={16}
          backgroundColor="$stageControl"
          alignItems="center"
          justifyContent="center"
        >
          <Caption color="$lineStrong" textAlign="center">
            {cameraOff ? 'Camera tắt' : 'Bạn'}
          </Caption>
        </YStack>
      </YStack>

      <XStack justifyContent="center" gap={8} flexWrap="wrap">
        <Control
          label={muted ? 'Bật mic' : 'Tắt mic'}
          icon={muted ? MicOff : Mic}
          on={muted}
          onPress={() => setMuted(!muted)}
        />
        <Control
          label={cameraOff ? 'Bật camera' : 'Tắt camera'}
          icon={cameraOff ? VideoOff : Video}
          on={cameraOff}
          onPress={() => setCameraOff(!cameraOff)}
        />
        <Control label="Rời phòng" icon={PhoneOff} danger onPress={() => router.back()} />
      </XStack>
      {staff ? (
        a ? (
          <Btn
            tone="quiet"
            size="sm"
            alignSelf="center"
            color="$lineStrong"
            onPress={() => router.push(`/staff/patients/${a.patientId}`, { withAnchor: true })}
          >
            Mở hồ sơ
          </Btn>
        ) : null
      ) : (
        <Btn tone="quiet" size="sm" alignSelf="center" color="$lineStrong" onPress={() => router.back()}>
          Gặp sự cố? Quay lại và nhắn cho khoa
        </Btn>
      )}
    </YStack>
  )
}
