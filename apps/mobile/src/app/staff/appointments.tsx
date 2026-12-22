import { api, fmt, simulateFailureOnce } from '@liver-care/core'
import {
  Body,
  Btn,
  Disclosure,
  EmptyState,
  Notice,
  Num,
  SectionHead,
  SkeletonList,
  Surface,
  type Tint,
  useMe,
  useOptimistic,
  useQuery,
} from '@liver-care/ui'
import { router, useFocusEffect } from 'expo-router'
import { CalendarCheck, CalendarClock, Hourglass, type LucideIcon } from 'lucide-react-native'
import { useCallback } from 'react'
import { XStack, YStack } from 'tamagui'
import { ApptRow } from '@/lib/ApptRow'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'

type Row = Awaited<ReturnType<typeof api.appointments>>[number]

const sameDay = (a: string, b: Date) => fmt.todayKey(new Date(a)) === fmt.todayKey(b)

function Group({
  title,
  rows,
  empty,
  onConfirm,
  icon = CalendarClock,
  tint = 'sky',
  showStatus = false,
  showDate = true,
}: {
  title: string
  rows: Row[]
  empty?: string
  onConfirm?: (r: Row, ok: boolean) => void
  icon?: LucideIcon
  tint?: Tint
  /** The group header already says the status, except in the mixed 'Đã qua' group. */
  showStatus?: boolean
  showDate?: boolean
}) {
  const me = useMe()
  if (!rows.length && !empty) return null
  return (
    <YStack gap={12}>
      <SectionHead title={title} icon={icon} tint={tint} count={rows.length} />
      <Surface overflow="hidden">
        {!rows.length ? (
          <Body muted padding={16}>
            {empty}
          </Body>
        ) : (
          rows.map((a, i) => (
            <ApptRow
              key={a.id}
              a={a}
              title={a.patient.name}
              first={i === 0}
              showStatus={showStatus}
              showDate={showDate}
              self={me?.name ?? ''}
              joinTone="secondary"
              joinHref={`/video-call/${a.id}?ben=staff`}
              onPress={() => router.push(`/staff/patients/${a.patientId}`)}
              label={`Hồ sơ ${a.patient.name}`}
              actions={
                onConfirm && a.status === 'choXacNhan' ? (
                  // stopPropagation: the row itself opens the record.
                  <XStack gap={8} marginTop={4} flexWrap="wrap">
                    <Btn
                      size="sm"
                      onPress={(e?: { stopPropagation?: () => void }) => (e?.stopPropagation?.(), onConfirm(a, true))}
                    >
                      Xác nhận
                    </Btn>
                    <Btn
                      tone="quiet"
                      size="sm"
                      onPress={(e?: { stopPropagation?: () => void }) => (e?.stopPropagation?.(), onConfirm(a, false))}
                    >
                      Từ chối
                    </Btn>
                  </XStack>
                ) : undefined
              }
            />
          ))
        )}
      </Surface>
    </YStack>
  )
}

export default function StaffAppointments() {
  const q = useQuery(() => api.appointments(), [])
  const opt = useOptimistic(q.data, q.setData as (v: Row[]) => void)
  useFocusEffect(useCallback(() => q.reload(), [q.reload]))

  const now = new Date()
  const live = q.data?.filter((a) => a.status !== 'huy' && a.status !== 'hoanTat') ?? []
  const pending = live.filter((a) => a.status === 'choXacNhan')
  const today = live.filter((a) => a.status === 'daXacNhan' && sameDay(a.at, now))
  const later = live.filter((a) => a.status === 'daXacNhan' && !sameDay(a.at, now) && new Date(a.at) > now)
  const past = q.data?.filter((a) => a.status === 'hoanTat' || a.status === 'huy') ?? []

  const confirm = (r: Row, ok: boolean) =>
    q.data &&
    opt.run(
      q.data.map((a) => (a.id === r.id ? { ...a, status: ok ? ('daXacNhan' as const) : ('huy' as const) } : a)),
      () => api.setAppointmentStatus(r.id, ok ? 'daXacNhan' : 'huy'),
    )

  return (
    <Page>
      <ScreenHeader
        title="Lịch hẹn"
        description={
          q.data ? (
            <>
              Hôm nay{' '}
              <Num scale="small" color="$inkMuted">
                {today.length}
              </Num>{' '}
              lịch,{' '}
              <Num scale="small" color={pending.length ? '$caution' : '$inkMuted'}>
                {pending.length}
              </Num>{' '}
              chờ xác nhận
            </>
          ) : (
            'Đang tải lịch hẹn'
          )
        }
      />
      {opt.error && <Notice text={`${opt.error} Lịch hẹn đã được trả về trạng thái cũ.`} onClose={opt.clearError} />}

      {!q.data ? (
        <SkeletonList rows={4} label="Đang tải lịch hẹn" />
      ) : !live.length ? (
        <EmptyState
          title="Không có lịch hẹn"
          body="Lịch tái khám và khám trực tuyến người bệnh đặt sẽ hiện ở đây để xác nhận."
          action={{ label: 'Tải lại', onPress: q.reload }}
        />
      ) : (
        <>
          {/* Pending requests first: they block the patient until someone answers. */}
          <Group title="Chờ xác nhận" rows={pending} onConfirm={confirm} icon={Hourglass} tint="orange" />
          <Group
            title="Hôm nay"
            rows={today}
            empty="Không có lịch hẹn hôm nay."
            icon={CalendarCheck}
            tint="mint"
            showDate={false}
          />
          <Group title="Sắp tới" rows={later} />
        </>
      )}

      {past.length > 0 && (
        <Disclosure label={`Xem lịch đã qua hoặc đã hủy (${past.length})`}>
          <Group title="Đã qua" rows={past} showStatus />
        </Disclosure>
      )}

      {__DEV__ && (
        <Btn tone="quiet" size="sm" alignSelf="flex-start" onPress={simulateFailureOnce}>
          Thử: làm lần lưu tiếp theo bị lỗi
        </Btn>
      )}
    </Page>
  )
}
