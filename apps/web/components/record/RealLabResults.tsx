'use client'

import type { LabResult, LabUnit, PatientSummary } from '@liver-care/contracts'
import {
  checkLabEntry,
  fmt,
  hasPerm,
  type LabEntryDraft,
  type LabEntryErrors,
  type LabKey,
  labApproveState,
  labEntryServerErrors,
  labGroupLabel,
  labGroupOrder,
  labKeys,
  labLabel,
  labMeta,
  labUnitLabel,
} from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  Checkbox,
  Chip,
  EmptyState,
  Notice,
  Pill,
  SectionHead,
  SkeletonList,
  Surface,
  TextField,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { ClipboardCheck } from 'lucide-react-native'
import { useId, useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { BffError } from '@/lib/client/fetch'
import { approveLabResult, createLabResult, patientLabResults, pendingLabResults } from '@/lib/client/labResults'
import { getMe } from '@/lib/client/me'

/**
 * FR-408 manual lab entry on the real API (M3.14; FR-409, D23; HZ-05, HZ-07, HZ-20, HZ-62): the form, the record's
 * approved and pending values, and the team's "Chờ duyệt" queue. Form rules live in core `labEntry.ts`.
 */
/** Anchor of the form: the intake's "Nhập tay" scrolls here (M3.12b). */
export const MANUAL_ENTRY_ID = 'nhap-tay'
const EMPTY: LabEntryDraft = { value: '', sampledAt: '', outOfRangeConfirmed: false }
const day = (iso: string) => iso.split('-').reverse().join('/')
const valueText = (r: Pick<LabResult, 'code' | 'value' | 'unit'>) => {
  const digits = r.code in labMeta ? labMeta[r.code as LabKey].digits : 2
  return `${fmt.num(r.value, digits)}${r.unit === 'none' ? '' : ` ${r.unit}`}`
}
const failText = (e: unknown) => {
  if (!(e instanceof BffError)) return 'Không kết nối được máy chủ. Thử lại.'
  if (e.status === 503) return 'Dịch vụ tạm ngừng. Thử lại sau ít phút.'
  if (e.status === 403) return 'Bạn không có quyền nhập xét nghiệm cho hồ sơ này.'
  return 'Có lỗi khi lưu. Thử lại.'
}
const approveFailText = (e: unknown) => {
  if (!(e instanceof BffError)) return 'Không kết nối được máy chủ. Thử lại.'
  if (e.status === 403)
    return 'Không duyệt được: người nhập không tự duyệt, hoặc hồ sơ ngoài phạm vi của bạn. Danh sách đã được tải lại.'
  if (e.status === 409) return 'Giá trị vừa được người khác duyệt hoặc đã thay đổi. Danh sách đã được tải lại.'
  return 'Có lỗi khi duyệt. Thử lại.'
}

/** Form + this record's values. `tick` changes when the team queue approved something. */
export function PatientLabResults({
  patient,
  tick,
  onChanged,
}: {
  patient: PatientSummary
  tick: number
  onChanged: () => void
}) {
  const me = useMe()
  const canEdit = hasPerm(me, 'record:edit')
  const approved = useQuery(() => patientLabResults(patient.id, 'approved'), [patient.id, tick])
  const pending = useQuery(
    () => (canEdit ? patientLabResults(patient.id, 'pending') : Promise.resolve(undefined)),
    [patient.id, tick, canEdit],
  )
  const changed = () => {
    approved.reload()
    pending.reload()
    onChanged()
  }

  return (
    <YStack gap={16}>
      {canEdit && <EntryForm patient={patient} onSaved={changed} />}
      {pending.data && pending.data.data.length > 0 && (
        <YStack gap={6}>
          <Body strong>Chưa duyệt</Body>
          <Caption>Chưa vào điểm PELD/MELD và biểu đồ cho tới khi người thứ hai duyệt.</Caption>
          <ResultRows rows={pending.data.data} label="Giá trị chưa duyệt của hồ sơ" />
        </YStack>
      )}
      <YStack gap={6}>
        <Body strong>Kết quả đã duyệt</Body>
        {approved.error && !approved.data ? (
          <Notice text="Không tải được kết quả xét nghiệm. Thử lại." onRetry={approved.reload} />
        ) : approved.loading && !approved.data ? (
          <SkeletonList rows={2} label="Đang tải kết quả" />
        ) : approved.data?.data.length ? (
          <ResultRows rows={approved.data.data} label="Kết quả đã duyệt của hồ sơ" />
        ) : (
          <EmptyState title="Chưa có kết quả đã duyệt" body="Giá trị nhập tay vào đây sau khi người thứ hai duyệt." />
        )}
      </YStack>
    </YStack>
  )
}

function ResultRows({ rows, label }: { rows: LabResult[]; label: string }) {
  return (
    <YStack role="list" aria-label={label}>
      {rows.map((r, i) => (
        <XStack
          key={r.id}
          role="listitem"
          gap={12}
          paddingVertical={8}
          alignItems="center"
          flexWrap="wrap"
          borderTopWidth={i ? 1 : 0}
          borderColor="$line"
        >
          <Body flex={1} minWidth={160}>
            {labLabel(r.code)}
          </Body>
          <Body strong>{valueText(r)}</Body>
          <Caption>
            Lấy mẫu {day(r.sampledAt)}
            {r.dialysis === null ? '' : r.dialysis ? ' · có lọc máu' : ' · không lọc máu'}
          </Caption>
          {r.status === 'pending' ? <Pill tint="caution">chưa duyệt</Pill> : <Pill tint="stable">Đã duyệt</Pill>}
        </XStack>
      ))}
    </YStack>
  )
}

function EntryForm({ patient, onSaved }: { patient: PatientSummary; onSaved: () => void }) {
  const [d, setD] = useState<LabEntryDraft>(EMPTY)
  const [tried, setTried] = useState(false)
  const [server, setServer] = useState<LabEntryErrors>({})
  const [serverAskedConfirm, setServerAskedConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [done, setDone] = useState<string>()
  const keyId = useId()
  const check = checkLabEntry(d, patient.dob, { serverAskedConfirm })
  const errors: LabEntryErrors = tried ? { ...check.errors, ...server } : server

  const set = (patch: Partial<LabEntryDraft>) => {
    setD((prev) => ({ ...prev, ...patch }))
    setServer({})
    setDone(undefined)
  }

  const submit = async () => {
    setTried(true)
    setError(undefined)
    setDone(undefined)
    if (!check.body) return
    setBusy(true)
    try {
      const saved = await createLabResult(patient.id, check.body)
      setD(EMPTY)
      setTried(false)
      setServerAskedConfirm(false)
      setDone(
        saved.status === 'pending'
          ? `Đã lưu ${labLabel(saved.code)} ${valueText(saved)}: chưa duyệt, chờ người thứ hai trong nhóm duyệt.`
          : `Đã lưu ${labLabel(saved.code)} ${valueText(saved)}.`,
      )
      onSaved()
    } catch (e) {
      if (e instanceof BffError && e.status === 400) {
        const m = labEntryServerErrors(e.details)
        setServer(m.errors)
        if (m.errors.outOfRangeConfirmed) setServerAskedConfirm(true)
        if (m.other) setError('Máy chủ không nhận dữ liệu này. Kiểm tra lại các ô rồi lưu lại.')
      } else setError(failText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <YStack id={MANUAL_ENTRY_ID} gap={12} borderWidth={1} borderColor="$line" borderRadius={14} padding={16}>
      <YStack gap={2}>
        <Body strong>Nhập xét nghiệm thủ công</Body>
        <Caption>
          Gõ đúng giá trị và đơn vị in trên phiếu. Ngày lấy mẫu lấy trên phiếu, không phải ngày nhập. Giá trị chờ người
          thứ hai duyệt.
        </Caption>
      </YStack>
      <XStack gap={16} flexWrap="wrap" alignItems="flex-start">
        <YStack gap={6} minWidth={240}>
          <Text
            render="label"
            htmlFor={keyId}
            fontFamily="$body"
            fontSize="$2"
            lineHeight="$2"
            fontWeight="500"
            color="$ink"
          >
            Chỉ số
          </Text>
          <select
            id={keyId}
            value={d.code ?? ''}
            aria-invalid={!!errors.code}
            // A new key drops the unit: it is picked again for this key, never carried over (HZ-05).
            onChange={(e) => set({ code: (e.target.value || undefined) as LabKey | undefined, unit: undefined })}
            style={{
              height: 44,
              borderRadius: 14,
              border: `1px solid ${errors.code ? '#C62828' : '#E3E8F0'}`,
              padding: '0 12px',
              fontFamily: 'inherit',
              fontSize: 15,
              background: '#fff',
            }}
          >
            <option value="">Chọn chỉ số…</option>
            {labGroupOrder.map((g) => (
              <optgroup key={g} label={labGroupLabel[g]}>
                {labKeys
                  .filter((k) => labMeta[k].group === g)
                  .map((k) => (
                    <option key={k} value={k}>
                      {labMeta[k].label}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          {errors.code && (
            <Caption color="$danger" role="alert">
              {errors.code}
            </Caption>
          )}
        </YStack>
        <TextField
          label="Giá trị"
          value={d.value}
          onChangeText={(value) => set({ value })}
          inputMode="decimal"
          placeholder="Ví dụ 1,2"
          width={160}
          error={errors.value}
        />
        <TextField
          label="Ngày lấy mẫu"
          value={d.sampledAt}
          onChangeText={(sampledAt) => set({ sampledAt })}
          placeholder="ngày/tháng/năm"
          hint="Theo phiếu, ví dụ 20/12/2026"
          width={200}
          error={errors.sampledAt}
        />
      </XStack>
      <ChoiceRow
        label="Đơn vị trên phiếu"
        hint={d.code ? undefined : 'Chọn chỉ số trước.'}
        error={errors.unit}
        options={check.unitOptions.map((u) => ({ value: u, label: labUnitLabel(u) }))}
        value={d.unit}
        onChange={(unit: LabUnit) => set({ unit })}
      />
      {check.dialysisAsked && (
        <ChoiceRow
          label="Lọc máu (nhóm MELD): ≥ 2 lần trong 7 ngày trước ngày lấy mẫu, hoặc CVVHD ≥ 24 giờ"
          error={errors.dialysis}
          options={[
            { value: 'yes', label: 'Có lọc máu' },
            { value: 'no', label: 'Không lọc máu' },
          ]}
          value={d.dialysis === undefined ? undefined : d.dialysis ? 'yes' : 'no'}
          onChange={(v) => set({ dialysis: v === 'yes' })}
        />
      )}
      {check.preview && (
        <Body small aria-live="polite">
          Lưu thành:{' '}
          <Text fontWeight="600">{`${fmt.num(check.preview.value, 2)}${check.preview.unit === 'none' ? '' : ` ${check.preview.unit}`}`}</Text>
          {d.unit !== check.preview.unit ? ` (quy đổi từ ${d.value.trim()} ${d.unit})` : ''}
        </Body>
      )}
      {check.confirmAsked && (
        <YStack gap={4}>
          <Notice tone="caution" text="Giá trị nằm ngoài miền hợp lý. Đối chiếu lại phiếu gốc trước khi lưu." />
          <Checkbox
            checked={d.outOfRangeConfirmed}
            onChange={(outOfRangeConfirmed) => set({ outOfRangeConfirmed })}
            label="Tôi đã đối chiếu phiếu gốc: giá trị và đơn vị đúng như in."
          />
          {errors.outOfRangeConfirmed && (
            <Caption color="$danger" role="alert">
              {errors.outOfRangeConfirmed}
            </Caption>
          )}
        </YStack>
      )}
      {error && <Notice text={error} onClose={() => setError(undefined)} />}
      {done && <Notice tone="info" text={done} onClose={() => setDone(undefined)} />}
      <XStack>
        <Btn size="sm" icon={ClipboardCheck} disabled={busy} onPress={submit}>
          {busy ? 'Đang lưu…' : 'Lưu giá trị'}
        </Btn>
      </XStack>
    </YStack>
  )
}

/** One choice out of a few, as radio chips; shared with the AI review (M3.13). */
export function ChoiceRow<T extends string>({
  label,
  hint,
  error,
  options,
  value,
  onChange,
}: {
  label: string
  hint?: string
  error?: string
  options: { value: T; label: string; disabled?: boolean }[]
  value?: T
  onChange: (v: T) => void
}) {
  return (
    <YStack gap={6}>
      <Caption color="$ink">{label}</Caption>
      <XStack gap={8} flexWrap="wrap" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <Chip
            key={o.value}
            role="radio"
            selected={o.value === value}
            disabled={o.disabled}
            onPress={() => onChange(o.value)}
          >
            {o.label}
          </Chip>
        ))}
      </XStack>
      {error ? (
        <Caption color="$danger" role="alert">
          {error}
        </Caption>
      ) : hint ? (
        <Caption>{hint}</Caption>
      ) : null}
    </YStack>
  )
}

/** D23, HZ-62: pending manual entries across the caller's teams; never approvable by the person who typed them. */
export function PendingLabResults({
  patients,
  tick,
  onChanged,
}: {
  patients: readonly PatientSummary[]
  tick: number
  onChanged: () => void
}) {
  const who = useQuery(() => getMe(), [])
  const queue = useQuery(pendingLabResults, [tick])
  const [busyId, setBusyId] = useState<string>()
  const [error, setError] = useState<string>()
  const [done, setDone] = useState<string>()
  const rows = queue.data?.data ?? []
  const name = (id: string) => {
    const p = patients.find((x) => x.id === id)
    return p ? `${p.name} · ${p.code}` : 'Hồ sơ trong nhóm'
  }

  const approve = async (r: LabResult) => {
    setBusyId(r.id)
    setError(undefined)
    setDone(undefined)
    try {
      await approveLabResult(r.id, r.version)
      setDone(`Đã duyệt ${labLabel(r.code)} ${valueText(r)}.`)
    } catch (e) {
      setError(approveFailText(e))
    } finally {
      setBusyId(undefined)
      onChanged()
    }
  }

  return (
    <YStack gap={12}>
      <SectionHead title="Chờ duyệt" icon={ClipboardCheck} tint="caution" count={rows.length || undefined} />
      <Surface padding={16} gap={12}>
        <Caption>Giá trị nhập tay của các hồ sơ trong nhóm, chờ người thứ hai (không phải người nhập) duyệt.</Caption>
        {error && <Notice text={error} onClose={() => setError(undefined)} />}
        {done && <Notice tone="info" text={done} onClose={() => setDone(undefined)} />}
        {queue.error && !queue.data ? (
          <Notice text="Không tải được danh sách chờ duyệt. Thử lại." onRetry={queue.reload} />
        ) : queue.loading && !queue.data ? (
          <SkeletonList rows={2} label="Đang tải danh sách chờ duyệt" />
        ) : rows.length === 0 ? (
          <EmptyState title="Không có giá trị chờ duyệt" body="Giá trị nhập tay mới sẽ hiện ở đây cho cả nhóm." />
        ) : (
          <YStack role="list" aria-label="Giá trị nhập tay chờ duyệt">
            {rows.map((r, i) => {
              const s = labApproveState(r, who.data?.id)
              return (
                <XStack
                  key={r.id}
                  role="listitem"
                  gap={12}
                  paddingVertical={10}
                  alignItems="center"
                  flexWrap="wrap"
                  borderTopWidth={i ? 1 : 0}
                  borderColor="$line"
                >
                  <YStack flex={1} minWidth={220} gap={2}>
                    <Body strong>
                      {labLabel(r.code)}: {valueText(r)}
                    </Body>
                    <Caption>
                      {name(r.patientId)} · lấy mẫu {day(r.sampledAt)}
                      {r.dialysis === null ? '' : r.dialysis ? ' · có lọc máu' : ' · không lọc máu'}
                    </Caption>
                  </YStack>
                  <Pill tint="caution">chưa duyệt</Pill>
                  <YStack alignItems="flex-end" gap={2}>
                    <Btn
                      size="sm"
                      disabled={!s.canApprove || busyId !== undefined}
                      onPress={() => approve(r)}
                      aria-label={`Duyệt ${labLabel(r.code)} ${valueText(r)}`}
                    >
                      {busyId === r.id ? 'Đang duyệt…' : 'Duyệt'}
                    </Btn>
                    {s.reason && <Caption>{s.reason}</Caption>}
                  </YStack>
                </XStack>
              )
            })}
          </YStack>
        )}
      </Surface>
    </YStack>
  )
}
