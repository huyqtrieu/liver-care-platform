'use client'

import {
  type DocKind,
  docKindSchema,
  MAX_UPLOAD_BYTES,
  type MedicalDocument,
  uploadMimeSchema,
} from '@liver-care/contracts'
import { type DocumentTone, docKindLabel, documentStatus, fmt, hasPerm } from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  Chip,
  EmptyState,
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
import { useRef, useState } from 'react'
import { XStack, YStack } from 'tamagui'
import {
  documentViewUrl,
  patientDocuments,
  rescanDocument,
  StorageUploadError,
  uploadDocument,
} from '@/lib/client/documents'
import { BffError } from '@/lib/client/fetch'
import { apiPatients } from '@/lib/client/patients'
import { PatientLabResults, PendingLabResults } from './RealLabResults'

/**
 * Results-tab documents on the real API (M3.12; FR-401, FR-1101, FR-1103; HZ-62): upload in three steps, scan and AI
 * state per document, view through a short presigned GET, rescan a failed scan. GAP-28 bridge: the record around it
 * is still the mock patient, so the API record is picked explicitly (never guessed from the mock one).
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
      <SectionHead title="Tài liệu trên hệ thống" icon={FileUp} tint="neutral" />
      <Surface padding={16} gap={12}>
        <Caption>
          Hồ sơ trên màn này còn là dữ liệu mẫu. Chọn hồ sơ trên hệ thống để tải, xem tài liệu và nhập xét nghiệm thật.
        </Caption>
        {patients.error && !patients.data ? (
          <Notice text="Không tải được danh sách hồ sơ. Thử lại." onRetry={patients.reload} />
        ) : patients.loading && !patients.data ? (
          <SkeletonList rows={2} label="Đang tải hồ sơ" />
        ) : (
          <XStack gap={8} flexWrap="wrap" role="radiogroup" aria-label="Hồ sơ trên hệ thống">
            {patients.data?.data.map((p) => (
              <Chip key={p.id} role="radio" selected={p.id === patientId} onPress={() => setPatientId(p.id)}>
                {`${p.name} · ${p.code}`}
              </Chip>
            ))}
          </XStack>
        )}
        {patientId && <PatientDocuments key={patientId} patientId={patientId} />}
        {patient && <PatientLabResults key={`labs-${patient.id}`} patient={patient} tick={tick} onChanged={bump} />}
      </Surface>
      {hasPerm(me, 'document:approve') && (
        <PendingLabResults patients={patients.data?.data ?? []} tick={tick} onChanged={bump} />
      )}
    </YStack>
  )
}

function PatientDocuments({ patientId }: { patientId: string }) {
  const me = useMe()
  // shortcut: first 50 documents only, newest first from the API; add paging when a record holds more.
  const docs = useQuery(() => patientDocuments(patientId), [patientId])
  const [kind, setKind] = useState<DocKind>('xetNghiem')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [done, setDone] = useState<string>()
  const input = useRef<HTMLInputElement>(null)
  const list = docs.data?.data ?? []

  usePoll(
    () => patientDocuments(patientId, 'polling').then(docs.setData),
    POLL_MS,
    list.some((d) => documentStatus(d).busy),
  )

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
    void act(() => uploadDocument(patientId, kind, file), `Đã tải lên ${file.name}. Đang quét virus.`)
  }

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
          <YStack gap={6}>
            <Caption>Loại tài liệu</Caption>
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
            const s = documentStatus(d)
            return (
              <XStack
                key={d.id}
                role="listitem"
                gap={12}
                paddingVertical={10}
                alignItems="center"
                flexWrap="wrap"
                borderTopWidth={i ? 1 : 0}
                borderColor="$line"
              >
                <YStack flex={1} minWidth={200} gap={2}>
                  <Body strong>{docKindLabel[d.kind]}</Body>
                  <Caption>
                    {fmt.date(d.uploadedAt)} {fmt.time(d.uploadedAt)} ·{' '}
                    {d.uploadedBy === 'staff' ? 'Nhân viên tải' : 'Gia đình tải'} ·{' '}
                    {d.mime === 'application/pdf' ? 'PDF' : 'Ảnh'}
                  </Caption>
                  {s.manualEntry && <Caption color="$caution">AI không đọc được: nhập tay kết quả từ tệp gốc.</Caption>}
                </YStack>
                <Pill tint={TINT[s.tone]}>{s.label}</Pill>
                {s.canView && (
                  <Btn size="sm" tone="secondary" onPress={() => view(d)} aria-label={`Xem ${docKindLabel[d.kind]}`}>
                    Xem
                  </Btn>
                )}
                {s.canRescan && hasPerm(me, 'document:approve') && (
                  <Btn
                    size="sm"
                    tone="secondary"
                    disabled={busy}
                    onPress={() => act(() => rescanDocument(d.id), 'Đã gửi quét lại.')}
                  >
                    Quét lại
                  </Btn>
                )}
              </XStack>
            )
          })}
        </YStack>
      )}
    </YStack>
  )
}
