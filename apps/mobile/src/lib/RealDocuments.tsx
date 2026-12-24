import {
  type DocKind,
  docKindSchema,
  type MedicalDocument,
  type MyRecords,
  type UploadMime,
} from '@liver-care/contracts'
import {
  caregiverDocumentActions,
  caregiverDocumentError,
  type DocumentTone,
  docKindLabel,
  documentStatus,
  documentsDenied,
  fmt,
  uploadFileProblem,
} from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  Chip,
  EmptyState,
  Notice,
  Pill,
  SectionHead,
  SkeletonList,
  Surface,
  type Tint,
  usePoll,
  useQuery,
} from '@liver-care/ui'
import * as WebBrowser from 'expo-web-browser'
import { useEffect, useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { ApiError } from './api/client'
import { documentViewUrl, patientDocuments, StorageUploadError, uploadDocument } from './api/documents'
import { myRecords } from './api/records'
import { dropPicked, pickUploadImage, pickUploadPdf, type UploadPick } from './pickPhotos'
import { PageViewer } from './ScanFlow'

/**
 * Record › Kết quả on the real API (M3.15; FR-401, FR-1101, FR-1103; HZ-61, HZ-62): the caregiver picks one of their
 * own records (`GET /v1/me/records`), sees the child's name and date of birth before every upload, uploads an image or
 * a PDF in three steps and follows the scan/AI state. GAP-28 bridge: the list below it is still the mock record.
 */
type LinkedRecord = MyRecords['data'][number]
type Failure = { status: number; code?: string }

const TINT: Record<DocumentTone, Tint> = { neutral: 'neutral', ok: 'stable', warn: 'caution', danger: 'danger' }
const POLL_MS = 3000
const failure = (e: unknown): Failure =>
  e instanceof ApiError || e instanceof StorageUploadError ? e : { status: 0, code: 'SERVICE_UNAVAILABLE' }
const caregiverNote: Partial<Record<MedicalDocument['scanStatus'], string>> = {
  infected: 'Tệp bị nhiễm virus và đã bị xóa, khoa không nhận được. Chụp hoặc tải lại bản khác.',
  failed: 'Chưa quét được virus. Khoa sẽ quét lại, bạn không cần làm gì.',
}

/** `pulled` counts the screen's pull-to-refresh gestures; each one re-reads the list without dropping a chosen file. */
export function RealDocuments({ pulled }: { pulled: number }) {
  const records = useQuery(() => myRecords(), [])
  useEffect(() => {
    if (pulled) records.refresh()
  }, [pulled, records.refresh])
  const [picked, setPicked] = useState<string>()
  const list = records.data?.data ?? []
  // One record needs no choice; with several the caregiver picks one explicitly (HZ-61).
  const record = list.length === 1 ? list[0] : list.find((r) => r.patientId === picked)

  return (
    <YStack gap={12}>
      <SectionHead title="Tài liệu trên hệ thống" />
      <Surface padding={16} gap={12}>
        <Caption>Danh sách bên dưới còn là dữ liệu mẫu. Tài liệu thật của hồ sơ bạn chọn hiện ở đây.</Caption>
        {records.error && !records.data ? (
          <Notice text="Không tải được danh sách hồ sơ. Thử lại." onRetry={records.reload} />
        ) : !records.data ? (
          <SkeletonList rows={2} label="Đang tải hồ sơ" />
        ) : !list.length ? (
          <Caption>Tài khoản chưa có hồ sơ nào đang liên kết.</Caption>
        ) : list.length > 1 ? (
          <XStack gap={8} flexWrap="wrap" role="radiogroup" aria-label="Chọn hồ sơ">
            {list.map((r) => (
              <Chip key={r.patientId} role="radio" selected={r === record} onPress={() => setPicked(r.patientId)}>
                {r.name}
              </Chip>
            ))}
          </XStack>
        ) : null}
        {record && <RecordDocuments key={record.patientId} record={record} pulled={pulled} />}
      </Surface>
    </YStack>
  )
}

function RecordDocuments({ record, pulled }: { record: LinkedRecord; pulled: number }) {
  const id = record.patientId
  const load = (kind?: 'polling') =>
    patientDocuments(id, kind).then(
      (r) => ({ docs: r.data }),
      (e: unknown) => ({ failed: failure(e) }),
    )
  // shortcut: first 50 documents only, newest first from the API; add paging when a record holds more.
  const q = useQuery(() => load(), [id])
  useEffect(() => {
    if (pulled) q.refresh()
  }, [pulled, q.refresh])
  const actions = caregiverDocumentActions(record)
  const [kind, setKind] = useState<DocKind>('xetNghiem')
  const [file, setFile] = useState<UploadPick>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [done, setDone] = useState<string>()
  const [image, setImage] = useState<{ uri: string; label: string }>()
  const docs = q.data && 'docs' in q.data ? q.data.docs : undefined
  const denied = q.data && 'failed' in q.data ? q.data.failed : undefined

  usePoll(() => load('polling').then(q.setData), POLL_MS, !!docs?.some((d) => documentStatus(d).busy))

  const pick = async (from: () => Promise<UploadPick | undefined>) => {
    setError(undefined)
    setDone(undefined)
    const f = await from().catch(() => undefined)
    if (!f) return
    const problem = uploadFileProblem(f)
    if (problem) {
      dropPicked(f.uri)
      return setError(problem)
    }
    setFile(f)
  }

  const dropFile = () => {
    if (file) dropPicked(file.uri)
    setFile(undefined)
  }

  const upload = async () => {
    if (!file?.size) return
    setBusy(true)
    setError(undefined)
    try {
      await uploadDocument(id, kind, { ...file, mime: file.mime as UploadMime, size: file.size })
      setDone(`Đã tải lên ${file.name} cho ${record.name}. Đang quét virus.`)
      dropFile()
    } catch (e) {
      setError(caregiverDocumentError(failure(e), 'upload'))
    } finally {
      setBusy(false)
      q.reload()
    }
  }

  const view = async (d: MedicalDocument) => {
    setError(undefined)
    try {
      const { url } = await documentViewUrl(d.id)
      // An image stays inside the app; a PDF needs the system viewer.
      if (d.mime === 'application/pdf') await WebBrowser.openBrowserAsync(url)
      else setImage({ uri: url, label: `${docKindLabel[d.kind]}, ${fmt.date(d.uploadedAt)}` })
    } catch (e) {
      const f = failure(e)
      setError(caregiverDocumentError(f, 'view'))
      if (f.status === 409) q.reload()
    }
  }

  return (
    <YStack gap={12}>
      {image && <PageViewer uri={image.uri} label={image.label} onClose={() => setImage(undefined)} />}
      {/* HZ-61: whose record this is stays in view above every upload action. */}
      <YStack
        gap={2}
        padding={12}
        borderRadius={12}
        backgroundColor="$brandSoft"
        aria-label={`Hồ sơ đang chọn: ${record.name}, sinh ngày ${fmt.date(record.dob)}`}
      >
        <Caption>Hồ sơ đang chọn</Caption>
        <Body strong>{record.name}</Body>
        <Caption>
          Sinh ngày {fmt.date(record.dob)} · Mã {record.code}
        </Caption>
      </YStack>

      {denied && documentsDenied(denied) ? null : actions.canUpload ? (
        file ? (
          <YStack gap={8} padding={12} borderRadius={12} borderWidth={1} borderColor="$line">
            <Body small>
              Tải <Body strong>{file.name}</Body> ({docKindLabel[kind]}) lên hồ sơ của {record.name}, sinh ngày{' '}
              {fmt.date(record.dob)}?
            </Body>
            <XStack gap={8}>
              <Btn size="sm" disabled={busy} onPress={upload}>
                {busy ? 'Đang tải lên…' : 'Tải lên'}
              </Btn>
              <Btn size="sm" tone="secondary" disabled={busy} onPress={dropFile}>
                Hủy
              </Btn>
            </XStack>
          </YStack>
        ) : (
          <YStack gap={8}>
            <Caption>Loại kết quả</Caption>
            <XStack gap={8} flexWrap="wrap" role="radiogroup" aria-label="Loại kết quả">
              {docKindSchema.options.map((k) => (
                <Chip key={k} role="radio" selected={k === kind} onPress={() => setKind(k)}>
                  {docKindLabel[k]}
                </Chip>
              ))}
            </XStack>
            <XStack gap={8} flexWrap="wrap">
              <Btn size="sm" onPress={() => pick(pickUploadImage)}>
                Chọn ảnh
              </Btn>
              <Btn size="sm" tone="secondary" onPress={() => pick(pickUploadPdf)}>
                Chọn tệp PDF
              </Btn>
            </XStack>
          </YStack>
        )
      ) : (
        <Notice tone="info" text={actions.note ?? ''} />
      )}

      {error && <Notice text={error} onClose={() => setError(undefined)} />}
      {done && <Notice tone="info" text={done} onClose={() => setDone(undefined)} />}

      {denied ? (
        documentsDenied(denied) ? (
          <Notice tone="caution" text={caregiverDocumentError(denied, 'read')} />
        ) : (
          <Notice text={caregiverDocumentError(denied, 'read')} onRetry={q.reload} />
        )
      ) : !docs ? (
        <SkeletonList rows={2} label="Đang tải tài liệu" />
      ) : !docs.length ? (
        <EmptyState title="Chưa có tài liệu" body="Tài liệu tải lên được quét virus trước khi xem được." />
      ) : (
        <YStack role="list" aria-label={`Tài liệu của ${record.name}`}>
          {docs.map((d, i) => {
            const s = documentStatus(d)
            const note = caregiverNote[d.scanStatus]
            return (
              <YStack
                key={d.id}
                role="listitem"
                gap={8}
                paddingVertical={12}
                borderTopWidth={i ? 1 : 0}
                borderColor="$line"
              >
                <XStack gap={8} alignItems="center" justifyContent="space-between">
                  <YStack flex={1} gap={2}>
                    <Body strong>{docKindLabel[d.kind]}</Body>
                    <Caption>
                      {fmt.date(d.uploadedAt)} {fmt.time(d.uploadedAt)} ·{' '}
                      {d.uploadedBy === 'staff' ? 'Khoa tải' : 'Gia đình tải'} ·{' '}
                      {d.mime === 'application/pdf' ? 'PDF' : 'Ảnh'}
                    </Caption>
                  </YStack>
                  {s.canView && (
                    <Btn size="sm" tone="secondary" onPress={() => view(d)} aria-label={`Xem ${docKindLabel[d.kind]}`}>
                      Xem
                    </Btn>
                  )}
                </XStack>
                <XStack>
                  <Pill tint={TINT[s.tone]}>{s.label}</Pill>
                </XStack>
                {note && <Caption color={d.scanStatus === 'infected' ? '$danger' : '$caution'}>{note}</Caption>}
                {s.manualEntry && <Caption color="$caution">Khoa sẽ nhập tay kết quả từ tệp gốc.</Caption>}
              </YStack>
            )
          })}
        </YStack>
      )}
    </YStack>
  )
}
