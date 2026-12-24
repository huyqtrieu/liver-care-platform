'use client'

import type { DocumentExtraction, ExtractedValue, LabUnit, PatientSummary } from '@liver-care/contracts'
import {
  type AiReviewDraft,
  type AiReviewRowCheck,
  type AiReviewRowDraft,
  aiReviewFailure,
  checkAiReview,
  type IdentityBanner,
  initAiReviewDraft,
  isoToDayText,
  labLabel,
  labUnitLabel,
  qualityLabel,
} from '@liver-care/core'
import { Body, Btn, Caption, Checkbox, Notice, Pill, SkeletonList, TextField, useQuery } from '@liver-care/ui'
import { ClipboardCheck } from 'lucide-react-native'
import { useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { decideDocument, documentExtraction } from '@/lib/client/documents'
import { BffError } from '@/lib/client/fetch'
import { ChoiceRow } from './RealLabResults'

/**
 * AI review on the real API (M3.13; FR-404, FR-405, FR-409; GAP-06, GAP-07; HZ-05, HZ-06, HZ-18, HZ-22): every value
 * starts undecided, a unit on the sheet is picked before it can be approved, flagged rows say why, out-of-range values
 * are re-confirmed, the sample date is confirmed, MELD creatinine asks dialysis, and the server's identity verdict
 * blocks or asks for a tick. Rules live in core `aiReview.ts`; the api checks them again (M3.11).
 */
const SUPPORT_LABEL = 'Công cụ hỗ trợ — bác sĩ quyết định cuối cùng'
// As printed, never rounded: the canonical digits of labMeta belong to the canonical unit, not the sheet's.
const printed = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 10 })
const stored = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })
const unitText = (u: LabUnit) => (u === 'none' ? '' : ` ${u}`)

const FAILURE_TEXT = {
  conflict: 'Tài liệu vừa được người khác duyệt hoặc đã thay đổi. Chưa lưu gì: tải lại để xem bản mới.',
  identity: 'Máy chủ chặn duyệt: danh tính trên phiếu không khớp hồ sơ. Chưa lưu gì. Tải lại để xem kết quả đối chiếu.',
  consent:
    'Người bệnh đã rút đồng ý cho AI đọc: giá trị AI chưa duyệt đã bị hủy, không duyệt được. Nhập tay từ phiếu gốc.',
  denied: 'Bạn không có quyền duyệt tài liệu của hồ sơ này.',
  unavailable: 'Dịch vụ tạm ngừng, chưa lưu được. Thử lại sau ít phút hoặc nhập tay từ phiếu gốc.',
  error: 'Có lỗi khi lưu. Thử lại.',
  validation: 'Máy chủ không nhận một số giá trị. Kiểm tra các dòng được đánh dấu rồi lưu lại.',
} as const

export function RealAiReview({
  documentId,
  version,
  patient,
  onDone,
  onManualEntry,
}: {
  documentId: string
  version: number
  patient: PatientSummary
  onDone: (message: string) => void
  onManualEntry: () => void
}) {
  const q = useQuery(() => documentExtraction(documentId), [documentId, version])
  if (q.error && !q.data) return <Notice text="Không tải được kết quả AI đọc. Thử lại." onRetry={q.reload} />
  if (!q.data) return <SkeletonList rows={3} label="Đang tải kết quả AI đọc" />
  // A new read or version starts a new draft: nothing carries over from what was on screen.
  return (
    <Review
      key={`${q.data.version}:${q.data.ai}`}
      x={q.data}
      patient={patient}
      reload={q.reload}
      onDone={onDone}
      onManualEntry={onManualEntry}
    />
  )
}

function Review({
  x,
  patient,
  reload,
  onDone,
  onManualEntry,
}: {
  x: DocumentExtraction
  patient: PatientSummary
  reload: () => void
  onDone: (message: string) => void
  onManualEntry: () => void
}) {
  const [d, setD] = useState<AiReviewDraft>(() => initAiReviewDraft(x))
  const [serverConfirm, setServerConfirm] = useState<ReadonlySet<string>>(new Set())
  const [serverRows, setServerRows] = useState<ReadonlySet<string>>(new Set())
  const [failure, setFailure] = useState<keyof typeof FAILURE_TEXT>()
  const [busy, setBusy] = useState(false)
  const check = checkAiReview(x, d, patient.dob, { serverAskedConfirm: serverConfirm })
  const blocked = check.identity.tone === 'blocked'
  const pending = x.values.filter((v) => d.rows[v.id])
  const done = x.values.filter((v) => !d.rows[v.id])

  const set = (patch: Partial<AiReviewDraft>) => {
    setD((p) => ({ ...p, ...patch }))
    setFailure(undefined)
  }
  const setRow = (id: string, patch: Partial<AiReviewRowDraft>) => {
    setD((p) => ({ ...p, rows: { ...p.rows, [id]: { ...p.rows[id], ...patch } } }))
    setServerRows((s) => new Set([...s].filter((r) => r !== id)))
    setFailure(undefined)
  }
  const rejectAll = () =>
    set({ rows: Object.fromEntries(Object.entries(d.rows).map(([id, r]) => [id, { ...r, decision: 'reject' }])) })

  const save = async () => {
    const body = check.body
    if (!body) return
    setBusy(true)
    setFailure(undefined)
    try {
      const doc = await decideDocument(x.documentId, body)
      const n = check.approving
      onDone(
        doc.ai === 'rejected'
          ? 'Đã hủy mọi giá trị AI đọc của tài liệu này. Không có giá trị nào vào hồ sơ.'
          : n
            ? `Đã duyệt ${n} giá trị vào hồ sơ, ngày lấy mẫu ${isoToDayText(body.sampledAt)}${check.rejecting ? `; hủy ${check.rejecting}` : ''}.`
            : `Đã hủy ${check.rejecting} giá trị.`,
      )
    } catch (e) {
      const f = e instanceof BffError ? aiReviewFailure(e, body) : ({ kind: 'error' } as const)
      setFailure(f.kind)
      if (f.kind === 'validation') {
        setServerConfirm((s) => new Set([...s, ...f.confirm]))
        setServerRows(new Set(Object.keys(f.rows)))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <YStack gap={12} borderWidth={1} borderColor="$line" borderRadius={12} padding={{ default: 12, md: 16 }}>
      <XStack gap={8} alignItems="center" flexWrap="wrap">
        <Body strong flex={1} minWidth={200}>
          Duyệt kết quả AI đọc
        </Body>
        <Pill tint="brand">{SUPPORT_LABEL}</Pill>
      </XStack>
      <Caption>
        Không giá trị nào vào hồ sơ cho tới khi bạn chọn đơn vị trên phiếu và duyệt từng dòng. Giá trị chưa quyết định
        giữ nguyên chờ duyệt.
        {x.quality && x.quality !== 'ok' ? ` Ảnh: ${qualityLabel[x.quality]}.` : ''}
      </Caption>

      <Identity x={x} banner={check.identity} />
      {check.identity.tone === 'tick' && (
        <YStack gap={2}>
          <Checkbox
            checked={d.identityConfirmed}
            onChange={(identityConfirmed) => set({ identityConfirmed })}
            label="Tôi đã đối chiếu họ tên, ngày sinh trên bản gốc với hồ sơ này"
          />
          {check.approving > 0 && check.errors.identityConfirmed && (
            <Caption color="$danger">{check.errors.identityConfirmed}</Caption>
          )}
        </YStack>
      )}

      <YStack gap={4}>
        <XStack gap={12} flexWrap="wrap" alignItems="flex-start">
          <TextField
            label="Ngày lấy mẫu"
            value={d.sampledAt}
            onChangeText={(sampledAt) => set({ sampledAt, sampledAtConfirmed: false })}
            placeholder="ngày/tháng/năm"
            hint={
              x.sheetDate
                ? `Gợi ý từ ngày in trên phiếu (${isoToDayText(x.sheetDate)}), không phải ngày tải lên: kiểm tra lại.`
                : 'Phiếu không đọc được ngày: nhập ngày lấy mẫu theo phiếu gốc.'
            }
            width={320}
            error={check.approving > 0 ? check.errors.sampledAt : undefined}
          />
        </XStack>
        <Checkbox
          checked={d.sampledAtConfirmed}
          disabled={!check.sampledAt}
          onChange={(sampledAtConfirmed) => set({ sampledAtConfirmed })}
          label="Ngày lấy mẫu đúng như trên phiếu gốc"
        />
        {check.approving > 0 && check.errors.sampledAtConfirmed && (
          <Caption color="$danger">{check.errors.sampledAtConfirmed}</Caption>
        )}
      </YStack>

      <YStack role="list" aria-label="Giá trị chờ duyệt">
        {pending.map((v, i) => (
          <Row
            key={v.id}
            v={v}
            first={i === 0}
            draft={d.rows[v.id]}
            c={check.rows[v.id]}
            blocked={blocked}
            serverRefused={serverRows.has(v.id)}
            onChange={(patch) => setRow(v.id, patch)}
          />
        ))}
      </YStack>
      {done.length > 0 && <Caption>{done.length} giá trị đã được quyết định trước đó.</Caption>}

      {failure && (
        <YStack gap={6}>
          <Notice text={FAILURE_TEXT[failure]} onClose={() => setFailure(undefined)} />
          <XStack gap={8}>
            {(failure === 'conflict' || failure === 'identity') && (
              <Btn size="sm" tone="secondary" onPress={reload}>
                Tải lại
              </Btn>
            )}
            {(failure === 'unavailable' || failure === 'consent') && (
              <Btn size="sm" tone="secondary" onPress={onManualEntry}>
                Nhập tay
              </Btn>
            )}
          </XStack>
        </YStack>
      )}
      <XStack gap={8} flexWrap="wrap" alignItems="center">
        <Btn size="sm" icon={ClipboardCheck} disabled={!check.body || busy} onPress={save}>
          {busy ? 'Đang lưu…' : 'Lưu quyết định'}
        </Btn>
        <Btn size="sm" tone="secondary" disabled={busy} onPress={rejectAll}>
          Hủy tất cả giá trị
        </Btn>
        <Caption flex={1} minWidth={200}>
          {check.errors.decisions ??
            `Sẽ duyệt ${check.approving}, hủy ${check.rejecting}, để chờ ${pending.length - check.approving - check.rejecting} giá trị.`}
        </Caption>
      </XStack>
    </YStack>
  )
}

function Identity({ x, banner }: { x: DocumentExtraction; banner: IdentityBanner }) {
  const id = x.identity
  const sheet = [
    id?.name ? `tên ${id.name}` : 'không đọc được tên',
    id?.dob ? `ngày sinh ${isoToDayText(id.dob)}` : id?.birthYear ? `năm sinh ${id.birthYear}` : 'không có ngày sinh',
    id?.code ? `mã ${id.code}` : 'không có mã',
  ].join(' · ')
  const tone = banner.tone === 'blocked' ? 'danger' : banner.tone === 'tick' ? 'caution' : 'stable'
  return (
    <YStack
      gap={6}
      padding={12}
      borderRadius={12}
      backgroundColor={banner.tone === 'blocked' ? '$dangerSoft' : banner.tone === 'tick' ? '$cautionSoft' : '$paper'}
      role={banner.tone === 'blocked' ? 'alert' : 'status'}
    >
      <XStack gap={8} alignItems="center" flexWrap="wrap">
        <Pill tint={tone}>
          {banner.tone === 'blocked' ? 'Chặn duyệt' : banner.tone === 'tick' ? 'Cần xác nhận' : 'Khớp hồ sơ'}
        </Pill>
        {banner.parentOnly && <Pill tint="caution">Chỉ khớp tên mẹ</Pill>}
        <Body small strong flex={1} minWidth={200}>
          {banner.title}
        </Body>
      </XStack>
      <Caption>Trên phiếu: {sheet}</Caption>
      {banner.parentOnly && (banner.siblings.length > 0 || banner.othersOutOfScope > 0 || banner.undetermined) && (
        <YStack gap={2}>
          <Caption color="$ink">Hồ sơ khác của cùng người mẹ/người chăm sóc:</Caption>
          {banner.siblings.map((s) => (
            <Caption key={s.id}>
              • {s.name} · {s.code} · sinh {isoToDayText(s.dob)}
            </Caption>
          ))}
          {banner.othersOutOfScope > 0 && <Caption>+ {banner.othersOutOfScope} hồ sơ khác</Caption>}
          {banner.undetermined && <Caption>Không đếm được hết hồ sơ của người chăm sóc: coi là nhiều hồ sơ.</Caption>}
        </YStack>
      )}
    </YStack>
  )
}

function Row({
  v,
  first,
  draft,
  c,
  blocked,
  serverRefused,
  onChange,
}: {
  v: ExtractedValue
  first: boolean
  draft: AiReviewRowDraft
  c: AiReviewRowCheck
  blocked: boolean
  serverRefused: boolean
  onChange: (patch: Partial<AiReviewRowDraft>) => void
}) {
  const label = labLabel(v.key)
  const approveHint = !c.approvable
    ? 'Không đọc được số hoặc chỉ số ngoài danh mục: chỉ có thể hủy.'
    : blocked
      ? 'Danh tính chặn duyệt: chỉ có thể hủy.'
      : !c.canApprove
        ? 'Chọn đơn vị trên phiếu để duyệt.'
        : undefined
  return (
    <YStack
      role="listitem"
      aria-label={label}
      gap={8}
      paddingVertical={12}
      borderTopWidth={first ? 0 : 1}
      borderColor="$line"
      backgroundColor={serverRefused ? '$dangerSoft' : 'transparent'}
    >
      <XStack gap={8} alignItems="center" flexWrap="wrap">
        <Body strong minWidth={140}>
          {label}
        </Body>
        <Body>
          {v.value === null ? '—' : printed.format(v.value)}
          {v.text ? ` ${v.text}` : ''}
        </Body>
        <Caption>
          {v.unit ? `AI đọc đơn vị: ${v.unit}` : 'AI không đọc được đơn vị'}
          {v.ref ? ` · tham chiếu ${v.ref}` : ''}
        </Caption>
        {v.flag && <Pill tint="caution">{v.flag === 'high' ? 'Cao' : v.flag === 'low' ? 'Thấp' : 'Dương tính'}</Pill>}
        {c.lowConfidence && (
          <Pill tint="caution">{`Tin cậy ${Math.round(v.confidence * 100)}% — đối chiếu nguồn`}</Pill>
        )}
        {c.scoreInput && <Pill tint="caution">Đầu vào PELD/MELD — đối chiếu nguồn (chưa duyệt — chờ khoa)</Pill>}
        {draft.decision === 'approve' && <Pill tint="stable">Sẽ duyệt</Pill>}
        {draft.decision === 'reject' && <Pill tint="danger">Sẽ hủy</Pill>}
      </XStack>
      <Caption>
        {v.page !== null ? `Trang ${v.page + 1} · ` : ''}Nguồn: “{v.sourceText}”
      </Caption>
      <XStack columnGap={32} rowGap={8} flexWrap="wrap" alignItems="flex-start">
        {c.approvable && (
          <ChoiceRow
            label="Đơn vị trên phiếu"
            of={label}
            error={c.errors.unit}
            options={c.unitOptions.map((u) => ({ value: u, label: labUnitLabel(u) }))}
            value={draft.unit}
            onChange={(unit: LabUnit) => onChange({ unit, outOfRangeConfirmed: false })}
          />
        )}
        <ChoiceRow
          label="Quyết định"
          of={label}
          hint={approveHint}
          error={c.errors.decision}
          options={[
            { value: 'approve', label: 'Duyệt giá trị', disabled: !c.canApprove || blocked },
            { value: 'reject', label: 'Hủy giá trị' },
          ]}
          value={draft.decision}
          onChange={(decision) => onChange({ decision })}
        />
      </XStack>
      {c.preview && (
        <Body small aria-live="polite">
          Lưu thành: <Text fontWeight="600">{`${stored.format(c.preview.value)}${unitText(c.preview.unit)}`}</Text>
          {draft.unit !== c.preview.unit ? ` (quy đổi từ ${printed.format(v.value ?? 0)} ${draft.unit})` : ''}
        </Body>
      )}
      {c.dialysisAsked && (
        <ChoiceRow
          label="Lọc máu (nhóm MELD): ≥ 2 lần trong 7 ngày trước ngày lấy mẫu, hoặc CVVHD ≥ 24 giờ"
          error={c.errors.dialysis}
          options={[
            { value: 'yes', label: 'Có lọc máu' },
            { value: 'no', label: 'Không lọc máu' },
          ]}
          value={draft.dialysis === undefined ? undefined : draft.dialysis ? 'yes' : 'no'}
          onChange={(x) => onChange({ dialysis: x === 'yes' })}
        />
      )}
      {c.confirmAsked && (
        <YStack gap={4}>
          <Notice tone="caution" text="Giá trị nằm ngoài miền hợp lý. Đối chiếu lại phiếu gốc trước khi duyệt." />
          <Checkbox
            checked={draft.outOfRangeConfirmed}
            onChange={(outOfRangeConfirmed) => onChange({ outOfRangeConfirmed })}
            label={`Tôi đã đối chiếu phiếu gốc: ${label} đúng như in.`}
          />
          {c.errors.outOfRangeConfirmed && <Caption color="$danger">{c.errors.outOfRangeConfirmed}</Caption>}
        </YStack>
      )}
    </YStack>
  )
}
