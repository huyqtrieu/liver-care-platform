'use client'

import type { AlertListItem, SymptomQueueItem } from '@liver-care/contracts'
import { alertState, reportSummary, reviewOutcomeLabel, waitedFor } from '@liver-care/core'
import {
  Avatar,
  Body,
  Btn,
  Caption,
  decisionSupportLabel,
  EmptyState,
  Notice,
  Pill,
  SectionHead,
  SeverityTag,
  SkeletonList,
  Surface,
  useQuery,
} from '@liver-care/ui'
import { Inbox } from 'lucide-react-native'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { XStack, YStack } from 'tamagui'
import { PageHead, Shell } from '@/components/Shell'
import { openAlerts, reviewQueue, takenAlerts } from '@/lib/client/alerts'
import { useAlertWatch } from '@/lib/client/alertWatch'
import { serverNow } from '@/lib/client/fetch'
import { AlertBanners } from './AlertBanners'
import { ReportActions } from './ReportActions'

type Kind = 'interactive' | 'polling'
const load = async (kind: Kind) => {
  const [queue, open, taken] = await Promise.all([reviewQueue(kind), openAlerts(kind), takenAlerts(kind)])
  return { queue, alerts: new Map([...open.data, ...taken.data].map((a) => [a.id, a])) }
}

/** `/doctor` on the real API (M5-L8a; FR-205, FR-1207; GAP-01, GAP-07, GAP-28). */
export function RealQueue({ appointments }: { appointments?: number }) {
  // The first load is the person's; the ones that follow the watch are polling.
  const kind = useRef<Kind>('interactive')
  const q = useQuery(() => load(kind.current).catch(() => Promise.reject(new Error('Không tải được hàng chờ.'))))
  const { updatedAt } = useAlertWatch()
  const router = useRouter()
  const { refresh } = q
  useEffect(() => {
    if (!updatedAt) return
    kind.current = 'polling'
    void refresh()
  }, [updatedAt, refresh])

  const rows = q.data?.queue.data ?? []
  const more = (q.data?.queue.pagination.totalItems ?? 0) - rows.length
  return (
    <Shell>
      <PageHead title="Cần xử lý" description={decisionSupportLabel} />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={32} gap={16} maxWidth={1680}>
        <AlertBanners onRetry={q.reload} />
        {/* The banner speaks for the counts; this list is another request and can fail alone. */}
        {q.error && q.data && (
          <Notice
            text="Không tải lại được danh sách. Các dòng dưới đây có thể đã cũ và thiếu báo cáo mới."
            onRetry={q.reload}
          />
        )}
        <XStack gap={12} alignItems="center" flexWrap="wrap">
          <SectionHead title="Báo cáo triệu chứng chờ xử lý" count={q.data?.queue.pagination.totalItems} />
          {appointments !== undefined && (
            <Btn tone="quiet" size="sm" onPress={() => router.push('/doctor/appointments')}>
              {`${appointments} lịch hẹn hôm nay`}
            </Btn>
          )}
        </XStack>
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
              <EmptyState
                icon={Inbox}
                title="Không còn báo cáo chờ xử lý"
                body="Khi gia đình gửi triệu chứng, báo cáo nguy hiểm sẽ hiện đầu danh sách này."
              />
            )
          ) : q.error ? (
            <EmptyState
              title={q.error}
              body="Kiểm tra mạng rồi tải lại."
              action={{ label: 'Tải lại', onPress: q.reload }}
            />
          ) : (
            <SkeletonList rows={4} label="Đang tải báo cáo" />
          )}
        </Surface>
        {more > 0 && (
          <Caption>{`Còn ${more} báo cáo ít khẩn cấp hơn, hiện ra khi xử lý bớt các báo cáo trên.`}</Caption>
        )}
      </YStack>
    </Shell>
  )
}

export const reportHref = (reportId: string, alertId: string | null) =>
  `/doctor/reports/${reportId}${alertId ? `?alert=${alertId}` : ''}`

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
  const now = serverNow() ?? Date.now()
  const urgent = report.severity === 'danger' || report.severity === null
  const state = alert && alertState(alert, now)
  const last = report.lastReview
  return (
    <XStack
      paddingVertical={12}
      paddingHorizontal={16}
      gap={16}
      alignItems="flex-start"
      flexWrap="wrap"
      borderTopWidth={first ? 0 : 1}
      borderColor="$line"
      backgroundColor={urgent && !alert?.acknowledgement ? 'rgba(220, 38, 38, 0.025)' : 'transparent'}
    >
      <Avatar name={report.patient.displayName} size={36} />
      <YStack flex={1} minWidth={240} gap={4}>
        <XStack gap={10} alignItems="center" flexWrap="wrap">
          <Link href={reportHref(report.id, report.alertId)} style={{ textDecoration: 'none' }}>
            <Body strong color="$brand">
              {report.patient.displayName}
            </Body>
          </Link>
          <Caption>{report.patient.code}</Caption>
          {report.severity ? <SeverityTag severity={report.severity} /> : <Pill tint="caution">Chưa phân loại</Pill>}
          <Caption>{`${report.reportedBy ?? 'Người nhà'} gửi ${waitedFor(report.receivedAt, now)} trước`}</Caption>
        </XStack>
        <Body small strong={urgent} color={urgent ? '$danger' : '$ink'}>
          {reportSummary(report)}
        </Body>
        {report.note && (
          <Body small muted numberOfLines={2}>
            “{report.note}”
          </Body>
        )}
        {state && (
          <Caption color={state.tone === 'danger' ? '$danger' : state.tone === 'caution' ? '$caution' : '$inkMuted'}>
            {state.text}
          </Caption>
        )}
        {last && (
          <Caption>{`${last.by}, ${waitedFor(last.at, now)} trước: ${last.outcome ? reviewOutcomeLabel[last.outcome] : 'đã đọc'}`}</Caption>
        )}
      </YStack>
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
    </XStack>
  )
}
