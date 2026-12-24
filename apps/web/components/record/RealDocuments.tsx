'use client'

import {
  type DocKind,
  type DocumentExtraction,
  docKindSchema,
  MAX_UPLOAD_BYTES,
  type MedicalDocument,
  type PatientSummary,
  uploadMimeSchema,
} from '@liver-care/contracts'
import {
  AUTO_READ_WAIT_MS,
  type DocumentTone,
  docKindLabel,
  documentStatus,
  type ExtractRefusal,
  extractRefusal,
  fmt,
  hasPerm,
  intakeRead,
  type LabKey,
  labMeta,
  qualityLabel,
} from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  EmptyState,
  FieldLabel,
  Notice,
  Pill,
  SectionHead,
  Segmented,
  SkeletonList,
  Surface,
  type Tint,
  useMe,
  usePoll,
  useQuery,
} from '@liver-care/ui'
import { FileUp } from 'lucide-react-native'
import { useEffect, useRef, useState } from 'react'
import { XStack, YStack } from 'tamagui'
import {
  documentExtraction,
  documentViewUrl,
  patientDocuments,
  requestExtraction,
  rescanDocument,
  StorageUploadError,
  uploadDocument,
} from '@/lib/client/documents'
import { BffError } from '@/lib/client/fetch'
import { apiPatients } from '@/lib/client/patients'
import { RealAiReview } from './RealAiReview'
import { MANUAL_ENTRY_ID, PatientLabResults, PendingLabResults } from './RealLabResults'
import { SelectField } from './SelectField'

/**
 * Results-tab documents on the real API (M3.12; FR-401, FR-1101, FR-1103; HZ-62): upload in three steps, scan and AI
 * state per document, view through a short presigned GET, rescan a failed scan. M3.12b (FR-402, FR-406, GAP-20): this
 * is the real intake — the sheet is read only by `POST /extract` and shown from `GET /extraction`; core `intakeRead`
 * maps states and refusals (503, 403 consent, 429) to the steps, and a stop leads to manual entry (M3.14).
 * M3.13: an `extracted` document opens the AI review (RealAiReview, core `aiReview`).
 * GAP-28 bridge: the record around it is still the mock patient, so the API record is picked explicitly (never guessed
 * from the mock one).
 */
const TINT: Record<DocumentTone, Tint> = { neutral: 'neutral', ok: 'stable', warn: 'caution', danger: 'danger' }
const MIMES: readonly string[] = uploadMimeSchema.options
const POLL_MS = 3000

const errorText = (e: unknown) => {
  if (e instanceof StorageUploadError)
    return 'Kho lưu trữ không nhận tệp (đường tải hết hạn hoặc tệp quá 20 MB). Thử lại.'
  if (!(e instanceof BffError)) return 'Không kết nối được máy chủ. Thử lại.'
  if (e.status === 503) return 'Dịch vụ tạm ngừng. Thử lại sau ít phút.'
  if (e.status === 403) return 'Bạn không có quyền với tài liệu của hồ sơ này.'
  if (e.code === 'DOCUMENT_NOT_CLEAN') return 'Tệp chưa quét virus xong hoặc không sạch, chưa xem được.'
  if (e.status === 409) return 'Trạng thái tài liệu vừa thay đổi. Danh sách đã được tải lại.'
  if (e.status === 404) return 'Không tìm thấy hồ sơ hoặc tài liệu.'
  if (e.details.includes('file:typeMismatch')) return 'Nội dung tệp không khớp loại tệp. Chỉ nhận JPG, PNG, WEBP, PDF.'
  if (e.status === 400) return 'Tệp không hợp lệ. Chỉ nhận JPG, PNG, WEBP, PDF, tối đa 20 MB.'
  return 'Có lỗi khi xử lý tài liệu. Thử lại.'
}

export function RealDocuments() {
  const me = useMe()
  const patients = useQuery(apiPatients, [])
  const [patientId, setPatientId] = useState<string>()
  // Bumped by a save or an approval, so the record's values and the team queue reload together (M3.14).
  const [tick, setTick] = useState(0)
  const bump = () => setTick((t) => t + 1)
  const patient = patients.data?.data.find((p) => p.id === patientId)

  return (
    <YStack gap={12}>
      <SectionHead title="Tài liệu trên hệ thống" />
      <Surface padding={16} gap={12}>
        <Caption>
          Hồ sơ trên màn này còn là dữ liệu mẫu. Chọn hồ sơ trên hệ thống để tải, xem tài liệu và nhập xét nghiệm thật.
        </Caption>
        {patients.error && !patients.data ? (
          <Notice text="Không tải được danh sách hồ sơ. Thử lại." onRetry={patients.reload} />
        ) : patients.loading && !patients.data ? (
          <SkeletonList rows={2} label="Đang tải hồ sơ" />
        ) : (
          <SelectField label="Hồ sơ trên hệ thống" placeholder="Chọn hồ sơ…" value={patientId} onChange={setPatientId}>
            {patients.data?.data.map((p) => (
              <option key={p.id} value={p.id}>{`${p.name} · ${p.code}`}</option>
            ))}
          </SelectField>
        )}
        {patient && <PatientDocuments key={patient.id} patient={patient} onChanged={bump} />}
        {patient && <PatientLabResults key={`labs-${patient.id}`} patient={patient} tick={tick} onChanged={bump} />}
      </Surface>
      {hasPerm(me, 'document:approve') && (
        <PendingLabResults patients={patients.data?.data ?? []} tick={tick} onChanged={bump} />
      )}
    </YStack>
  )
}

function PatientDocuments({ patient, onChanged }: { patient: PatientSummary; onChanged: () => void }) {
  const me = useMe()
  const patientId = patient.id
  // shortcut: first 50 documents only, newest first from the API; add paging when a record holds more.
  const docs = useQuery(() => patientDocuments(patientId), [patientId])
  const [kind, setKind] = useState<DocKind>('xetNghiem')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [done, setDone] = useState<string>()
  const input = useRef<HTMLInputElement>(null)
  const list = docs.data?.data ?? []
  const [refusals, setRefusals] = useState<Record<string, ExtractRefusal>>({})
  // Documents uploaded here → when they were first seen clean (null: not yet), to wait for the automatic read.
  const [watched, setWatched] = useState<Record<string, number | null>>({})
  const [now, setNow] = useState(Date.now)
  const reads = list.map((d) => intakeRead(d, refusals[d.id], now, watched[d.id] ?? undefined))

  usePoll(
    () => patientDocuments(patientId, 'polling').then(docs.setData),
    POLL_MS,
    reads.some((r) => r.poll),
  )
  useEffect(() => {
    const seen = list.filter((d) => watched[d.id] === null && d.scanStatus === 'clean')
    if (seen.length) setWatched((w) => ({ ...w, ...Object.fromEntries(seen.map((d) => [d.id, Date.now()])) }))
  }, [list, watched])
  // The clock behind the automatic-read wait and the 429 countdown.
  const ticking =
    Object.values(watched).some((t) => t !== null && now - t < AUTO_READ_WAIT_MS) ||
    Object.values(refusals).some((r) => r.kind === 'rateLimited' && r.retryAt > now)
  useEffect(() => {
    if (!ticking) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [ticking])

  const act = async (run: () => Promise<unknown>, ok?: string) => {
    setBusy(true)
    setError(undefined)
    setDone(undefined)
    try {
      await run()
      setDone(ok)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
      docs.reload()
    }
  }

  const upload = (file: File) => {
    setDone(undefined)
    if (!MIMES.includes(file.type)) return setError('Chỉ nhận JPG, PNG, WEBP, PDF.')
    if (file.size > MAX_UPLOAD_BYTES) return setError('Tệp quá 20 MB.')
    void act(async () => {
      const doc = await uploadDocument(patientId, kind, file)
      setWatched((w) => ({ ...w, [doc.id]: null }))
    }, `Đã tải lên ${file.name}. Đang quét virus, sau đó AI đọc nếu người bệnh đã đồng ý.`)
  }

  const read = async (d: MedicalDocument) => {
    setRefusals(({ [d.id]: _, ...rest }) => rest)
    try {
      await requestExtraction(d.id)
    } catch (e) {
      const r = e instanceof BffError ? extractRefusal(e, Date.now()) : ({ kind: 'error' } as const)
      if (r.kind !== 'stale') setRefusals((all) => ({ ...all, [d.id]: r }))
    } finally {
      setNow(Date.now())
      docs.reload()
    }
  }
  const toManualEntry = () => document.getElementById(MANUAL_ENTRY_ID)?.scrollIntoView({ block: 'start' })

  // The tab opens on the click (popup blockers); the short-lived URL arrives after.
  const view = async (d: MedicalDocument) => {
    const tab = window.open('', '_blank')
    setError(undefined)
    try {
      const { url } = await documentViewUrl(d.id)
      if (tab) {
        tab.opener = null
        tab.location.href = url
      } else window.location.assign(url)
    } catch (e) {
      tab?.close()
      setError(errorText(e))
      if (e instanceof BffError && e.status === 409) docs.reload()
    }
  }

  return (
    <YStack gap={12}>
      {hasPerm(me, 'document:upload') && (
        <XStack gap={12} flexWrap="wrap" alignItems="flex-end">
          <YStack gap={6} maxWidth="100%">
            <FieldLabel>Loại tài liệu</FieldLabel>
            <Segmented
              label="Loại tài liệu"
              options={docKindSchema.options.map((k) => ({ value: k, label: docKindLabel[k] }))}
              value={kind}
              onChange={setKind}
            />
          </YStack>
          <Btn size="sm" icon={FileUp} disabled={busy} onPress={() => input.current?.click()}>
            {busy ? 'Đang xử lý…' : 'Chọn tệp để tải lên'}
          </Btn>
          <input
            ref={input}
            type="file"
            accept={MIMES.join(',')}
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) upload(file)
            }}
          />
        </XStack>
      )}
      {error && <Notice text={error} onClose={() => setError(undefined)} />}
      {done && <Notice tone="info" text={done} onClose={() => setDone(undefined)} />}
      {docs.error && !docs.data ? (
        <Notice text="Không tải được danh sách tài liệu. Thử lại." onRetry={docs.reload} />
      ) : docs.loading && !docs.data ? (
        <SkeletonList rows={2} label="Đang tải tài liệu" />
      ) : list.length === 0 ? (
        <EmptyState title="Chưa có tài liệu" body="Tài liệu tải lên được quét virus trước khi xem được." />
      ) : (
        <YStack role="list" aria-label="Tài liệu của hồ sơ">
          {list.map((d, i) => {
            const r = reads[i]
            return (
              <YStack
                key={d.id}
                role="listitem"
                gap={8}
                paddingVertical={10}
                borderTopWidth={i ? 1 : 0}
                borderColor="$line"
              >
                <XStack gap={12} alignItems="center" flexWrap="wrap">
                  <YStack flex={1} minWidth={200} gap={2}>
                    <Body strong>{docKindLabel[d.kind]}</Body>
                    <Caption>
                      {fmt.date(d.uploadedAt)} {fmt.time(d.uploadedAt)} ·{' '}
                      {d.uploadedBy === 'staff' ? 'Nhân viên tải' : 'Gia đình tải'} ·{' '}
                      {d.mime === 'application/pdf' ? 'PDF' : 'Ảnh'}
                    </Caption>
                  </YStack>
                  <XStack gap={8} alignItems="center" flexWrap="wrap" flexShrink={1}>
                    <Pill tint={TINT[r.tone]}>{r.label}</Pill>
                    {documentStatus(d).canView && (
                      <Btn
                        size="sm"
                        tone="secondary"
                        onPress={() => view(d)}
                        aria-label={`Xem ${docKindLabel[d.kind]}`}
                      >
                        Xem
                      </Btn>
                    )}
                    {documentStatus(d).canRescan && hasPerm(me, 'document:approve') && (
                      <Btn
                        size="sm"
                        tone="secondary"
                        disabled={busy}
                        onPress={() => act(() => rescanDocument(d.id), 'Đã gửi quét lại.')}
                      >
                        Quét lại
                      </Btn>
                    )}
                    {r.canRead && hasPerm(me, 'document:approve') && (
                      <Btn size="sm" tone="secondary" onPress={() => read(d)}>
                        {d.ai === 'none' ? 'Đọc bằng AI' : 'Đọc lại'}
                      </Btn>
                    )}
                    {r.manualEntry && hasPerm(me, 'record:edit') && (
                      <Btn size="sm" tone="secondary" onPress={toManualEntry}>
                        Nhập tay
                      </Btn>
                    )}
                  </XStack>
                </XStack>
                {r.note ? (
                  <Caption color="$caution" role="status">
                    {r.note}
                  </Caption>
                ) : (
                  r.manualEntry && <Caption color="$caution">AI không đọc được: nhập tay kết quả từ tệp gốc.</Caption>
                )}
                {r.showValues &&
                  hasPerm(me, 'document:approve') &&
                  (d.ai === 'extracted' ? (
                    <RealAiReview
                      documentId={d.id}
                      version={d.version}
                      patient={patient}
                      onManualEntry={toManualEntry}
                      onDone={(message) => {
                        setDone(message)
                        docs.reload()
                        onChanged()
                      }}
                    />
                  ) : (
                    <ExtractionValues documentId={d.id} version={d.version} />
                  ))}
              </YStack>
            )
          })}
        </YStack>
      )}
    </YStack>
  )
}

// As printed, never rounded: the canonical digits of labMeta belong to the canonical unit, not the sheet's.
const printed = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 10 })
const valueText = (v: DocumentExtraction['values'][number]) =>
  [v.value === null ? null : printed.format(v.value), v.text, v.unit].filter(Boolean).join(' ')

/** What the AI read, as printed, after the review (FR-404); `extracted` documents show the review (M3.13). */
function ExtractionValues({ documentId, version }: { documentId: string; version: number }) {
  const q = useQuery(() => documentExtraction(documentId), [documentId, version])
  if (q.error && !q.data) return <Notice text="Không tải được kết quả AI đọc. Thử lại." onRetry={q.reload} />
  if (!q.data) return <SkeletonList rows={2} label="Đang tải kết quả AI đọc" />
  const x = q.data
  return (
    <YStack gap={6} borderWidth={1} borderColor="$line" borderRadius={12} padding={12}>
      <Caption>
        AI đã đọc{x.sheetDate ? ` · phiếu ngày ${x.sheetDate.split('-').reverse().join('/')}` : ''}
        {x.identity?.name ? ` · tên trên phiếu: ${x.identity.name}` : ''}
        {x.identity?.code ? ` · mã: ${x.identity.code}` : ''}
        {x.quality && x.quality !== 'ok' ? ` · ${qualityLabel[x.quality]}` : ''}.{' '}
        {x.ai === 'extracted'
          ? 'Chưa vào hồ sơ: chờ nhân viên duyệt.'
          : 'Giá trị đã duyệt nằm trong Kết quả đã duyệt; giá trị đã hủy không vào hồ sơ.'}
      </Caption>
      {x.values.length === 0 ? (
        <Caption>Không đọc được giá trị nào trên phiếu.</Caption>
      ) : (
        <YStack role="list" aria-label="Giá trị AI đọc" gap={4}>
          {x.values.map((v) => (
            <XStack key={v.id} role="listitem" gap={8} alignItems="center" flexWrap="wrap">
              <Body minWidth={140}>{v.key in labMeta ? labMeta[v.key as LabKey].label : v.key}</Body>
              <Body strong>{valueText(v)}</Body>
              {v.flag && (
                <Pill tint="caution">{v.flag === 'high' ? 'Cao' : v.flag === 'low' ? 'Thấp' : 'Dương tính'}</Pill>
              )}
              {v.flags.includes('lowConfidence') && <Pill tint="caution">Đối chiếu phiếu gốc</Pill>}
              {v.flags.includes('scoreInput') && <Caption>Dùng tính PELD/MELD</Caption>}
              {v.decision === 'approved' && <Caption>Đã duyệt</Caption>}
              {v.decision === 'rejected' && <Pill>Đã hủy</Pill>}
            </XStack>
          ))}
        </YStack>
      )}
      {x.findings && <Caption>Kết luận in trên phiếu: {x.findings}</Caption>}
    </YStack>
  )
}
