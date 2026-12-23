import { type Appointment, api, appointmentTimeVn, canJoin, caregiverJoinButton, contacts, fmt } from '@liver-care/core'
import {
  Avatar,
  Body,
  Btn,
  Caption,
  Disclosure,
  EmptyState,
  Field,
  Heading,
  Icon,
  IconBadge,
  IconButton,
  Notice,
  Num,
  SearchField,
  Skeleton,
  StoolStrip,
  Surface,
  type Tint,
  TrendChart,
  useQuery,
} from '@liver-care/ui'
import { type Href, router, useFocusEffect } from 'expo-router'
import { Bell, CalendarClock, Check, ChevronRight, FileHeart, type LucideIcon, Pill, Siren } from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { Linking } from 'react-native'
import { Text, XStack, YStack } from 'tamagui'
import { ApptRow } from '@/lib/ApptRow'
import { serverClockOffset } from '@/lib/api/client'
import { REAL_API } from '@/lib/api/mode'
import { firstRecordAppointments, ROOM_NOT_READY } from '@/lib/caregiverAppointments'
import { Page } from '@/lib/Page'
import { useCan, usePid } from '@/lib/session'
import { nextDose, useDoses } from '@/lib/useDoses'
import { isChild, who } from '@/lib/who'

/** Shortcut tile from the reference: round chip and title; three fit in one row at 390px. */
function Category({ icon, tint, title, href }: { icon: LucideIcon; tint?: Tint; title: string; href: Href }) {
  return (
    <Surface
      role="link"
      aria-label={title}
      onPress={() => router.push(href)}
      cursor="pointer"
      flex={1}
      flexBasis={0}
      padding={12}
      gap={8}
      alignItems="center"
      scale={{ press: 0.98 }}
    >
      <IconBadge icon={icon} tint={tint} size={40} />
      <Text fontFamily="$body" fontSize="$3" fontWeight="600" color="$ink" textAlign="center">
        {title}
      </Text>
    </Surface>
  )
}

// shortcut: search jumps to a section by keyword; a real full-text search needs the backend.
const searchTargets: { words: string[]; href: Href }[] = [
  { words: ['thuốc', 'lieu', 'uong'], href: '/patient/medications' },
  { words: ['ket qua', 'xet nghiem', 'sieu am', 'noi soi'], href: '/patient/record/results' },
  { words: ['lich', 'hen', 'kham', 'video'], href: '/patient/record/appointments' },
  { words: ['ghep', 'nguoi hien'], href: '/patient/record/transplant' },
  { words: ['tai lieu', 'dinh duong', 'cham soc', 'huong dan'], href: '/patient/record/articles' },
  { words: ['trieu chung', 'sot', 'vang da', 'phan'], href: '/patient/symptoms' },
  { words: ['cap cuu', 'khan cap', 'nguy hiem'], href: '/patient/record/emergency' },
]
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase()

export default function Today() {
  const pid = usePid()
  const patient = useQuery(() => api.patient(pid), [pid])
  // M4-L9: signed in for real, appointments come from the API (Vietnam time, server-time join button).
  const appts = useQuery(
    (): Promise<Appointment[]> => (REAL_API ? firstRecordAppointments() : api.appointments(pid)),
    [pid],
  )
  const [roomNote, setRoomNote] = useState(false)
  // The tab stays mounted: a stool report or a confirmed visit must show when the family comes back to it.
  useFocusEffect(
    useCallback(() => {
      patient.reload()
      appts.reload()
    }, [patient.reload, appts.reload]),
  )
  const articles = useQuery(() => api.articles(), [])
  const doses = useDoses(pid)
  const canReport = useCan('symptom:report')
  const canRead = useCan('record:read')
  const viewOnly = canRead && !canReport
  const [q, setQ] = useState('')
  const p = patient.data
  const next = doses.data && nextDose(doses.data.doses, doses.data.taken)
  const left = doses.data ? doses.data.doses.length - doses.data.taken.size : 0
  const paleDays = p?.stoolHistory.slice(-3).filter((s) => s.color <= 3).length ?? 0
  const upcoming = appts.data?.find(
    (a) => (a.status === 'daXacNhan' || a.status === 'choXacNhan') && new Date(a.at).getTime() > Date.now() - 3600_000,
  )
  // One primary per screen: a live video visit outranks the dose button.
  const join = upcoming && REAL_API ? caregiverJoinButton(upcoming, serverClockOffset()) : undefined
  const joinNow = !!upcoming && (join ? join.enabled : canJoin(upcoming))
  const paleTone = paleDays >= 2 ? '$danger' : '$caution'
  const guide = p
    ? articles.data?.find((a) => a.topic === 'dinhDuong' && a.audience === (isChild(p) ? 'tre' : 'nguoiLon'))
    : undefined
  const todaysAppts = (appts.data ?? [])
    .filter(
      (a) =>
        (a.status === 'daXacNhan' || a.status === 'choXacNhan') &&
        fmt.todayKey(new Date(a.at)) === fmt.todayKey() &&
        new Date(a.at).getTime() > Date.now() - 3600_000,
    )
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
  const summaryBits: string[] = []
  if (todaysAppts.length === 1)
    summaryBits.push(
      `1 lịch hẹn lúc ${REAL_API ? appointmentTimeVn(todaysAppts[0].at).slice(0, 5) : fmt.time(todaysAppts[0].at)}`,
    )
  else if (todaysAppts.length > 1) summaryBits.push(`${todaysAppts.length} lịch hẹn hôm nay`)
  if (doses.data?.doses.length && left > 0) summaryBits.push(`${left} liều thuốc`)
  const stool = (alert: boolean) =>
    p && (
      // shortcut: red from 2 pale days in 3, caution for 1; the department has not signed this threshold.
      <Surface padding={18} gap={10} borderWidth={alert ? 1 : undefined} borderColor={alert ? paleTone : undefined}>
        {alert ? (
          <>
            <Body strong color={paleTone}>
              {paleDays} trong 3 ngày gần nhất phân bạc màu
            </Body>
            <Caption>Màu phân 7 ngày qua</Caption>
          </>
        ) : (
          <Heading>Màu phân 7 ngày qua</Heading>
        )}
        <StoolStrip size="card" history={p.stoolHistory.slice(-7)} />
        {alert && canReport && (
          <>
            <Body small color={paleTone}>
              Ghi màu phân hôm nay để khoa xem ngay.
            </Body>
            <Btn tone="secondary" size="sm" alignSelf="flex-start" onPress={() => router.push('/patient/symptoms')}>
              Ghi màu phân hôm nay
            </Btn>
          </>
        )}
        {/* View-only relatives cannot report, so they get the next step instead. */}
        {alert && !canReport && (
          <>
            <Body small color={paleTone}>
              Báo người chăm sóc chính hoặc gọi khoa ngay.
            </Body>
            <Btn
              tone="secondary"
              size="sm"
              alignSelf="flex-start"
              onPress={() => Linking.openURL(`tel:${contacts.department.replace(/\s/g, '')}`)}
            >
              Gọi khoa
            </Btn>
          </>
        )}
      </Surface>
    )
  const paleAlert = !!p && isChild(p) && paleDays > 0
  // Adults and post-transplant patients: weight is the sign to watch (fluid, nutrition).
  const weight = (p: NonNullable<typeof patient.data>) => {
    const logWeight = { label: 'Ghi cân nặng', onPress: () => router.push('/patient/record/nutrition') }
    if (p.growth.length < 2)
      return (
        <EmptyState
          compact
          title="Chưa có lần cân nào"
          body="Ghi cân nặng để khoa theo dõi dinh dưỡng và tình trạng phù."
          action={canReport ? logWeight : undefined}
        />
      )
    const delta = p.growth[p.growth.length - 1].weightKg - p.growth[p.growth.length - 2].weightKg
    return (
      <Surface padding={18} gap={10}>
        <Heading>Cân nặng gần đây</Heading>
        <TrendChart
          label="Cân nặng"
          points={p.growth.slice(-7).map((g) => ({ at: g.at, value: g.weightKg }))}
          digits={1}
          unit="kg"
          height={120}
        />
        {/* shortcut: 1 kg threshold unsigned by the department, confirm with clinicians */}
        {delta >= 1 ? (
          <Caption color="$caution">{`Tăng ${fmt.num(delta, 1)} kg so với lần cân trước. Nếu bụng to hoặc chân phù thêm, hãy ghi triệu chứng.`}</Caption>
        ) : delta <= -1 ? (
          <Caption>{`Giảm ${fmt.num(-delta, 1)} kg so với lần cân trước. Báo khoa nếu ăn kém kéo dài.`}</Caption>
        ) : null}
        {canReport && (
          <Btn tone="quiet" size="sm" alignSelf="flex-start" onPress={logWeight.onPress}>
            {logWeight.label}
          </Btn>
        )}
      </Surface>
    )
  }
  const hit = q.trim()
    ? searchTargets.find((t) => t.words.some((w) => fold(q).includes(fold(w)) || fold(w).includes(fold(q.trim()))))
    : undefined

  return (
    <Page>
      {/* Header: whose record this is and today's date; no greeting. */}
      <XStack alignItems="center" gap={12}>
        {p ? <Avatar name={p.name} size={52} /> : <Skeleton width={52} height={52} borderRadius={9999} />}
        <YStack flex={1}>
          <Text fontFamily="$body" fontSize="$5" lineHeight="$5" fontWeight="600" color="$ink" numberOfLines={1}>
            {p ? p.name : 'Đang tải'}
          </Text>
          <Caption fontSize="$2" lineHeight="$2">
            {p ? `${fmt.age(p.dob)}, hôm nay ${fmt.date(new Date().toISOString())}` : ' '}
          </Caption>
          {p && !paleAlert && summaryBits.length > 0 ? (
            <Text fontFamily="$body" fontSize="$2" lineHeight="$2" color="$inkMuted" numberOfLines={2}>
              {summaryBits.join(' · ')}
            </Text>
          ) : null}
        </YStack>
        <IconButton icon={Bell} label="Thông báo" onPress={() => router.push('/patient/messages')} />
      </XStack>

      {viewOnly && p && (
        <Notice
          tone="info"
          text={`Bạn có quyền chỉ xem hồ sơ của ${who(p)}. Liên hệ người cấp quyền nếu cần ghi triệu chứng hay nhắn tin.`}
        />
      )}

      {/* Pale stool is the most urgent sign for a child, so it leads the screen when present. */}
      {paleAlert && stool(true)}

      {/* 1. Next dose: the one action that repeats every day. */}
      {doses.error && <Notice text={doses.error} onClose={doses.clearError} />}
      <Surface padding={20} gap={12}>
        {doses.loading && !doses.data ? (
          <YStack gap={10}>
            <Skeleton width={120} height={14} />
            <Skeleton width={150} height={54} />
            <Skeleton width="80%" height={18} />
            <Skeleton height={44} borderRadius={12} />
          </YStack>
        ) : next ? (
          <>
            <XStack alignItems="flex-start" gap={12}>
              <IconBadge icon={Pill} tint={next.overdue ? 'caution' : 'brand'} size={44} />
              <YStack flex={1} minWidth={0} gap={2}>
                <XStack alignItems="baseline" justifyContent="space-between" gap={10}>
                  <Caption
                    fontSize="$2"
                    lineHeight="$2"
                    fontWeight="600"
                    color={next.overdue ? '$caution' : '$inkMuted'}
                  >
                    {next.overdue
                      ? next.overdueCount > 1
                        ? `${next.overdueCount} liều chưa ghi hôm nay`
                        : 'Quá giờ'
                      : 'Liều tiếp theo'}
                  </Caption>
                  <Num scale="body" fontWeight="600" tone={next.overdue ? 'caution' : 'muted'}>
                    {next.time}
                  </Num>
                </XStack>
                <Text fontFamily="$body" fontSize="$4" lineHeight="$4" fontWeight="600" color="$ink">
                  {next.med.name}, {next.med.dose}
                </Text>
                {next.med.note && (
                  <Body small muted>
                    {next.med.note}
                  </Body>
                )}
              </YStack>
            </XStack>
            {next.overdueCount > 1 && (
              <Btn
                tone="quiet"
                size="sm"
                alignSelf="flex-start"
                marginVertical={-6}
                iconAfter={<Icon as={ChevronRight} size={16} color="$brand" />}
                onPress={() => router.push('/patient/medications')}
              >
                {`Xem cả ${next.overdueCount} liều`}
              </Btn>
            )}
            {doses.canLog && (
              <Btn icon={Check} tone={joinNow ? 'secondary' : 'primary'} onPress={() => doses.toggle(next)}>
                {p && isChild(p) ? 'Đã cho bé uống' : 'Đã uống'}
              </Btn>
            )}
          </>
        ) : (
          <XStack alignItems="center" gap={12}>
            <IconBadge icon={Check} tint="stable" size={44} />
            <YStack flex={1}>
              <Heading>Đã uống đủ thuốc hôm nay</Heading>
              <Caption>Liều tiếp theo bắt đầu từ sáng mai.</Caption>
            </YStack>
          </XStack>
        )}
      </Surface>

      {/* 2. Next appointment, in the same row form as Lịch hẹn; a video visit can be joined from here. */}
      {upcoming && (
        <Surface overflow="hidden">
          {roomNote && <Notice tone="info" text={ROOM_NOT_READY} onClose={() => setRoomNote(false)} />}
          <ApptRow
            a={upcoming}
            first
            vn={REAL_API ? { now: Date.now() + (serverClockOffset() ?? 0) } : undefined}
            join={join}
            onJoin={REAL_API ? () => setRoomNote(true) : undefined}
          />
        </Surface>
      )}

      {/* 3. Context being watched: stool card for children before transplant (moved to the top when pale), weight otherwise. */}
      {p ? (
        paleAlert ? null : isChild(p) && !p.transplantedAt ? (
          stool(false)
        ) : (
          weight(p)
        )
      ) : (
        <Skeleton height={120} borderRadius={22} />
      )}

      {/* One approved care read from the library; it yields to an active warning. */}
      {p && !paleAlert && guide ? (
        <Surface
          role="link"
          aria-label={`Đọc bài ${guide.title}`}
          onPress={() => router.push(`/patient/record/articles/${guide.id}`)}
          cursor="pointer"
          padding={16}
          gap={4}
          scale={{ press: 0.99 }}
        >
          <Caption fontSize="$2" lineHeight="$2" fontWeight="600" color="$brand">
            Một việc nhỏ để chăm hôm nay
          </Caption>
          <Text fontFamily="$body" fontSize="$3" lineHeight="$3" fontWeight="600" color="$ink">
            {guide.title}
          </Text>
          <XStack alignItems="center" gap={10}>
            <Body small muted flex={1}>
              {guide.summary}
            </Body>
            <Icon as={ChevronRight} size={18} color="$inkSubtle" />
          </XStack>
        </Surface>
      ) : null}

      {/* 4. Shortcuts, as the reference's category grid. Triệu chứng is the centre FAB. */}
      <XStack gap={10}>
        <Category icon={FileHeart} title="Kết quả" href="/patient/record/results" />
        <Category icon={CalendarClock} title="Lịch hẹn" href="/patient/record/appointments" />
        <Category icon={Siren} tint="danger" title="Khẩn cấp" href="/patient/record/emergency" />
      </XStack>

      {/* Search is a secondary task on Today; keep it after the day's work. */}
      <YStack gap={8}>
        <SearchField value={q} onChangeText={setQ} placeholder="Tìm thuốc, kết quả" label="Tìm trong ứng dụng" />
        {q.trim() ? (
          hit ? (
            <Btn
              tone="secondary"
              size="sm"
              alignSelf="flex-start"
              iconAfter={<Icon as={ChevronRight} size={16} color="$brand" />}
              onPress={() => (setQ(''), router.push(hit.href))}
            >
              Mở mục phù hợp
            </Btn>
          ) : (
            <Caption>Không thấy mục nào khớp. Thử “thuốc”, “kết quả” hoặc “lịch hẹn”.</Caption>
          )
        ) : null}
      </YStack>

      {/* 5. Rarely needed: behind a disclosure. */}
      {p && (
        <Disclosure label="Xem chẩn đoán">
          <Surface padding={18} gap={12}>
            <Field label="Chẩn đoán">{p.diagnosis}</Field>
          </Surface>
        </Disclosure>
      )}
    </Page>
  )
}
