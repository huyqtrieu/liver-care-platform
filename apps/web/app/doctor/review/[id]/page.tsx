'use client'

import {
  api,
  can,
  fmt,
  type IdentityCheck,
  isDuplicate,
  type LabKey,
  type MedicalDocument,
  type Patient,
  qualityLabel,
  scoreKind,
  uploaderText,
} from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  Checkbox,
  EmptyState,
  Heading,
  Notice,
  Pill,
  parseDecimal,
  Segmented,
  Skeleton,
  Surface,
  TextField,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { RotateCw } from 'lucide-react-native'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useMemo, useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { IdentityCard } from '@/components/intake/IdentityCard'
import { AiReview, DEFAULT_REJECT, initDraft, savedLabs } from '@/components/record/AiReview'
import { PageHead, refreshCounts, Shell } from '@/components/Shell'

type Doc = MedicalDocument & { patient: Patient; check: IdentityCheck }

const WRONG_PERSON = 'Phiếu không đúng tên người bệnh, xin gửi lại đúng phiếu.'
const OLD_DAYS = 180
// What the last approval saved, for the notice on the next document. Client navigation keeps this
// module, so the name never goes into the URL (PHI in history and logs).
let lastSaved: string | undefined

export default function Page() {
  // useSearchParams needs a Suspense boundary in the app router.
  return (
    <Suspense>
      <ReviewPage />
    </Suspense>
  )
}

function ReviewPage() {
  const { id } = useParams<{ id: string }>()
  const saved = useSearchParams().get('da-luu')
  const router = useRouter()
  const q = useQuery(() => api.document(id), [id])
  const d = q.data
  const [savedOpen, setSavedOpen] = useState(true)

  // Poll while the AI is still reading this one.
  useEffect(() => {
    if (d?.ai !== 'reading') return
    const t = setTimeout(q.reload, 1500)
    return () => clearTimeout(t)
  }, [d]) // eslint-disable-line react-hooks/exhaustive-deps

  const back = { href: '/doctor/review', label: 'Tài liệu chờ duyệt' }
  return (
    <Shell>
      <PageHead
        back={back}
        title={d?.title ?? 'Tài liệu'}
        description={
          d
            ? `${d.patient.name} · ${fmt.age(d.patient.dob)} · ${d.patient.code} · ${uploaderText(d)} ${fmt.ago(d.uploadedAt)}`
            : undefined
        }
      />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={32} gap={12} maxWidth={1440}>
        {saved !== null && savedOpen && (
          <Notice
            tone="info"
            text={lastSaved ?? (Number(saved) ? `Đã lưu ${saved} chỉ số vào hồ sơ` : 'Đã lưu vào hồ sơ')}
            onClose={() => setSavedOpen(false)}
          />
        )}
        {q.error ? (
          <Notice text={q.error} onRetry={q.reload} />
        ) : !d && q.loading ? (
          <XStack flexDirection={{ default: 'column', md: 'row' }} gap={16} aria-busy>
            <YStack flexGrow={{ default: 0, md: 55 }} flexBasis={{ default: 'auto', md: 0 }}>
              <Skeleton height={undefined} aspectRatio={4 / 3} borderRadius={16} />
            </YStack>
            <YStack flexGrow={{ default: 0, md: 45 }} flexBasis={{ default: 'auto', md: 0 }} gap={12}>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} height={32} />
              ))}
            </YStack>
          </XStack>
        ) : !d ? (
          <Surface>
            <EmptyState
              title="Tài liệu đã được xử lý hoặc không còn"
              body="Mở danh sách để xem các tài liệu còn chờ duyệt."
              action={{ label: 'Về tài liệu chờ duyệt', onPress: () => router.push(back.href) }}
            />
          </Surface>
        ) : (
          // Remount when the AI finishes, so the draft starts from what was read.
          <Review key={`${d.id}:${d.ai}`} doc={d} />
        )}
      </YStack>
    </Shell>
  )
}

function Review({ doc }: { doc: Doc }) {
  const router = useRouter()
  const me = useMe()
  const p = doc.patient
  const allowed = can(me, 'document:approve', p)
  const open = doc.ai === 'extracted'
  const canAct = allowed && open
  const blocked = open && doc.check.blocked
  const adult = fmt.isAdult(p.dob)
  const [draft, setDraft] = useState(() => initDraft(doc))
  const [dateText, setDateText] = useState(() => (doc.sheetDate ? fmt.date(doc.sheetDate) : ''))
  const [verified, setVerified] = useState(false)
  const [busy, setBusy] = useState<'save' | 'reject'>()
  const [error, setError] = useState<string>()
  const [page, setPage] = useState(0)
  const [focused, setFocused] = useState<LabKey>()

  const at = fmt.parseDay(dateText)
  // Same day and value already in the record (re-upload, second photo): unticked by default.
  const dups = useMemo(
    () =>
      new Set(
        at
          ? draft.rows.filter((r) => isDuplicate(p.labs[r.key], at, parseDecimal(r.input) ?? r.value)).map((r) => r.key)
          : [],
      ),
    [at, draft.rows, p.labs],
  )
  const { labs, invalid } = savedLabs(draft, dups)
  const ready = !!at && !invalid && (!doc.check.needsTick || verified)

  async function approve() {
    setBusy('save')
    setError(undefined)
    try {
      await api.approveDocument(doc.id, labs, draft.conclusion.trim(), {
        at,
        verified,
        findings: draft.findings.trim() || undefined,
      })
      lastSaved = `Đã lưu ${labs.length ? `${labs.length} chỉ số của ` : ''}${doc.title} vào hồ sơ ${p.name}`
      refreshCounts()
      // Skip wrong-person sheets: landing on one under "Đã lưu…" reads as if it was the one saved.
      const next = (await api.reviewQueue()).find((x) => x.ai === 'extracted' && x.id !== doc.id && !x.check.blocked)
      router.push(next ? `/doctor/review/${next.id}?da-luu=${labs.length}` : `/doctor/review?da-luu=${labs.length}`)
    } catch (e) {
      // Edits stay on screen; nothing was written.
      setError((e as Error).message)
      setBusy(undefined)
    }
  }

  async function reject() {
    setBusy('reject')
    setError(undefined)
    try {
      // A wrong-person sheet is purged: its pages and values never stay in this record.
      await api.rejectDocument(doc.id, blocked ? WRONG_PERSON : draft.conclusion.trim() || DEFAULT_REJECT, {
        purge: blocked,
      })
      router.push(`/doctor/review?da-xu-ly=${doc.id}`)
    } catch (e) {
      setError((e as Error).message)
      setBusy(undefined)
    }
  }

  const old = at && Date.now() - new Date(at).getTime() > OLD_DAYS * 86400_000
  const differs = at && new Date(doc.at).toDateString() !== new Date(at).toDateString()

  return (
    <XStack
      flexDirection={{ default: 'column', md: 'row' }}
      gap={16}
      alignItems={{ default: 'stretch', md: 'flex-start' }}
    >
      <YStack
        flexGrow={{ default: 0, md: 55 }}
        flexBasis={{ default: 'auto', md: 0 }}
        minWidth={0}
        position={{ default: 'relative', md: 'sticky' } as never}
        top={{ default: 0, md: 16 }}
      >
        <Viewer doc={doc} page={page} setPage={setPage} />
      </YStack>

      <YStack flexGrow={{ default: 0, md: 45 }} flexBasis={{ default: 'auto', md: 0 }} minWidth={0} gap={12}>
        <IdentityCard patient={p} identity={doc.identity} check={doc.check} />

        {blocked ? (
          <Surface backgroundColor="$dangerSoft" padding={14} gap={8}>
            <Heading color="$danger">Phiếu không đúng người bệnh này</Heading>
            <Body small>
              Họ tên hoặc ngày sinh trên phiếu khác hồ sơ. Chỉ số không hiển thị và không lưu được. Yêu cầu gửi lại sẽ
              xóa ảnh và số liệu đã đọc.
            </Body>
            {error && <Notice text={error} onClose={() => setError(undefined)} />}
            {canAct && (
              <XStack>
                <Btn size="sm" onPress={reject} disabled={!!busy}>
                  {busy ? 'Đang gửi…' : 'Yêu cầu gửi lại'}
                </Btn>
              </XStack>
            )}
          </Surface>
        ) : (
          <Surface padding={14} gap={12}>
            {canAct && doc.check.needsTick && (
              <Checkbox
                checked={verified}
                onChange={setVerified}
                label="Tôi đã đối chiếu họ tên, ngày sinh trên bản gốc"
              />
            )}

            <XStack gap={8} alignItems="center" flexWrap="wrap">
              {doc.ai === 'reading' && <Pill tint="brand">AI đang đọc</Pill>}
              {doc.ai === 'approved' && <Pill tint="stable">Đã lưu</Pill>}
              {doc.ai === 'rejected' && <Pill>Đã yêu cầu gửi lại</Pill>}
              {doc.reader === 'demo' && <Pill tint="caution">Số liệu mẫu</Pill>}
              {doc.reader === 'manual' && <Pill>Nhập tay</Pill>}
              {doc.reviewedBy && !open && <Caption>Duyệt bởi {doc.reviewedBy}</Caption>}
            </XStack>
            {doc.reader === 'demo' && <Caption>Không đọc từ tệp. Đối chiếu bản gốc hoặc nhập tay.</Caption>}
            {doc.reader === 'manual' && canAct && (
              <Caption>Người bệnh chưa đồng ý cho AI đọc. Nhập chỉ số từ bản gốc.</Caption>
            )}

            {canAct ? (
              <YStack gap={4}>
                <TextField
                  label="Ngày trên phiếu"
                  placeholder="dd/mm/yyyy"
                  inputMode="numeric"
                  value={dateText}
                  onChangeText={setDateText}
                  width={200}
                  error={dateText && !at ? 'Nhập ngày dạng dd/mm/yyyy, không sau hôm nay.' : undefined}
                />
                {differs && <Caption>Người gửi ghi {fmt.date(doc.at).slice(0, 5)}</Caption>}
                {old && <Caption color="$caution">Kết quả cũ, vẫn lưu theo ngày trên phiếu</Caption>}
              </YStack>
            ) : (
              <Caption>Ngày trên phiếu: {doc.sheetDate ? fmt.date(doc.sheetDate) : '—'}</Caption>
            )}

            {doc.ai === 'reading' ? (
              <Caption aria-live="polite">AI đang đọc tài liệu này. Trang tự cập nhật khi xong.</Caption>
            ) : (
              <AiReview
                doc={doc}
                patient={p}
                draft={draft}
                onChange={setDraft}
                focused={focused}
                onFocusRow={(k, pg) => {
                  setFocused(k)
                  if (pg !== undefined) setPage(pg)
                }}
                dups={dups}
                readOnly={!canAct}
                allowAdd
                adult={adult}
              />
            )}
          </Surface>
        )}

        {canAct && !blocked && (
          // In the flow, not sticky: a sticky footer covered the last rows and the conclusion field.
          <Surface padding={14} gap={10}>
            {error && <Notice text={error} onClose={() => setError(undefined)} />}
            <Caption>
              {labs.length
                ? `Sẽ lưu ${labs.length} chỉ số vào Xét nghiệm, ngày ${at ? fmt.date(at) : '—'}`
                : `Sẽ lưu tài liệu vào hồ sơ, ngày ${at ? fmt.date(at) : '—'}`}
            </Caption>
            <XStack gap={8} flexWrap="wrap">
              {/* Clinical write: pessimistic, the button waits for the save. */}
              <Btn onPress={approve} disabled={!ready || !!busy}>
                {busy === 'save' ? 'Đang lưu…' : 'Duyệt và lưu'}
              </Btn>
              <Btn tone="secondary" onPress={reject} disabled={!!busy}>
                {busy === 'reject' ? 'Đang gửi…' : 'Yêu cầu gửi lại'}
              </Btn>
            </XStack>
          </Surface>
        )}
      </YStack>
    </XStack>
  )
}

function Viewer({ doc, page, setPage }: { doc: Doc; page: number; setPage: (n: number) => void }) {
  const [rot, setRot] = useState(0)
  const [zoom, setZoom] = useState(1)
  const pages = doc.pageList ?? []
  const pg = pages[Math.min(page, pages.length - 1)]
  if (!pg)
    return (
      <Surface padding={16}>
        <Caption>Không có ảnh bản gốc lưu kèm tài liệu này.</Caption>
      </Surface>
    )
  const n = Math.min(page, pages.length - 1)
  const alt = `Trang ${n + 1} của ${doc.title}`
  return (
    <Surface padding={12} gap={10}>
      <XStack gap={8} alignItems="center" flexWrap="wrap">
        {pages.length > 1 && (
          <Segmented
            label="Trang"
            options={pages.map((_, i) => ({ value: String(i), label: `Trang ${i + 1}` }))}
            value={String(n)}
            onChange={(v) => setPage(Number(v))}
          />
        )}
        {pg.quality && pg.quality !== 'ok' && <Pill tint="caution">{qualityLabel[pg.quality]}</Pill>}
        <XStack flex={1} />
        <Btn tone="quiet" size="sm" icon={RotateCw} onPress={() => setRot((rot + 90) % 360)}>
          Xoay
        </Btn>
        <Btn
          tone="quiet"
          size="sm"
          aria-label="Thu nhỏ"
          onPress={() => setZoom(Math.max(1, zoom - 0.25))}
          disabled={zoom <= 1}
        >
          −
        </Btn>
        <Btn
          tone="quiet"
          size="sm"
          aria-label="Phóng to"
          onPress={() => setZoom(Math.min(3, zoom + 0.25))}
          disabled={zoom >= 3}
        >
          +
        </Btn>
      </XStack>
      <YStack
        maxHeight={{ default: '50vh', md: 'calc(100vh - 200px)' } as never}
        overflow="scroll"
        borderRadius={10}
        backgroundColor="$surfaceMuted"
      >
        {pg.mime === 'application/pdf' ? (
          <object data={pg.uri} type="application/pdf" aria-label={alt} style={{ width: '100%', height: '70vh' }} />
        ) : (
          <img
            src={pg.uri}
            alt={alt}
            style={{ width: `${zoom * 100}%`, maxWidth: 'none', display: 'block', transform: `rotate(${rot}deg)` }}
          />
        )}
      </YStack>
    </Surface>
  )
}
