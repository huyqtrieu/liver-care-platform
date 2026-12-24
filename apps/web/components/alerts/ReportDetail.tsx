'use client'

import type { AlertDetail, SymptomReport, SymptomReportDetail } from '@liver-care/contracts'
import {
  alertState,
  fmt,
  levelLabel,
  type RequestKind,
  reportSummary,
  reviewOutcomeLabel,
  sendLine,
  symptomLabel,
  urineLabel,
  waitedFor,
} from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  decisionSupportLabel,
  EmptyState,
  Field,
  Notice,
  Pill,
  SectionHead,
  SeverityTag,
  SkeletonList,
  Surface,
  useQuery,
} from '@liver-care/ui'
import { Phone } from 'lucide-react-native'
import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { XStack, YStack } from 'tamagui'
import { PageHead, Shell } from '@/components/Shell'
import { alertDetail, reportDetail, reportHistory } from '@/lib/client/alerts'
import { useAlertWatch } from '@/lib/client/alertWatch'
import { BffError, serverNow } from '@/lib/client/fetch'
import { AlertBanners } from './AlertBanners'
import { ReportActions } from './ReportActions'

const when = (iso: string) => `${fmt.time(iso)} ${fmt.date(iso)}`
const isAlert = (d: AlertDetail | SymptomReportDetail): d is AlertDetail => 'escalations' in d
/** A report that reached the server this much after it was written waited on the phone. */
const LATE_MS = 30 * 60_000

/** Opened from a link that knows only the report, a danger one still shows its alert, or nobody could take it there. */
async function open(reportId: string, alertId: string | undefined, kind: RequestKind) {
  if (alertId) return alertDetail(alertId, kind)
  const report = await reportDetail(reportId, kind)
  return report.alertId ? alertDetail(report.alertId, kind) : report
}

/** One report with everything needed to act on it, so nobody has to open a record that is still sample data (D-17). */
export function ReportDetail({ reportId, alertId }: { reportId: string; alertId?: string }) {
  // Opening it is the person's; what follows the watch is polling and must not hold off the idle lock (HZ-60).
  const kind = useRef<RequestKind>('interactive')
  const q = useQuery<AlertDetail | SymptomReportDetail>(
    () =>
      open(reportId, alertId, kind.current).catch((e) =>
        Promise.reject(
          new Error(
            e instanceof BffError && e.status === 404
              ? 'Không có báo cáo này, hoặc hồ sơ không còn thuộc phạm vi của bạn.'
              : 'Không tải được báo cáo. Kiểm tra mạng rồi thử lại.',
          ),
        ),
      ),
    [reportId, alertId],
  )
  const { updatedAt } = useAlertWatch()
  const { refresh } = q
  const d = q.data
  // Openings are audited one by one, so follow the watch only while this alert can still change under the reader.
  const live = !!d && isAlert(d) && d.status !== 'resolved'
  useEffect(() => {
    if (!updatedAt || !live) return
    kind.current = 'polling'
    void refresh()
  }, [updatedAt, live, refresh])

  return (
    <Shell need="symptom:review">
      <PageHead
        title={d ? d.patient.fullName : 'Báo cáo triệu chứng'}
        description={d ? `Sinh ${fmt.date(d.patient.dateOfBirth)} · ${d.patient.code}` : undefined}
        back={{ href: '/doctor', label: 'Cần xử lý' }}
      />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={32} gap={16} maxWidth={960}>
        <AlertBanners onRetry={q.reload} />
        {q.error && d && <Notice text={q.error} onRetry={q.reload} />}
        {d ? (
          <Detail d={d} onChanged={() => void refresh()} />
        ) : q.error ? (
          <EmptyState title="Không mở được báo cáo" body={q.error} action={{ label: 'Tải lại', onPress: q.reload }} />
        ) : (
          <SkeletonList rows={5} label="Đang tải báo cáo" />
        )}
      </YStack>
    </Shell>
  )
}

function Detail({ d, onChanged }: { d: AlertDetail | SymptomReportDetail; onChanged: () => void }) {
  const now = serverNow() ?? Date.now()
  const { report } = d
  const urgent = report.severity === 'danger' || report.severity === null
  const state = isAlert(d) ? alertState(d, now) : undefined
  const waitedOnPhone = report.at && Date.parse(report.receivedAt) - Date.parse(report.at) > LATE_MS
  return (
    <>
      <Surface padding={16} gap={12} borderColor={urgent ? '$danger' : undefined}>
        <XStack gap={10} alignItems="center" flexWrap="wrap">
          {report.severity ? <SeverityTag severity={report.severity} /> : <Pill tint="caution">Chưa phân loại</Pill>}
          <Caption>{decisionSupportLabel}</Caption>
        </XStack>
        <Body strong color={urgent ? '$danger' : '$ink'}>
          {reportSummary(report)}
        </Body>
        {state && <Notice tone={state.tone === 'danger' ? 'danger' : 'info'} text={state.text} />}
        {report.status === 'reviewed' ? (
          <Caption>{`Đã xử lý lúc ${report.handledAt ? when(report.handledAt) : '—'}`}</Caption>
        ) : (
          <XStack justifyContent="flex-end">
            <ReportActions
              target={{
                reportId: report.id,
                alertId: d.alertId,
                taken: report.acknowledgedAt !== null,
                needsOutcome: urgent,
                who: d.patient.fullName,
              }}
              onChanged={onChanged}
            />
          </XStack>
        )}
      </Surface>

      <Surface padding={16} gap={12}>
        <SectionHead title="Liên hệ" />
        {d.reporter ? (
          <Contact
            label="Người gửi báo cáo"
            name={`${d.reporter.name}${d.reporter.relation ? ` (${d.reporter.relation})` : ''}`}
            phone={d.reporter.phone}
            warning={
              d.reporter.stillLinked
                ? undefined
                : 'Người này không còn liên kết với hồ sơ. Kiểm tra trước khi trao đổi thông tin sức khỏe.'
            }
          />
        ) : null}
        {d.emergencyContact ? (
          <Contact
            label="Liên hệ khẩn cấp"
            name={`${d.emergencyContact.name} (${d.emergencyContact.relation})`}
            phone={d.emergencyContact.phone}
          />
        ) : (
          !d.contactsUnreadable && <Caption>Hồ sơ chưa có liên hệ khẩn cấp.</Caption>
        )}
        {d.contactsUnreadable && (
          <Notice text="Có số điện thoại đã lưu nhưng hệ thống không đọc được. Tra số trong hồ sơ giấy và báo bộ phận kỹ thuật." />
        )}
        <Field label="Bác sĩ phụ trách">{d.doctorName ?? 'Chưa có hoặc không còn làm việc'}</Field>
      </Surface>

      <Surface padding={16} gap={12}>
        <SectionHead title="Nội dung báo cáo" />
        {waitedOnPhone && report.at && (
          <Notice
            tone="caution"
            text={`Gia đình ghi lúc ${when(report.at)}, máy chủ nhận lúc ${when(report.receivedAt)}. Tình trạng có thể đã khác.`}
          />
        )}
        <Field label="Nhận lúc">{`${when(report.receivedAt)} (${waitedFor(report.receivedAt, now)} trước)`}</Field>
        {!report.at && <Caption>Máy của gia đình không gửi giờ ghi báo cáo.</Caption>}
        <Field label="Dấu hiệu đã chọn">{report.symptoms.map((k) => symptomLabel[k]).join(', ') || 'Không chọn'}</Field>
        {report.temperature !== undefined && <Field label="Nhiệt độ">{`${fmt.num(report.temperature, 1)} °C`}</Field>}
        {report.stoolColor !== undefined && <Field label="Màu phân">{`Thẻ số ${report.stoolColor}`}</Field>}
        {report.urine && <Field label="Nước tiểu">{urineLabel[report.urine]}</Field>}
        {report.note && (
          <>
            <Field label="Ghi chú của gia đình">{report.note}</Field>
            <Caption>Ghi chú không được phân loại tự động, cần đọc.</Caption>
          </>
        )}
      </Surface>

      {d.otherReportsTotal > 0 && (
        <Surface padding={16} gap={8}>
          <SectionHead title="Báo cáo khác chưa xử lý" count={d.otherReportsTotal} />
          {d.otherReports.map((r) => (
            <ReportLine key={r.id} report={r} now={now} />
          ))}
        </Surface>
      )}

      <Surface padding={16} gap={8}>
        <SectionHead title="Đã làm gì" />
        {isAlert(d) &&
          d.escalations.map((e) => (
            <Caption key={`${e.at}-${e.level}-${e.cause}`}>
              {`${when(e.at)}: ${
                e.recipientCount === 0
                  ? `${levelLabel[e.target]} không có ai nhận được`
                  : `chuyển tới ${levelLabel[e.target].toLowerCase()} (${e.recipientCount} người)`
              }`}
            </Caption>
          ))}
        {isAlert(d) &&
          d.sends.map((s) => (
            <Caption
              key={`${s.at}-${s.channel}-${s.level}`}
              color={s.handed ? undefined : '$danger'}
            >{`${when(s.at)}: ${sendLine(s)}`}</Caption>
          ))}
        {isAlert(d) && d.acknowledgement && (
          <Caption>{`${when(d.acknowledgement.at)}: ${d.acknowledgement.by} đã nhận`}</Caption>
        )}
        {d.reviews.map((r) => (
          <Caption
            key={r.at}
          >{`${when(r.at)}: ${r.by}, ${r.outcome ? reviewOutcomeLabel[r.outcome] : 'đã đọc'}`}</Caption>
        ))}
        {!d.reviews.length && !(isAlert(d) && (d.acknowledgement || d.escalations.length)) && (
          <Caption>Chưa có ai nhận hoặc xử lý.</Caption>
        )}
        {isAlert(d) && d.escalations.length > 0 && (
          <Caption>"Chuyển tới" và "đã gửi" không có nghĩa người đó đã đọc.</Caption>
        )}
      </Surface>
    </>
  )
}

function Contact({
  label,
  name,
  phone,
  warning,
}: {
  label: string
  name: string
  phone: string | null
  warning?: string
}) {
  return (
    <YStack gap={6}>
      <XStack gap={12} alignItems="center" justifyContent="space-between" flexWrap="wrap">
        <YStack>
          <Caption>{label}</Caption>
          <Body strong>{name}</Body>
        </YStack>
        {phone && (
          <Btn tone="secondary" size="sm" icon={Phone} onPress={() => window.location.assign(`tel:${phone}`)}>
            {phone}
          </Btn>
        )}
      </XStack>
      {warning && <Notice tone="caution" text={warning} />}
    </YStack>
  )
}

function ReportLine({ report, now }: { report: SymptomReport; now: number }) {
  return (
    <XStack gap={10} alignItems="center" flexWrap="wrap" paddingVertical={4}>
      {report.severity ? <SeverityTag severity={report.severity} /> : <Pill tint="caution">Chưa phân loại</Pill>}
      <Link href={`/doctor/reports/${report.id}`}>
        <Body small>{report.noSymptoms ? 'Không có dấu hiệu bất thường' : reportSummary(report)}</Body>
      </Link>
      <Caption>{`${report.reportedBy ?? 'Người nhà'}, ${waitedFor(report.receivedAt, now)} trước`}</Caption>
      {report.noSymptoms && report.note && <Caption color="$caution">{`Có ghi chú: “${report.note}”`}</Caption>}
    </XStack>
  )
}

/** Every report of one record, "no symptoms" ones and their notes included (FR-204). */
export function ReportHistory({ patientId }: { patientId: string }) {
  const q = useQuery(
    () => reportHistory(patientId).catch(() => Promise.reject(new Error('Không tải được báo cáo. Thử lại.'))),
    [patientId],
  )
  const now = serverNow() ?? Date.now()
  if (q.error) return <Notice text={q.error} onRetry={q.reload} />
  if (!q.data) return <SkeletonList rows={3} label="Đang tải báo cáo" />
  if (!q.data.data.length) return <Caption>Hồ sơ này chưa có báo cáo triệu chứng nào.</Caption>
  return (
    <YStack gap={4}>
      {q.data.data.map((r) => (
        <ReportLine key={r.id} report={r} now={now} />
      ))}
      {q.data.pagination.totalItems > q.data.data.length && <Caption>Đang hiện 100 báo cáo mới nhất.</Caption>}
    </YStack>
  )
}
