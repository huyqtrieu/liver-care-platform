import { api, can, fmt, score, simulateFailureOnce, symptomLabel, type TriageItem } from '@liver-care/core'
import {
  Avatar,
  Body,
  Btn,
  Caption,
  Disclosure,
  EmptyState,
  IconButton,
  Notice,
  Num,
  SeverityTag,
  SkeletonList,
  Surface,
  useMe,
  useOptimistic,
  useQuery,
} from '@liver-care/ui'
import { router } from 'expo-router'
import { Check } from 'lucide-react-native'
import { XStack, YStack } from 'tamagui'
import { RealAlerts } from '@/lib/alerts/RealAlerts'
import { REAL_API } from '@/lib/api/mode'
import { ListRow } from '@/lib/ListRow'
import { Page } from '@/lib/Page'
import { ScoreChip } from '@/lib/ScoreChip'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { useOnReturn } from '@/lib/useOnReturn'

function ReportRow({ item, onReviewed, first }: { item: TriageItem; onReviewed?: () => void; first?: boolean }) {
  const { report, patient, severity, reasons } = item
  const sc = score(patient)
  return (
    <ListRow
      first={first}
      onPress={() => router.push(`/staff/patients/${patient.id}`, { withAnchor: true })}
      leading={<Avatar name={patient.name} size={48} />}
      title={
        <XStack gap={8} alignItems="center" flexWrap="wrap">
          <Body strong flexShrink={1} numberOfLines={1}>
            {patient.name}
          </Body>
          <SeverityTag severity={severity} />
        </XStack>
      }
      sub={
        <Body small strong={severity === 'danger'} color={severity === 'danger' ? '$danger' : '$ink'} numberOfLines={3}>
          {reasons.length
            ? reasons.join('. ')
            : report.symptoms.length
              ? report.symptoms.map((s) => symptomLabel[s]).join(', ')
              : 'Không có dấu hiệu bất thường'}
        </Body>
      }
      trailing={onReviewed ? undefined : <ScoreChip score={sc} />}
      action={
        onReviewed && (
          <YStack alignItems="flex-end" gap={8}>
            <ScoreChip score={sc} />
            <IconButton
              icon={Check}
              label={`Đánh dấu đã xem báo cáo của ${patient.name}`}
              onPress={(e?: { stopPropagation?: () => void }) => (e?.stopPropagation?.(), onReviewed())}
            />
          </YStack>
        )
      }
    >
      <Caption numberOfLines={1}>
        {fmt.ago(report.at)}
        {report.note ? ` · “${report.note}”` : ''}
      </Caption>
    </ListRow>
  )
}

export default function Alerts() {
  return REAL_API ? <RealAlerts /> : <MockAlerts />
}

function MockAlerts() {
  const me = useMe()
  const q = useQuery(() => api.triageQueue(), [])
  // A danger report that arrived after the first mount must show when the nurse comes back to this tab (HZ-60).
  useOnReturn(q.reload)
  const opt = useOptimistic(q.data, q.setData)

  const markReviewed = (id: string) =>
    q.data &&
    opt.run(
      q.data.map((it) => (it.report.id === id ? { ...it, report: { ...it.report, status: 'reviewed' as const } } : it)),
      () => api.markReviewed(id),
    )

  const open = q.data?.filter((i) => i.report.status === 'new') ?? []
  const done = q.data?.filter((i) => i.report.status === 'reviewed') ?? []
  const danger = open.filter((i) => i.severity === 'danger').length

  return (
    <Page onRefresh={q.refresh}>
      <ScreenHeader
        title="Cảnh báo"
        description={
          q.data ? (
            <>
              <Num scale="small" color={danger ? '$danger' : '$inkMuted'}>
                {danger}
              </Num>{' '}
              nguy hiểm,{' '}
              <Num scale="small" color="$inkMuted">
                {open.length}
              </Num>{' '}
              báo cáo mới
            </>
          ) : (
            'Đang tải cảnh báo'
          )
        }
      />

      {opt.error && <Notice text={`${opt.error} Báo cáo đã được đưa lại vào danh sách.`} onClose={opt.clearError} />}
      {q.error && <Notice text={q.error} onRetry={q.reload} />}

      <Surface overflow="hidden">
        {q.loading && !q.data ? (
          <SkeletonList rows={4} label="Đang tải cảnh báo" />
        ) : open.length === 0 ? (
          <YStack paddingHorizontal={20}>
            <EmptyState
              title="Không có báo cáo mới"
              body="Khi người bệnh hoặc gia đình gửi triệu chứng, báo cáo sẽ hiện ở đây, nguy hiểm nhất ở trên cùng."
              action={{ label: 'Tải lại', onPress: q.reload }}
            />
          </YStack>
        ) : (
          open.map((it, i) => (
            <ReportRow
              key={it.report.id}
              item={it}
              first={i === 0}
              onReviewed={can(me, 'symptom:review', it.patient) ? () => markReviewed(it.report.id) : undefined}
            />
          ))
        )}
      </Surface>

      {done.length > 0 && (
        <Disclosure label={`Xem báo cáo đã xem (${done.length})`}>
          <Surface overflow="hidden" opacity={0.85}>
            {done.map((it, i) => (
              <ReportRow key={it.report.id} item={it} first={i === 0} />
            ))}
          </Surface>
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
