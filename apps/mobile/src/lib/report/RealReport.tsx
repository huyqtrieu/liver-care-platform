import type { CreateSymptomReportBody, SymptomReport } from '@liver-care/contracts'
import {
  type Attempt,
  attemptFor,
  fmt,
  type GrowthEntry,
  guidanceOf,
  isWaiting,
  receiptText,
  type StoolColor,
  type SymptomKey,
  sendFailure,
  sendStateText,
  symptomLabel,
  type UrineAmount,
  waitState,
} from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  Checkbox,
  Chip,
  EmptyState,
  Heading,
  Notice,
  parseDecimal,
  SectionHead,
  Segmented,
  SeverityTag,
  SkeletonList,
  StoolCardPicker,
  Surface,
  TextField,
  Title,
  usePoll,
  useQuery,
} from '@liver-care/ui'
import { type Href, router } from 'expo-router'
import { useRef, useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { ApiError } from '@/lib/api/client'
import { idempotencyKey } from '@/lib/api/documents'
import { patientDetail } from '@/lib/api/records'
import { latestReports, recentReports, sendReport } from '@/lib/api/reports'
import { Page } from '@/lib/Page'
import { type LinkedRecord, useRealRecord } from '@/lib/realRecord'
import { dropEndedReminders, remindReport } from '@/lib/reportReminders'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { useServerNow } from '@/lib/useServerNow'
import { isChild } from '@/lib/who'
import { CallDepartment, CallEmergency, SafetyCard } from './EmergencyHelp'
import { reportSent } from './justSent'
import { appetiteOptions, dangerKeys, postTransplantKeys, symptoms, urineOptions } from './options'
import { ReportReminderNotice } from './ReportReminderNotice'
import { setSending } from './unsent'

/**
 * Symptom report on the real API (M5-L10a, L10b; FR-201, FR-203, FR-204, FR-206; HZ-03, HZ-40, HZ-71). The severity is
 * the server's or none at all. Photos and weight are left out: the server has nowhere to put them yet (GAP-39).
 * `standalone`: opened from the consent screen, outside the tabs (D-21, HZ-59).
 */
export function RealReport({ standalone }: { standalone?: boolean }) {
  const { list, record, pick, error, reload } = useRealRecord()
  const emergencyHref: Href = standalone ? '/login/emergency' : '/patient/record/emergency'
  const space = standalone ? 32 : undefined
  if (record?.level === 'full')
    return (
      // A new form per record: nothing typed for one child can be sent for another.
      <ReportForm
        key={record.patientId}
        record={record}
        onOther={list && list.length > 1 ? () => pick('') : undefined}
        emergencyHref={emergencyHref}
        bottomSpace={space}
      />
    )
  return (
    <Page bottomSpace={space}>
      <ScreenHeader back={standalone ? 'trang trước' : undefined} title="Ghi triệu chứng" />
      {error && !list ? (
        <Notice text="Không tải được hồ sơ nên chưa ghi báo cáo được. Kiểm tra mạng rồi thử lại." onRetry={reload} />
      ) : !list ? (
        <SkeletonList rows={2} label="Đang tải hồ sơ" />
      ) : record ? (
        <YStack gap={12}>
          <RecordCard record={record} onOther={list.length > 1 ? () => pick('') : undefined} />
          <Notice
            tone="caution"
            text="Bạn chỉ có quyền xem hồ sơ này, không gửi báo cáo được. Nhờ người có liên kết đầy đủ ghi, hoặc gọi khoa."
          />
        </YStack>
      ) : !list.length ? (
        <EmptyState
          title="Tài khoản chưa có hồ sơ nào đang liên kết"
          body="Khoa liên kết hồ sơ khi bạn đến khám. Hỏi điều dưỡng tại quầy."
        />
      ) : (
        <YStack gap={12}>
          <Heading>Báo cáo này của ai?</Heading>
          {list.map((r) => (
            <Btn key={r.patientId} tone="secondary" onPress={() => pick(r.patientId)}>
              {`${r.name}, sinh ${fmt.date(r.dob)}`}
            </Btn>
          ))}
        </YStack>
      )}
      <SafetyCard emergencyHref={emergencyHref} />
    </Page>
  )
}

/** Name and date of birth stay in view on the form and on the result (HZ-71). */
function RecordCard({ record, onOther }: { record: LinkedRecord; onOther?: () => void }) {
  return (
    <XStack padding={12} gap={12} borderRadius={12} backgroundColor="$brandSoft" alignItems="center">
      <YStack flex={1} gap={2}>
        <Caption>Báo cáo của</Caption>
        <Body strong>{record.name}</Body>
        <Caption>{`Sinh ngày ${fmt.date(record.dob)} · Mã ${record.code}`}</Caption>
      </YStack>
      {onOther && (
        <Btn tone="secondary" size="sm" onPress={onOther}>
          Đổi hồ sơ
        </Btn>
      )}
    </XStack>
  )
}

type Sent =
  | { state: 'sending' | 'notStored' | 'unknown'; report?: undefined }
  /** `read`: when the phone last had this from the server. */
  | { state: 'stored'; report: SymptomReport; read: string }
const EMPTY = { picked: [] as SymptomKey[], noSymptoms: false, temp: '', note: '' }
type Draft = typeof EMPTY & { stool?: StoolColor; urine?: UrineAmount; appetite?: GrowthEntry['appetite'] }
const when = (iso: string) => `${fmt.time(iso)} ${fmt.date(iso)}`

function ReportForm({
  record,
  onOther,
  emergencyHref,
  bottomSpace,
}: {
  record: LinkedRecord
  onOther?: () => void
  emergencyHref: Href
  bottomSpace?: number
}) {
  const id = record.patientId
  // Only narrows the list of signs. Not loaded or refused (consent pending): every sign stays on offer.
  const detail = useQuery(() => patientDetail(id), [id]).data
  const history = useQuery(() => latestReports(id), [id])
  const [d, setD] = useState<Draft>(EMPTY)
  const [sent, setSent] = useState<Sent>()
  const attempt = useRef<Attempt>(undefined)
  const pressedAt = useRef(0)
  const [remindFailed, setRemindFailed] = useState(false)
  const maybeStored = useRef(false)

  const child = isChild({ dob: record.dob })
  // A sign makes it no longer a "no symptoms" report.
  const sign = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch, noSymptoms: false }))
  const toggle = (k: SymptomKey) =>
    sign({ picked: d.picked.includes(k) ? d.picked.filter((x) => x !== k) : [...d.picked, k] })
  const chips = symptoms.filter(
    (k) =>
      d.picked.includes(k) ||
      (!(child && k === 'phanBac') &&
        !(child && k === 'luLan' && fmt.ageMonths(record.dob) < 36) &&
        (!detail || !!detail.transplantedAt || !postTransplantKeys.includes(k))),
  )
  const temperature = parseDecimal(d.temp)
  const fever = d.picked.includes('sot')
  const tempError =
    fever && d.temp.trim() && !(temperature !== undefined && temperature >= 34 && temperature <= 43)
      ? 'Nhập nhiệt độ từ 34 đến 43 °C, ví dụ 38,5.'
      : undefined
  const hasContent = d.noSymptoms || d.picked.length > 0 || d.stool !== undefined || d.urine !== undefined
  const content = {
    symptoms: d.picked,
    noSymptoms: d.noSymptoms || undefined,
    temperature: fever ? temperature : undefined,
    stoolColor: d.stool,
    urine: d.urine,
    appetite: d.appetite,
    note: d.note.trim() || undefined,
    photoCount: 0,
  } satisfies CreateSymptomReportBody

  const remind = (report?: SymptomReport, replaces?: string) => {
    const key = attempt.current?.key
    if (!key) return
    const sending = { key, patientId: id, noSymptoms: d.noSymptoms, pressedAt: pressedAt.current, report }
    void remindReport(sending, replaces).then((set) => setRemindFailed(!set))
  }
  const send = async () => {
    const next = attemptFor(attempt.current, id, content, { key: idempotencyKey(), at: new Date().toISOString() })
    if (next !== attempt.current) maybeStored.current = false
    const replaces = attempt.current?.key
    attempt.current = next
    pressedAt.current = Date.now()
    // Before the network: an app closed while sending still reminds.
    remind(undefined, replaces)
    setSent({ state: 'sending' })
    setSending(true)
    try {
      const report = await sendReport(id, next.key, { ...content, at: next.at })
      setSending(false)
      remind(report)
      reportSent({ record, report })
      setSent({ state: 'stored', report, read: new Date().toISOString() })
    } catch (e) {
      const failure = e instanceof ApiError ? e : {}
      // 401: the session is over and the sign-in screen has to say what became of the report.
      if (!(e instanceof ApiError && e.status === 401)) setSending(false)
      const state = sendFailure(failure, maybeStored.current)
      maybeStored.current = state === 'unknown'
      setSent({ state })
    }
  }
  const startOver = () => {
    attempt.current = undefined
    setD(EMPTY)
    setSent(undefined)
    history.reload()
  }

  // "Đã xem" arrives while the family is still looking at the result.
  const waiting = sent?.state === 'stored' && !sent.report.handledAt && !sent.report.noSymptoms
  usePoll(
    async () => {
      const latest = (await recentReports(id)).data
      dropEndedReminders(latest)
      setSent((s) => {
        const report = s?.state === 'stored' && latest.find((r) => r.id === s.report.id)
        return report ? { state: 'stored', report, read: new Date().toISOString() } : s
      })
    },
    30_000,
    waiting,
  )

  if (sent)
    return (
      <Page bottomSpace={bottomSpace}>
        <RecordCard record={record} />
        <Result sent={sent} record={record} child={child} note={!!content.note} emergencyHref={emergencyHref} />
        {!d.noSymptoms && (!sent.report || isWaiting(sent.report)) && (
          <ReportReminderNotice
            failed={remindFailed}
            remind={(asked) => {
              if (asked) pressedAt.current = Date.now()
              remind(sent.report)
            }}
          />
        )}
        {sent.state === 'stored' ? (
          <Btn tone="secondary" onPress={startOver}>
            Ghi báo cáo khác
          </Btn>
        ) : (
          sent.state !== 'sending' && (
            <YStack gap={8}>
              <Btn onPress={send}>Gửi lại</Btn>
              <Btn tone="secondary" onPress={() => setSent(undefined)}>
                Sửa báo cáo
              </Btn>
              <Caption>
                Nội dung chỉ giữ trên màn hình này. Đăng xuất, đổi hồ sơ hoặc tắt ứng dụng là mất báo cáo chưa gửi.
              </Caption>
            </YStack>
          )
        )}
      </Page>
    )

  const chip = (k: SymptomKey, tone?: 'danger') => (
    <Chip key={k} selected={d.picked.includes(k)} tone={tone} onPress={() => toggle(k)}>
      {symptomLabel[k]}
    </Chip>
  )
  return (
    <Page
      bottomSpace={bottomSpace}
      footer={
        <YStack paddingHorizontal={16} paddingVertical={8} gap={4}>
          {!hasContent && (d.note.trim() || d.appetite) && (
            <Caption>
              {child
                ? 'Chọn ít nhất một dấu hiệu, màu phân hoặc nước tiểu để gửi.'
                : 'Chọn ít nhất một dấu hiệu, nước tiểu hoặc "không có dấu hiệu bất thường" để gửi.'}
            </Caption>
          )}
          <Btn disabled={!hasContent || !!tempError} onPress={send}>
            {`Gửi báo cáo của ${record.name}`}
          </Btn>
        </YStack>
      }
    >
      <ScreenHeader
        back={bottomSpace === undefined ? undefined : 'trang trước'}
        title="Hôm nay thế nào?"
        description="Chọn những gì đang gặp. Có dấu hiệu nặng thì gọi ngay, không chờ trả lời trên ứng dụng."
      />
      <RecordCard record={record} onOther={onOther} />

      {child && (
        <YStack gap={12}>
          <Heading>Màu phân lần gần nhất</Heading>
          <Caption>So với màu thật dưới ánh sáng ban ngày.</Caption>
          <StoolCardPicker value={d.stool} onChange={(stool) => sign({ stool })} />
        </YStack>
      )}

      <YStack gap={12}>
        <Heading>{child ? 'Bé có dấu hiệu nào?' : 'Có dấu hiệu nào?'}</Heading>
        {/* FR-204: only from 12 years; for younger children the stool card answers this (OQ-039). */}
        {!child && (
          <Checkbox
            checked={d.noSymptoms}
            onChange={(on) =>
              setD((x) => (on ? { ...EMPTY, note: x.note, noSymptoms: true } : { ...x, noSymptoms: false }))
            }
            label="Hôm nay không có dấu hiệu bất thường"
          />
        )}
        <YStack gap={8}>
          <Caption fontWeight="600">Thường gặp</Caption>
          <XStack flexWrap="wrap" gap={8}>
            {chips.filter((k) => !dangerKeys.includes(k)).map((k) => chip(k))}
          </XStack>
        </YStack>
        <YStack gap={8}>
          <Caption fontWeight="600" color="$danger">
            Dấu hiệu nguy hiểm
          </Caption>
          <XStack flexWrap="wrap" gap={8}>
            {chips.filter((k) => dangerKeys.includes(k)).map((k) => chip(k, 'danger'))}
          </XStack>
        </YStack>
      </YStack>

      {fever && (
        <TextField
          label="Nhiệt độ"
          value={d.temp}
          onChangeText={(temp) => setD((x) => ({ ...x, temp }))}
          inputMode="decimal"
          placeholder="38,5"
          suffix="°C"
          error={tempError}
          width={180}
        />
      )}

      <YStack gap={12}>
        <Heading>Lượng nước tiểu trong ngày</Heading>
        <XStack role="radiogroup" aria-label="Lượng nước tiểu" flexWrap="wrap" gap={8}>
          {urineOptions.map((o) => (
            <Chip
              key={o.value}
              role="radio"
              selected={d.urine === o.value}
              tone={o.value === 'ratIt' ? 'danger' : 'brand'}
              onPress={() => sign({ urine: d.urine === o.value ? undefined : o.value })}
            >
              {o.label}
            </Chip>
          ))}
        </XStack>
      </YStack>

      <YStack gap={12}>
        <Heading>Ăn uống</Heading>
        <Segmented
          label="Ăn uống"
          options={appetiteOptions}
          value={d.appetite}
          onChange={(appetite) => sign({ appetite })}
        />
      </YStack>

      <TextField
        label="Ghi chú"
        value={d.note}
        onChangeText={(note) => setD((x) => ({ ...x, note }))}
        multiline
        maxLength={1000}
        hint="Hệ thống không phân loại ghi chú. Dấu hiệu nặng thì chọn ở trên, hoặc gọi khoa."
        placeholder={child ? 'Ví dụ: bé bú ít từ chiều.' : 'Ví dụ: chân phù nhiều hơn, đêm qua khó ngủ.'}
      />
      <Caption>Đăng xuất, đổi hồ sơ hoặc tắt ứng dụng là mất nội dung chưa gửi.</Caption>

      {!!history.data?.data.length && (
        <YStack gap={8}>
          <SectionHead title="Báo cáo đã gửi gần đây" />
          {history.data.data.map((r) => (
            <YStack key={r.id} gap={2}>
              <Body small strong>
                {when(r.receivedAt)}
              </Body>
              <Caption>{receiptText(r, when)}</Caption>
            </YStack>
          ))}
        </YStack>
      )}
    </Page>
  )
}

function Result({
  sent,
  record,
  child,
  note,
  emergencyHref,
}: {
  sent: Sent
  record: LinkedRecord
  child: boolean
  note: boolean
  emergencyHref: Href
}) {
  const { report, state } = sent
  const now = useServerNow()
  const wait = report && waitState(report, now, when)
  // The card already says what to do, and "Khoa đã xem" stands under the title: add only what is new.
  const waitText = wait && <Body strong>{wait.seen && wait.kind !== 'stale' ? wait.action : wait.lead}</Body>
  const guidance = guidanceOf(report)
  const title = {
    emergency: record.basis === 'self' ? 'Đến cấp cứu ngay' : `Đưa ${child ? 'bé' : 'người bệnh'} đến cấp cứu ngay`,
    callNow: 'Gọi khoa ngay',
    watch: 'Theo dõi thêm',
    noted: 'Đã ghi nhận',
    safety: report
      ? 'Đã gửi, chưa phân loại được mức độ'
      : { sending: sendStateText.sending, notStored: 'Chưa gửi được', unknown: 'Máy chủ chưa trả lời', stored: '' }[
          state
        ],
  }[guidance]
  return (
    <>
      <YStack gap={8} aria-live="polite">
        {report?.severity && <SeverityTag severity={report.severity} />}
        <Title>{title}</Title>
        {!!report?.reasons.length && <Body>{report.reasons.join(', ')}.</Body>}
        {report ? (
          <Body small muted>
            {receiptText(report, when)}
            {isWaiting(report) && ` Cập nhật lần cuối ${when(sent.read)}.`}
          </Body>
        ) : (
          state !== 'sending' && <Notice text={sendStateText[state]} />
        )}
      </YStack>
      {guidance === 'safety' && <SafetyCard emergencyHref={emergencyHref}>{waitText}</SafetyCard>}
      {(guidance === 'emergency' || guidance === 'callNow') && (
        <Surface padding={16} gap={12} borderColor="$danger" backgroundColor="$dangerSoft">
          {waitText}
          <Body>
            {guidance === 'emergency'
              ? 'Không chờ khoa trả lời. Gọi cấp cứu hoặc đến cấp cứu gần nhất.'
              : 'Gọi khoa để được hướng dẫn, không chờ trả lời trên ứng dụng. Không gọi được khoa thì đến cấp cứu gần nhất.'}
          </Body>
          {guidance === 'emergency' ? <CallEmergency /> : <CallDepartment first />}
          {guidance === 'emergency' ? <CallDepartment /> : <CallEmergency />}
          <Btn tone="secondary" onPress={() => router.push(emergencyHref, { withAnchor: true })}>
            Xem khi khẩn cấp
          </Btn>
        </Surface>
      )}
      {(guidance === 'watch' || guidance === 'noted') && (
        <Body muted>Có dấu hiệu mới hoặc nặng hơn thì ghi báo cáo mới, hoặc gọi khoa ngay.</Body>
      )}
      {report && note && <Caption>Ghi chú không được phân loại. Nếu ghi chú có dấu hiệu nặng, gọi khoa ngay.</Caption>}
    </>
  )
}
