'use client'

import {
  api,
  fmt,
  hasPerm,
  score,
  scoreKind,
  scoreSeries,
  simulateFailureOnce,
  symptomLabel,
  type TriageItem,
  urineLabel,
  vnDayRange,
} from '@liver-care/core'
import {
  Avatar,
  Body,
  Btn,
  Caption,
  Disclosure,
  EmptyState,
  Icon,
  Notice,
  ScoreValue,
  SectionHead,
  SeverityTag,
  SkeletonList,
  StoolStrip,
  Surface,
  useMe,
  useOptimistic,
  useQuery,
} from '@liver-care/ui'
import { Camera, Check, Inbox, WifiOff } from 'lucide-react-native'
import { useRouter } from 'next/navigation'
import { Text, XStack, YStack } from 'tamagui'
import { RealQueue } from '@/components/alerts/RealQueue'
import { PageHead, Shell } from '@/components/Shell'
import { staffAppointments } from '@/lib/client/appointments'
import { REAL_AUTH } from '@/lib/mode'

// M4-L8: signed in for real, the count is confirmed appointments of the Vietnam day from the API (D-17).
const todayConfirmed = () =>
  staffAppointments({ status: 'daXacNhan', ...vnDayRange(Date.now()), pageSize: 1 }, 'background').then(
    (r) => r.pagination.totalItems,
  )

export default function Page() {
  return REAL_AUTH ? <RealTriagePage /> : <TriagePage />
}

function RealTriagePage() {
  const me = useMe()
  const canManage = hasPerm(me, 'appointment:manage')
  const today = useQuery(() => (canManage ? todayConfirmed() : Promise.resolve(undefined)), [me?.id, canManage])
  return <RealQueue appointments={today.data} />
}

function TriagePage() {
  const q = useQuery(() => api.triageQueue())
  const stats = useQuery(() => api.adminStats())
  const router = useRouter()
  const me = useMe()
  const today = fmt.todayKey()
  const todayAppts = useQuery(
    () =>
      api
        .appointments()
        .then((l) => l.filter((a) => fmt.todayKey(new Date(a.at)) === today && a.status === 'daXacNhan').length),
    [me?.id],
  ).data
  const canReview = hasPerm(me, 'symptom:review')
  const { run, error, clearError } = useOptimistic(q.data, q.setData)
  const open = q.data?.filter((i) => i.report.status === 'new') ?? []
  const done = q.data?.filter((i) => i.report.status === 'reviewed') ?? []
  const dangerCount = open.filter((i) => i.severity === 'danger').length

  const review = (id: string) =>
    run(
      (q.data ?? []).map((i) =>
        i.report.id === id ? { ...i, report: { ...i.report, status: 'reviewed' as const } } : i,
      ),
      () => api.markReviewed(id),
    )

  return (
    <Shell>
      <PageHead title="Cần xử lý" />

      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={32} gap={16} maxWidth={1680}>
        {error && <Notice text={`${error} Báo cáo đã được trả về danh sách.`} onClose={clearError} />}

        <YStack gap={12}>
          <XStack gap={12} alignItems="center" flexWrap="wrap">
            <SectionHead title="Báo cáo triệu chứng mới" count={open.length} />
            {dangerCount > 0 && !q.loading && (
              <Caption color="$danger" fontWeight="600">
                {dangerCount} nguy hiểm
              </Caption>
            )}
            {/* The other two queues of the day, one tap away */}
            <XStack gap={4} marginLeft={{ default: -12, md: 'auto' }}>
              {stats.data ? (
                <Btn tone="quiet" size="sm" onPress={() => router.push('/doctor/review')}>
                  {`${stats.data.pendingDocs} kết quả chờ duyệt`}
                </Btn>
              ) : null}
              {todayAppts !== undefined ? (
                <Btn tone="quiet" size="sm" onPress={() => router.push('/doctor/appointments')}>
                  {`${todayAppts} lịch hẹn hôm nay`}
                </Btn>
              ) : null}
            </XStack>
          </XStack>
          <Surface overflow="hidden">
            {q.loading ? (
              <SkeletonList rows={4} label="Đang tải báo cáo" />
            ) : q.error ? (
              <EmptyState
                title="Không tải được báo cáo"
                body={q.error}
                action={{ label: 'Tải lại', onPress: q.reload }}
              />
            ) : open.length === 0 ? (
              <EmptyState
                icon={Inbox}
                title="Không còn báo cáo mới"
                body="Khi người bệnh hoặc gia đình gửi triệu chứng, báo cáo nguy hiểm sẽ hiện đầu danh sách này."
              />
            ) : (
              open.map((item, i) => (
                <TriageRow key={item.report.id} item={item} first={i === 0} onReview={canReview ? review : undefined} />
              ))
            )}
          </Surface>
          {done.length > 0 && (
            <Disclosure label={`Đã xem (${done.length})`}>
              <Surface overflow="hidden" opacity={0.8}>
                {done.map((item, i) => (
                  <TriageRow key={item.report.id} item={item} first={i === 0} />
                ))}
              </Surface>
            </Disclosure>
          )}
        </YStack>

        <ConsultRequests />

        {/* Dev-only: lets a tester see the optimistic rollback. Kept out of the page header. */}
        {process.env.NODE_ENV === 'development' && (
          <Btn
            tone="quiet"
            size="sm"
            icon={WifiOff}
            alignSelf="flex-start"
            onPress={simulateFailureOnce}
            aria-label="Giả lập mất kết nối cho thao tác tiếp theo"
          >
            Giả lập mất mạng
          </Btn>
        )}
      </YStack>
    </Shell>
  )
}

function TriageRow({ item, first, onReview }: { item: TriageItem; first: boolean; onReview?: (id: string) => void }) {
  const { patient, report, severity, reasons } = item
  const sc = score(patient)
  const series = scoreSeries(patient)
  const delta = series.length >= 2 ? series[series.length - 1].value - series[series.length - 2].value : undefined
  const router = useRouter()
  const href = `/doctor/patients/${patient.id}`
  const focusRing = {
    outlineColor: { 'focus-visible': '$brand' },
    outlineWidth: { 'focus-visible': 2 },
    outlineStyle: { 'focus-visible': 'solid' },
  } as const
  // A row holding the "Đã xem" button cannot itself be role=link (no interactive nesting), so the name carries the link.
  const rowLink = onReview
    ? {}
    : { role: 'link' as const, tabIndex: 0, 'aria-label': `Mở hồ sơ ${patient.name}`, ...focusRing, outlineOffset: -2 }
  return (
    <XStack
      {...rowLink}
      onPress={() => router.push(href)}
      cursor="pointer"
      borderTopWidth={first ? 0 : 1}
      borderColor="$line"
      paddingVertical={10}
      paddingHorizontal={16}
      gap={16}
      alignItems="center"
      flexWrap="wrap"
      backgroundColor={{ default: severity === 'danger' ? 'rgba(220, 38, 38, 0.025)' : 'transparent', hover: '$paper' }}
    >
      {/* who and what happened sit together; actions sit apart */}
      <XStack flex={1} minWidth={280} gap={12} alignItems="flex-start">
        <Avatar name={patient.name} size={36} />
        <YStack flex={1} gap={2}>
          <XStack gap={10} alignItems="center" flexWrap="wrap">
            <Text
              fontFamily="$body"
              fontSize="$2"
              fontWeight="600"
              color="$ink"
              {...(onReview
                ? {
                    role: 'link' as const,
                    tabIndex: 0,
                    ...focusRing,
                    outlineOffset: 2,
                    borderRadius: 4,
                    onKeyDown: (e: { key: string }) => e.key === 'Enter' && router.push(href),
                  }
                : {})}
            >
              {patient.name}
            </Text>
            <Caption>
              {fmt.age(patient.dob)} · {patient.code}
            </Caption>
            {severity !== 'stable' && <SeverityTag severity={severity} />}
            <Caption>{fmt.ago(report.at)}</Caption>
          </XStack>
          <Body
            small
            strong={severity === 'danger'}
            color={severity === 'danger' ? '$danger' : '$ink'}
            numberOfLines={2}
          >
            {reasons.length
              ? reasons.join('. ')
              : report.symptoms.map((k) => symptomLabel[k]).join(', ') || 'Không ghi nhận triệu chứng'}
          </Body>
          {(report.note || report.photoCount > 0) && (
            <XStack gap={6} alignItems="flex-start">
              {report.note && (
                <Body small muted numberOfLines={2} flexShrink={1}>
                  “{report.note}”
                </Body>
              )}
              {report.photoCount > 0 && (
                <XStack gap={4} alignItems="center" flexShrink={0} aria-label={`${report.photoCount} ảnh`}>
                  <Icon as={Camera} size={12} color="$inkSubtle" />
                  <Caption>{report.photoCount}</Caption>
                </XStack>
              )}
            </XStack>
          )}
        </YStack>
      </XStack>

      {/* Phones wrap this row: the score starts under the name, the button ends at the edge. */}
      <YStack width={{ default: 'auto', md: 80 }} marginLeft={{ default: 48, md: 0 }}>
        <ScoreValue size="cell" kind={sc?.kind} value={sc?.value} delta={delta} />
      </YStack>

      <YStack gap={4} width={140} display={{ default: 'none', md: 'flex' }}>
        {/* Stool colour only screens infants (biliary atresia); adults show urine or temperature instead */}
        {scoreKind(patient) === 'PELD' ? (
          patient.stoolHistory.length ? (
            <StoolStrip history={patient.stoolHistory.slice(-7)} />
          ) : (
            <Caption color="$inkSubtle">Chưa ghi màu phân</Caption>
          )
        ) : (
          <Caption color="$inkSubtle">
            {report.urine
              ? `Nước tiểu: ${urineLabel[report.urine]}`
              : report.temperature
                ? `${fmt.num(report.temperature, 1)} °C`
                : '–'}
          </Caption>
        )}
      </YStack>

      {/* slot always renders so reviewed rows keep their score and stool columns aligned */}
      <XStack width={112} justifyContent="flex-end" marginLeft={{ default: 'auto', md: 0 }}>
        {onReview && (
          <Btn
            tone="quiet"
            size="sm"
            icon={Check}
            aria-label={`Đánh dấu đã xem báo cáo của ${patient.name}`}
            onPress={(e) => {
              e?.stopPropagation?.()
              onReview(report.id)
            }}
          >
            Đã xem
          </Btn>
        )}
      </XStack>
    </XStack>
  )
}

function ConsultRequests() {
  const q = useQuery(() => api.patients())
  const router = useRouter()
  const rows = (q.data ?? []).filter((p) => p.consultRequest?.status === 'moi')
  if (!rows.length) return null
  return (
    <YStack gap={12}>
      <SectionHead title="Đăng ký nghe tư vấn ghép gan" count={rows.length} />
      <Surface overflow="hidden">
        {rows.map((p, i) => (
          <XStack
            key={p.id}
            paddingVertical={10}
            paddingHorizontal={16}
            gap={12}
            alignItems="center"
            borderTopWidth={i ? 1 : 0}
            borderColor="$line"
            flexWrap="wrap"
          >
            <Avatar name={p.name} size={36} />
            <YStack flex={1} minWidth={240} gap={1}>
              <XStack gap={10} alignItems="center" flexWrap="wrap">
                <Text fontFamily="$body" fontSize="$2" fontWeight="600" color="$ink">
                  {p.name}
                </Text>
                <Caption>
                  {fmt.age(p.dob)} · {p.code}
                </Caption>
              </XStack>
              <Body small muted numberOfLines={1}>
                “{p.consultRequest!.note}”
              </Body>
              <Caption>
                {p.caregiver.relation === 'Bản thân'
                  ? 'Người bệnh tự đăng ký'
                  : `${p.caregiver.relation} ${p.caregiver.name}`}
                {' · '}
                {p.caregiver.phone}
              </Caption>
            </YStack>
            <Caption width={92} textAlign="right" display={{ default: 'none', md: 'flex' }}>
              {fmt.ago(p.consultRequest!.at)}
            </Caption>
            <Btn tone="secondary" size="sm" onPress={() => router.push(`/doctor/patients/${p.id}?tab=transplant`)}>
              Xem và hẹn tư vấn
            </Btn>
          </XStack>
        ))}
      </Surface>
    </YStack>
  )
}
