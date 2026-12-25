import type { AlertListItem, SymptomQueueItem } from '@liver-care/contracts'
import { alertState, reportSummary, reviewOutcomeLabel, waitedFor } from '@liver-care/core'
import {
  Avatar,
  Body,
  Caption,
  decisionSupportLabel,
  EmptyState,
  Notice,
  Pill,
  SeverityTag,
  SkeletonList,
  Surface,
  useQuery,
} from '@liver-care/ui'
import { router } from 'expo-router'
import { useEffect } from 'react'
import { XStack, YStack } from 'tamagui'
import { alertsWith, reviewQueue } from '@/lib/api/alerts'
import { serverClockOffset } from '@/lib/api/client'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { tap } from '@/lib/tap'
import { useOnReturn } from '@/lib/useOnReturn'
import { AlertBanners } from './AlertBanners'
import { PushNotice } from './PushNotice'
import { ReportActions } from './ReportActions'
import { useAlertWatch } from './watch'

const load = async () => {
  const [queue, open, taken] = await Promise.all([
    reviewQueue('polling'),
    alertsWith('open', 'polling'),
    alertsWith('acknowledged', 'polling'),
  ])
  return { queue, alerts: new Map([...open.data, ...taken.data].map((a) => [a.id, a])) }
}

/** Staff tab "Cảnh báo" on the real API: the same data and the same two steps as the web (M5-L9a, FR-1702). */
export function RealAlerts() {
  const q = useQuery(() => load().catch(() => Promise.reject(new Error('Không tải được cảnh báo.'))), [])
  const { refresh } = q
  useOnReturn(refresh)
  const { updatedAt } = useAlertWatch()
  useEffect(() => {
    if (updatedAt) void refresh()
  }, [updatedAt, refresh])
  const rows = q.data?.queue.data ?? []
  return (
    <Page onRefresh={refresh}>
      <ScreenHeader title="Cảnh báo" description={decisionSupportLabel} />
      <AlertBanners onRetry={q.reload} />
      <PushNotice />
      {/* The banner speaks for the counts; this list is another request and can fail alone. */}
      {q.error && q.data && (
        <Notice
          text="Không tải lại được danh sách. Các dòng dưới đây có thể đã cũ và thiếu báo cáo mới."
          onRetry={q.reload}
        />
      )}
      <Surface overflow="hidden">
        {q.data ? (
          rows.length ? (
            rows.map((r, i) => (
              <QueueRow
                key={r.id}
                report={r}
                alert={r.alertId ? q.data?.alerts.get(r.alertId) : undefined}
                first={i === 0}
                onChanged={() => void refresh()}
              />
            ))
          ) : (
            <YStack paddingHorizontal={20}>
              <EmptyState
                title="Không có báo cáo chờ xử lý"
                body="Khi gia đình gửi triệu chứng, báo cáo nguy hiểm nhất sẽ ở trên cùng."
              />
            </YStack>
          )
        ) : q.error ? (
          <YStack paddingHorizontal={20}>
            <EmptyState
              title={q.error}
              body="Kiểm tra mạng rồi tải lại."
              action={{ label: 'Tải lại', onPress: q.reload }}
            />
          </YStack>
        ) : (
          <SkeletonList rows={4} label="Đang tải cảnh báo" />
        )}
      </Surface>
    </Page>
  )
}

function QueueRow({
  report,
  alert,
  first,
  onChanged,
}: {
  report: SymptomQueueItem
  alert?: AlertListItem
  first: boolean
  onChanged: () => void
}) {
  const now = Date.now() + (serverClockOffset() ?? 0)
  const urgent = report.severity === 'danger' || report.severity === null
  const state = alert && alertState(alert, now)
  const last = report.lastReview
  const open = () =>
    router.push({ pathname: '/staff/alerts/[id]', params: { id: report.id, alert: report.alertId ?? undefined } })
  return (
    <YStack padding={16} gap={12} borderTopWidth={first ? 0 : 1} borderColor="$line">
      <XStack {...tap(open)} gap={12} alignItems="flex-start">
        <Avatar name={report.patient.displayName} size={44} />
        <YStack flex={1} gap={4}>
          <XStack gap={8} alignItems="center" flexWrap="wrap">
            <Body strong>{report.patient.displayName}</Body>
            {report.severity ? <SeverityTag severity={report.severity} /> : <Pill tint="caution">Chưa phân loại</Pill>}
          </XStack>
          <Body small strong={urgent} color={urgent ? '$danger' : '$ink'}>
            {reportSummary(report)}
          </Body>
          <Caption>{`${report.patient.code} · ${report.reportedBy ?? 'Người nhà'} gửi ${waitedFor(report.receivedAt, now)} trước`}</Caption>
          {report.note && <Caption numberOfLines={2}>“{report.note}”</Caption>}
          {state && (
            <Caption color={state.tone === 'danger' ? '$danger' : state.tone === 'caution' ? '$caution' : '$inkMuted'}>
              {state.text}
            </Caption>
          )}
          {last && (
            <Caption>{`${last.by}, ${waitedFor(last.at, now)} trước: ${last.outcome ? reviewOutcomeLabel[last.outcome] : 'đã đọc'}`}</Caption>
          )}
        </YStack>
      </XStack>
      <ReportActions
        target={{
          reportId: report.id,
          alertId: report.alertId,
          taken: report.acknowledgedAt !== null,
          needsOutcome: urgent,
          who: report.patient.displayName,
        }}
        onChanged={onChanged}
      />
    </YStack>
  )
}
