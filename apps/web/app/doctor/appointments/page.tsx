'use client'

import { type Appointment, api, canJoin, fmt, type Patient, score, scoreBand, visitKindLabel } from '@liver-care/core'
import {
  Avatar,
  Body,
  Btn,
  Caption,
  EmptyState,
  Notice,
  Num,
  Pill,
  SectionHead,
  SkeletonList,
  Surface,
  useOptimistic,
  useQuery,
} from '@liver-care/ui'
import { CalendarDays, CalendarPlus, Video } from 'lucide-react-native'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Fragment } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { ApptWhen } from '@/components/ApptWhen'
import { RealAppointments } from '@/components/appointments/RealAppointments'
import { PageHead, Shell } from '@/components/Shell'
import { REAL_AUTH } from '@/lib/mode'

type Row = Appointment & { patient: Patient }

const dayKey = (iso: string) => fmt.todayKey(new Date(iso))

export default function Page() {
  return REAL_AUTH ? <RealAppointments /> : <AppointmentsPage />
}

function AppointmentsPage() {
  const q = useQuery(() => api.appointments())
  const { run, error, clearError } = useOptimistic(q.data, q.setData)
  const router = useRouter()
  const now = Date.now()

  const setStatus = (a: Row, status: Appointment['status']) =>
    run(
      (q.data ?? []).map((x) => (x.id === a.id ? { ...x, status } : x)),
      () => api.setAppointmentStatus(a.id, status),
    )

  const today = fmt.todayKey()
  // Today's unfinished visits stay listed whatever the hour (marked 'Quá giờ'), so none vanish unrecorded.
  const live = (q.data ?? []).filter(
    (a) =>
      a.status !== 'huy' &&
      a.status !== 'hoanTat' &&
      (dayKey(a.at) >= today || new Date(a.at).getTime() > now - 2 * 3600_000),
  )
  const pending = live.filter((a) => a.status === 'choXacNhan')
  const confirmed = live.filter((a) => a.status === 'daXacNhan')
  const todayRows = confirmed.filter((a) => dayKey(a.at) <= today)
  const later = confirmed.filter((a) => dayKey(a.at) > today).sort((a, b) => a.at.localeCompare(b.at))
  const todayCount = confirmed.filter((a) => dayKey(a.at) === today).length

  return (
    <Shell>
      <PageHead
        title="Lịch hẹn, khám video"
        description={
          q.data
            ? `Hôm nay ${todayCount} lịch, ${pending.length} chờ xác nhận`
            : q.error
              ? undefined
              : 'Đang tải lịch hẹn'
        }
      />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={32} gap={18} maxWidth={1280}>
        {error && <Notice text={`${error} Trạng thái lịch hẹn đã được hoàn lại.`} onClose={clearError} />}

        {/* Requests waiting on the department come first */}
        {pending.length > 0 && (
          <YStack gap={12}>
            <SectionHead
              title="Yêu cầu hẹn từ app, chờ xác nhận"
              icon={CalendarPlus}
              tint="orange"
              count={pending.length}
            />
            <Surface overflow="hidden">
              {pending.map((a, i) => (
                <XStack
                  key={a.id}
                  padding={16}
                  gap={16}
                  alignItems="center"
                  borderTopWidth={i ? 1 : 0}
                  borderColor="$line"
                  flexWrap="wrap"
                >
                  <ApptWhen a={a} withDate />
                  <Who a={a} />
                  <XStack gap={8}>
                    <Btn tone="secondary" size="sm" onPress={() => setStatus(a, 'daXacNhan')}>
                      Xác nhận
                    </Btn>
                    <Btn tone="quiet" size="sm" onPress={() => setStatus(a, 'huy')}>
                      Từ chối
                    </Btn>
                  </XStack>
                </XStack>
              ))}
            </Surface>
          </YStack>
        )}

        {q.loading && !q.data ? (
          <Surface>
            <SkeletonList rows={4} label="Đang tải lịch hẹn" />
          </Surface>
        ) : q.error ? (
          <Surface>
            <EmptyState
              title="Không tải được lịch hẹn"
              body={q.error}
              action={{ label: 'Tải lại', onPress: q.reload }}
            />
          </Surface>
        ) : confirmed.length === 0 ? (
          <Surface>
            <EmptyState
              title="Chưa có lịch hẹn sắp tới"
              body="Đặt lịch tái khám hoặc tư vấn video trong tab Điều trị của hồ sơ bệnh nhân."
            />
          </Surface>
        ) : (
          <>
            <YStack gap={12}>
              <SectionHead title="Hôm nay" icon={CalendarDays} tint="brand" count={todayRows.length} />
              <Surface overflow="hidden">
                {todayRows.length === 0 ? (
                  <Body small muted padding={16}>
                    Không có lịch hẹn hôm nay.
                  </Body>
                ) : (
                  todayRows.map((a, i) => (
                    <ConfirmedRow
                      key={a.id}
                      a={a}
                      border={i > 0}
                      isToday
                      onJoin={() => router.push(`/doctor/appointments/${a.id}`)}
                      onDone={() => setStatus(a, 'hoanTat')}
                    />
                  ))
                )}
              </Surface>
            </YStack>
            {later.length > 0 && (
              <YStack gap={12}>
                <SectionHead title="Sắp tới" icon={CalendarDays} tint="neutral" count={later.length} />
                <Surface overflow="hidden">
                  {later.map((a, i) => {
                    const newDay = i === 0 || dayKey(a.at) !== dayKey(later[i - 1].at)
                    return (
                      <Fragment key={a.id}>
                        {newDay && (
                          <XStack
                            paddingHorizontal={16}
                            paddingVertical={6}
                            backgroundColor="$surfaceMuted"
                            borderTopWidth={i ? 1 : 0}
                            borderColor="$line"
                          >
                            <Caption fontWeight="600" fontVariant={['tabular-nums']}>
                              {fmt.day(a.at)}
                            </Caption>
                          </XStack>
                        )}
                        {/* The day sub-row already separates it, so no top border right after one */}
                        <ConfirmedRow
                          a={a}
                          border={!newDay}
                          onJoin={() => router.push(`/doctor/appointments/${a.id}`)}
                          onDone={() => setStatus(a, 'hoanTat')}
                        />
                      </Fragment>
                    )
                  })}
                </Surface>
              </YStack>
            )}
          </>
        )}
      </YStack>
    </Shell>
  )
}

function ConfirmedRow({
  a,
  border,
  isToday,
  onJoin,
  onDone,
}: {
  a: Row
  border: boolean
  isToday?: boolean
  onJoin: () => void
  onDone: () => void
}) {
  const join = canJoin(a)
  const overdue = !join && new Date(a.at).getTime() < Date.now()
  return (
    <XStack
      padding={16}
      gap={16}
      alignItems="center"
      borderTopWidth={border ? 1 : 0}
      borderColor="$line"
      flexWrap="wrap"
    >
      <ApptWhen a={a} />
      <Who a={a} />
      <XStack gap={8} alignItems="center">
        {overdue && <Pill tint="caution">Quá giờ</Pill>}
        {join ? (
          <Btn size="sm" icon={Video} tone="primary" onPress={onJoin}>
            Vào phòng khám video
          </Btn>
        ) : (a.mode !== 'video' || overdue) && isToday ? (
          <Btn size="sm" tone="secondary" onPress={onDone}>
            Đã khám
          </Btn>
        ) : null}
      </XStack>
    </XStack>
  )
}

function Who({ a }: { a: Row }) {
  const s = score(a.patient)
  return (
    <XStack flex={1} minWidth={240} gap={12} alignItems="center">
      <Avatar name={a.patient.name} size={34} />
      <YStack flex={1} gap={2}>
        <XStack gap={8} alignItems="baseline" flexWrap="wrap">
          <Link href={`/doctor/patients/${a.patient.id}`} style={{ textDecoration: 'none' }}>
            <Text
              fontFamily="$body"
              fontSize="$3"
              fontWeight="600"
              color="$ink"
              textDecorationLine={{ default: 'none', hover: 'underline' }}
            >
              {a.patient.name}
            </Text>
          </Link>
          <Caption>{fmt.age(a.patient.dob)}</Caption>
          {/* An allocation score means nothing after the graft. */}
          {a.patient.transplantedAt ? (
            <Caption>Sau ghép</Caption>
          ) : s ? (
            <Num scale="small" fontWeight="600" tone={scoreBand(s.value) === 'high' ? 'danger' : undefined}>
              {s.kind} {fmt.num(s.value)}
            </Num>
          ) : null}
        </XStack>
        <Body small>
          {visitKindLabel[a.kind]}
          {a.reason ? `: ${a.reason}` : ''}
        </Body>
        <Caption>{a.with ?? 'Chưa phân công'}</Caption>
      </YStack>
    </XStack>
  )
}
