import {
  type Appointment,
  appointmentStatusLabel,
  appointmentTimeVn,
  canJoin,
  fmt,
  type JoinButton,
  visitKindLabel,
  vnDateKey,
} from '@liver-care/core'
import { Body, Btn, Caption, Icon, Num, Pill } from '@liver-care/ui'
import { type Href, router } from 'expo-router'
import { ChevronRight, Video } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { XStack, YStack } from 'tamagui'
import { tap } from './tap'

const statusTint: Record<Appointment['status'], 'caution' | 'stable' | 'neutral'> = {
  choXacNhan: 'caution',
  daXacNhan: 'stable',
  hoanTat: 'neutral',
  huy: 'neutral',
}

/** 'Hôm nay' / 'Mai' / 'dd/mm': the relative day is said once, in the chip. */
function chipDay(at: string) {
  const d = new Date(at)
  const now = new Date()
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  if (fmt.todayKey(d) === fmt.todayKey(now)) return 'Hôm nay'
  if (fmt.todayKey(d) === fmt.todayKey(tomorrow)) return 'Mai'
  return fmt.date(at).slice(0, 5)
}

/** Same chip in Vietnam time whatever the device zone (D-17), for rows from the API (M4-L9). */
function chipVn(at: string, now: number) {
  const key = vnDateKey(at)
  if (key === vnDateKey(now)) return 'Hôm nay'
  if (key === vnDateKey(now + 86_400_000)) return 'Mai'
  return appointmentTimeVn(at).slice(6, 11)
}

/** Time leads (tabular, left column); what and with whom sit beside it. */
export function ApptRow({
  a,
  title,
  first,
  actions,
  showStatus = true,
  showDate = true,
  self,
  onPress,
  joinTone = 'primary',
  joinHref,
  vn,
  join,
}: {
  a: Appointment
  title?: string
  first?: boolean
  actions?: ReactNode
  /** Off where the group header already says the status. */
  showStatus?: boolean
  /** Off inside a 'Hôm nay' group, where the day is the header. */
  showDate?: boolean
  /** The signed-in staff name: their own name is not repeated on their rows. */
  self?: string
  onPress?: () => void
  joinTone?: 'primary' | 'secondary'
  joinHref?: Href
  /** API rows (M4-L9): Vietnam time, and the join button from `caregiverJoinButton` by server time instead of `canJoin`. */
  vn?: { now: number }
  join?: JoinButton
}) {
  const showJoin = join ? join.show : canJoin(a)
  const early = join
    ? join.show && !join.enabled
    : !canJoin(a) && a.mode === 'video' && a.status === 'daXacNhan' && new Date(a.at).getTime() > Date.now()
  const buttons = showJoin || !!actions
  return (
    <YStack borderTopWidth={first ? 0 : 1} borderTopColor="$line">
      <XStack
        {...(onPress && tap(onPress))}
        backgroundColor={onPress ? { default: 'transparent', press: '$surfaceMuted' } : 'transparent'}
        paddingHorizontal={16}
        paddingTop={12}
        paddingBottom={buttons ? 8 : 12}
        gap={12}
        alignItems="flex-start"
      >
        {/* Time chip: the slot leads, tinted blue for a video visit. */}
        <YStack
          minWidth={64}
          minHeight={56}
          paddingHorizontal={4}
          borderRadius={12}
          alignItems="center"
          justifyContent="center"
          backgroundColor={a.mode === 'video' ? '$skySoft' : '$surfaceMuted'}
        >
          <Num fontWeight="600" color={a.mode === 'video' ? '$sky' : '$ink'}>
            {vn ? appointmentTimeVn(a.at).slice(0, 5) : fmt.time(a.at)}
          </Num>
          {showDate && (
            <Num scale="small" fontSize="$1" tone="muted">
              {vn ? chipVn(a.at, vn.now) : chipDay(a.at)}
            </Num>
          )}
        </YStack>
        <YStack flex={1} gap={4}>
          <Body strong>{title ?? visitKindLabel[a.kind]}</Body>
          <Caption>
            {title ? `${visitKindLabel[a.kind]} · ` : ''}
            {a.mode === 'video' ? 'Khám trực tuyến' : 'Tại khoa'}
            {a.with && a.with !== self ? `, ${a.with}` : ''}
          </Caption>
          {a.reason && (
            <Body small muted>
              {a.reason}
            </Body>
          )}
          {/* 'Đã xác nhận' is the normal state: only exceptions get a pill, except on API rows where every status is said (HZ-66). */}
          {showStatus && (vn || a.status !== 'daXacNhan') && (
            <XStack>
              <Pill tint={statusTint[a.status]}>{appointmentStatusLabel[a.status]}</Pill>
            </XStack>
          )}
          {early && <Caption>Phòng mở trước giờ hẹn 10 phút</Caption>}
        </YStack>
        {onPress && <Icon as={ChevronRight} size={18} color="$inkSubtle" />}
      </XStack>
      {/* Outside the pressable part, lined up under the text: a screen reader cannot reach a button inside a button. */}
      {buttons && (
        <YStack paddingLeft={92} paddingRight={16} paddingBottom={12} gap={4}>
          {showJoin && (
            <Btn
              disabled={join ? !join.enabled : undefined}
              size="sm"
              tone={joinTone}
              icon={Video}
              alignSelf="flex-start"
              onPress={() => router.push(joinHref ?? `/video-call/${a.id}`)}
            >
              Vào phòng khám trực tuyến
            </Btn>
          )}
          {actions}
        </YStack>
      )}
    </YStack>
  )
}
