import {
  api,
  type ClinicalNote,
  can,
  type Donor,
  docKindLabel,
  type ExtractedLab,
  ForbiddenError,
  fmt,
  type IdMatch,
  identityCheck,
  isDuplicate,
  type LabKey,
  labMeta,
  type MedicalDocument,
  type NoteKind,
  noteKindLabel,
  type Patient,
  qualityLabel,
  score,
  scoreKind,
  scoreSeries,
  symptomLabel,
  type TriageItem,
  uploaderText,
  urgencyLabel,
} from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  Checkbox,
  Disclosure,
  EmptyState,
  Heading,
  IconButton,
  LabTrend,
  Notice,
  Num,
  Pill,
  parseDecimal,
  ScoreValue,
  Segmented,
  SeverityTag,
  Skeleton,
  StepList,
  StoolStrip,
  Surface,
  TabBar,
  TextField,
  TrendChart,
  useMe,
  useOptimistic,
  usePoll,
  useQuery,
} from '@liver-care/ui'
import { router, useLocalSearchParams } from 'expo-router'
import { MessageCircle, Phone, ScanLine, ShieldAlert } from 'lucide-react-native'
import { useState } from 'react'
import { Linking } from 'react-native'
import { Input, ScrollView, Text, XStack, YStack } from 'tamagui'
import { ListRow } from '@/lib/ListRow'
import { Page } from '@/lib/Page'
import { PageThumb, PageViewer, viewable } from '@/lib/ScanFlow'
import { ScoreChip } from '@/lib/ScoreChip'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { useOnReturn } from '@/lib/useOnReturn'
import { isChild } from '@/lib/who'

const moreLabs: LabKey[] = ['creatinine', 'sodium', 'ggt', 'ast', 'alt', 'plt', 'hb']
const donorStatus = { dangDanhGia: 'Đang đánh giá', phuHop: 'Phù hợp để hiến', khongPhuHop: 'Không phù hợp' } as const
const noteKinds = (Object.keys(noteKindLabel) as NoteKind[]).map((value) => ({ value, label: noteKindLabel[value] }))
type Tab = 'tongQuan' | 'ketQua' | 'ghepGan' | 'ghiChep'

/* ---------- AI extraction review ---------- */

const matchText: Record<IdMatch, { text: string; color: string }> = {
  match: { text: 'Khớp', color: '$stable' },
  unsure: { text: 'Chưa rõ', color: '$inkMuted' },
  mismatch: { text: 'Không khớp', color: '$danger' },
}
const WRONG_PERSON = 'Phiếu không đúng tên người bệnh, xin gửi lại đúng phiếu.'

/** One identity line: what the sheet says, then whether it matches the record. */
function IdLine({ label, value, m, note }: { label: string; value?: string; m: IdMatch; note?: string }) {
  return (
    <XStack gap={8} alignItems="baseline">
      <Caption width={72}>{label}</Caption>
      <Body small flex={1} numberOfLines={1}>
        {value ?? 'Không ghi'}
      </Body>
      <Caption color={matchText[m].color} fontWeight={m === 'match' ? '400' : '600'}>
        {note ?? matchText[m].text}
      </Caption>
    </XStack>
  )
}

/**
 * Pessimistic review (clinical write): the button says "Đang lưu…", errors keep every edit.
 * approveDocument re-checks identity, tick and date: that is the trust boundary, this is guidance.
 */
function ReviewCard({
  doc,
  patient,
  canApprove,
  onApprove,
  onReject,
}: {
  doc: MedicalDocument
  patient: Patient
  canApprove: boolean
  onApprove: (
    labs: ExtractedLab[],
    conclusion: string,
    opts: { at: string; verified: boolean; findings?: string },
  ) => Promise<void>
  onReject: (reason: string, purge?: boolean) => void
}) {
  const check = identityCheck(patient, doc.identity)
  const id = doc.identity
  const history = patient.labs
  // Low-confidence reads first: those are the ones to check against the original.
  const labs = [...(doc.extracted?.labs ?? [])].sort((a, b) => Number(b.confidence < 0.8) - Number(a.confidence < 0.8))
  const [values, setValues] = useState(() => labs.map((l) => String(l.value).replace('.', ',')))
  const [date, setDate] = useState(doc.sheetDate ? fmt.date(doc.sheetDate) : '')
  // Values already in the record for that day start unticked, so a re-sent sheet does not double up.
  // Low-confidence reads and demo values also start unticked: the reviewer ticks them after comparing.
  const [keep, setKeep] = useState(() =>
    labs.map(
      (l) =>
        doc.reader !== 'demo' &&
        l.confidence >= 0.8 &&
        (!doc.sheetDate || !isDuplicate(history[l.key], doc.sheetDate, l.value)),
    ),
  )
  const [ticked, setTicked] = useState(false)
  const [conclusion, setConclusion] = useState('')
  const [findings, setFindings] = useState(doc.extracted?.findings ?? '')
  const [open, setOpen] = useState<number>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const parsed = values.map(parseDecimal)
  const at = fmt.parseDay(date)
  const dateError = date.trim() && !at ? 'Nhập đủ ngày, tháng, năm (ví dụ 05/12/2026), không sau hôm nay.' : undefined
  const invalid = labs.some((_, i) => keep[i] && parsed[i] === undefined)
  const lowCount = labs.filter((l) => l.confidence < 0.8).length
  const kept = labs.flatMap((l, i) => (keep[i] ? [{ ...l, value: parsed[i]! }] : []))
  const pages = doc.pageList ?? []
  // The reviewer must be able to see the original here; otherwise approval happens on the web.
  const sourceOk = pages.length > 0 && pages.every((pg) => viewable(pg.uri))
  const ready = sourceOk && !!at && !invalid && (!check.needsTick || ticked) && !busy

  const approve = async () => {
    if (!at) return
    setBusy(true)
    setError(undefined)
    try {
      await onApprove(kept, conclusion.trim(), { at, verified: ticked, findings: findings.trim() || undefined })
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <Surface padding={16} gap={12} borderColor={check.blocked ? '$danger' : '$caution'}>
      <YStack gap={2}>
        <Body strong>{doc.title}</Body>
        <Caption>
          {docKindLabel[doc.kind]}, gửi ngày {fmt.date(doc.at)},{' '}
          <Num scale="small" fontSize="$1" color="$inkMuted">
            {doc.pages}
          </Num>{' '}
          trang, {uploaderText(doc)}
        </Caption>
      </YStack>

      {pages.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
          {pages.map((pg, i) => (
            <PageThumb
              key={i}
              uri={pg.uri}
              n={i + 1}
              note={pg.quality && pg.quality !== 'ok' ? qualityLabel[pg.quality] : undefined}
              onPress={() => setOpen(i)}
            />
          ))}
        </ScrollView>
      )}
      {open !== undefined && pages[open] && (
        <PageViewer
          uri={pages[open].uri}
          label={`Trang ${open + 1}/${pages.length}`}
          onClose={() => setOpen(undefined)}
        />
      )}

      <YStack gap={2}>
        <IdLine label="Họ tên" value={id?.name} m={check.name} />
        <IdLine label="Ngày sinh" value={id?.dob ? fmt.date(id.dob) : id?.birthYear?.toString()} m={check.dob} />
        <IdLine label="Mã" value={id?.code} m={check.code} note={check.codeOutside ? 'Mã nơi khác' : undefined} />
      </YStack>

      {check.blocked ? (
        // No override: a sheet filed to the wrong patient is worse than no sheet. Values stay hidden.
        <YStack gap={12}>
          <Body strong color="$danger" role="alert">
            Phiếu không đúng người bệnh này
          </Body>
          {canApprove && (
            <Btn tone="secondary" alignSelf="flex-start" onPress={() => onReject(WRONG_PERSON, true)}>
              Yêu cầu gửi lại
            </Btn>
          )}
        </YStack>
      ) : (
        <>
          {check.needsTick && (
            <Checkbox checked={ticked} onChange={setTicked} label="Tôi đã đối chiếu họ tên, ngày sinh trên bản gốc" />
          )}
          <TextField
            label="Ngày trên phiếu"
            value={date}
            onChangeText={(v) => setDate(fmt.typeDay(v))}
            inputMode="numeric"
            placeholder="ngày/tháng/năm"
            error={dateError}
            hint={!date ? 'Bắt buộc. Ngày lấy mẫu in trên phiếu.' : undefined}
            width={220}
          />
          {doc.reader === 'demo' && (
            <YStack gap={4}>
              <Pill tint="caution">Số liệu mẫu</Pill>
              <Caption>Không đọc từ tệp. Đối chiếu bản gốc hoặc nhập tay.</Caption>
            </YStack>
          )}
          {doc.reader === 'manual' && (
            <Caption>Người bệnh chưa đồng ý cho AI đọc. Đối chiếu bản gốc trên web để nhập chỉ số.</Caption>
          )}

          {labs.length > 0 && (
            <YStack gap={12}>
              {lowCount > 0 ? (
                <Caption color="$caution" fontWeight="600">
                  {`${lowCount} chỉ số cần đối chiếu bản gốc`}
                </Caption>
              ) : (
                <Caption>AI đọc được, sửa nếu sai, bỏ chọn chỉ số không lưu</Caption>
              )}
              {labs.map((l, i) => {
                const meta = labMeta[l.key]
                const pts = history[l.key]
                // Same rule as web AiReview: the last value before the sheet date, not from this sheet.
                const prev = pts?.filter((x) => at && x.at < at && x.docId !== doc.id).at(-1)
                const bad = keep[i] && parsed[i] === undefined
                const dup = !!at && parsed[i] !== undefined && isDuplicate(pts, at, parsed[i]!)
                // One row per lab: keep toggle with the label, the previous value to compare with, then the AI value to correct.
                return (
                  <YStack key={l.key} gap={4}>
                    <XStack alignItems="center" gap={12}>
                      <YStack flex={1} flexBasis={0} minWidth={0}>
                        <Checkbox
                          checked={keep[i]}
                          onChange={(v) => setKeep(keep.map((x, k) => (k === i ? v : x)))}
                          label={
                            <>
                              {meta.label}
                              {meta.unit ? <Text color="$inkSubtle"> {meta.unit}</Text> : null}
                            </>
                          }
                        />
                      </YStack>
                      {prev && (
                        <Caption fontVariant={['tabular-nums']}>{`trước ${fmt.num(prev.value, meta.digits)}`}</Caption>
                      )}
                      <Input
                        width={96}
                        height={48}
                        textAlign="right"
                        inputMode="decimal"
                        keyboardType="decimal-pad"
                        aria-label={`${meta.label}${meta.unit ? ` (${meta.unit})` : ''}`}
                        aria-invalid={bad}
                        value={values[i]}
                        onChangeText={(v) => setValues(values.map((x, k) => (k === i ? v : x)))}
                        fontFamily="$body"
                        fontSize="$3"
                        color={keep[i] ? '$ink' : '$inkSubtle'}
                        backgroundColor="$surface"
                        borderWidth={1}
                        borderColor={bad ? '$danger' : { default: '$control', hover: '$inkMuted', focus: '$brand' }}
                        placeholderTextColor="$inkSubtle"
                        borderRadius={12}
                        paddingHorizontal={12}
                      />
                    </XStack>
                    {dup && (
                      <XStack>
                        <Pill>Đã có trong hồ sơ</Pill>
                      </XStack>
                    )}
                    {bad ? (
                      <Caption color="$danger" role="alert">
                        Nhập một số, ví dụ 1,62.
                      </Caption>
                    ) : l.confidence < 0.8 ? (
                      <Caption color="$caution" fontWeight="600">
                        {`Độ tin cậy ${Math.round(l.confidence * 100)}%. Bản gốc: “${l.sourceText}”`}
                      </Caption>
                    ) : null}
                  </YStack>
                )
              })}
            </YStack>
          )}
          {/* For imaging, endoscopy and prescriptions this is the only extracted content, so it stays open. */}
          {doc.extracted?.findings !== undefined && (
            <TextField
              label={doc.reader === 'ai' ? 'Mô tả AI đọc được, sửa nếu sai' : 'Mô tả trên phiếu'}
              value={findings}
              onChangeText={setFindings}
              multiline
            />
          )}

          <TextField
            label="Kết luận, hướng điều trị tiếp (người bệnh sẽ thấy)"
            value={conclusion}
            onChangeText={setConclusion}
            multiline
          />
          {error && <Notice text={`${error} Các chỉnh sửa vẫn còn.`} onClose={() => setError(undefined)} />}
          {canApprove ? (
            <YStack gap={8}>
              <XStack gap={8} flexWrap="wrap">
                <Btn disabled={!ready} onPress={approve}>
                  {busy ? 'Đang lưu…' : kept.length ? `Lưu ${kept.length} chỉ số vào hồ sơ` : 'Duyệt và lưu vào hồ sơ'}
                </Btn>
                <Btn
                  tone="quiet"
                  disabled={busy}
                  onPress={() => onReject(conclusion.trim() || 'Ảnh chưa rõ, xin chụp lại trang này.')}
                >
                  Yêu cầu gửi lại
                </Btn>
              </XStack>
              {!sourceOk ? (
                <Caption>Mở bản gốc trên máy tính để duyệt.</Caption>
              ) : check.needsTick && !ticked ? (
                <Caption>Tích ô đối chiếu để duyệt.</Caption>
              ) : !at ? (
                <Caption>Nhập ngày trên phiếu để duyệt.</Caption>
              ) : null}
            </YStack>
          ) : (
            <Caption>Bạn chưa được phân quyền duyệt tài liệu của người bệnh này.</Caption>
          )}
        </>
      )}
    </Surface>
  )
}

/* ---------- Overview pieces ---------- */

/** One symptom report: verdict and time, then what was reported, then the family's own words. */
function ReportLines({ item }: { item: TriageItem }) {
  const { report, severity, reasons } = item
  return (
    <YStack gap={8}>
      <XStack gap={8} alignItems="center" flexWrap="wrap">
        <SeverityTag severity={severity} />
        <Caption>
          {fmt.date(report.at)} {fmt.time(report.at)}
        </Caption>
      </XStack>
      <Body small>
        {report.noSymptoms
          ? 'Hôm nay không có dấu hiệu bất thường'
          : reasons.length
            ? reasons.join('. ')
            : report.symptoms.map((k) => symptomLabel[k]).join(', ') || 'Không ghi nhận triệu chứng'}
      </Body>
      {report.note ? (
        <Body small muted>
          “{report.note}”
        </Body>
      ) : null}
    </YStack>
  )
}

/** Donor summary in the transplant flow, same layout as the family's transplant screen. */
function DonorCard({ donor }: { donor: Donor }) {
  return (
    <Surface padding={16} gap={8} marginVertical={8}>
      <XStack justifyContent="space-between" alignItems="flex-start" gap={12}>
        <YStack flex={1} gap={2}>
          <Body small strong>
            {donor.name} ({donor.relation.toLowerCase()})
          </Body>
          <Caption>
            Nhóm máu {donor.bloodGroup},{' '}
            <Num scale="small" fontSize="$1" color="$inkMuted">
              {donor.age}
            </Num>{' '}
            tuổi
          </Caption>
        </YStack>
        <Pill tint={donor.status === 'phuHop' ? 'stable' : donor.status === 'khongPhuHop' ? 'danger' : 'neutral'}>
          {donorStatus[donor.status]}
        </Pill>
      </XStack>
      <Disclosure
        label={`Bilan người hiến (${donor.stepsDone.length}/${donor.stepsDone.length + donor.stepsLeft.length})`}
      >
        <YStack gap={4}>
          {donor.stepsDone.map((x) => (
            <Body key={x} small>
              Đã xong: {x}
            </Body>
          ))}
          {donor.stepsLeft.map((x) => (
            <Body key={x} small muted>
              Chưa làm: {x}
            </Body>
          ))}
        </YStack>
      </Disclosure>
    </Surface>
  )
}

/* ---------- Screen ---------- */

export default function PatientDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const me = useMe()
  const [forbidden, setForbidden] = useState(false)
  const q = useQuery(
    () =>
      api.patient(id).catch((e) => {
        setForbidden(e instanceof ForbiddenError)
        throw e
      }),
    [id],
  )
  const docs = useQuery(() => api.documents(id), [id])
  const notes = useQuery(() => api.notes(id), [id])
  const reports = useQuery(() => api.reportsFor(id), [id])
  const opt = useOptimistic(q.data, q.setData as (p: Patient) => void)
  const docOpt = useOptimistic(docs.data, docs.setData as (d: MedicalDocument[]) => void)
  const noteOpt = useOptimistic(notes.data, notes.setData as (n: NonNullable<typeof notes.data>) => void)
  const [tab, setTab] = useState<Tab>('tongQuan')
  // Back from the scan screen: show the new upload; poll while the reader is still working.
  useOnReturn(docs.reload)
  const reading = docs.data?.some((d) => d.ai === 'reading')
  usePoll(docs.refresh, 2000, !!reading)
  const [noteKind, setNoteKind] = useState<NoteKind>('khamLamSang')
  const [noteText, setNoteText] = useState('')
  const [compKind, setCompKind] = useState('')
  const [compNote, setCompNote] = useState('')
  const p = q.data
  const error = opt.error ?? docOpt.error ?? noteOpt.error
  const clearError = () => (opt.clearError(), docOpt.clearError(), noteOpt.clearError())
  const loadError = q.error ?? docs.error ?? notes.error ?? reports.error
  const refreshAll = () => Promise.all([q.refresh(), docs.refresh(), notes.refresh(), reports.refresh()])

  if (q.loading && !p) {
    return (
      <Page>
        <XStack gap={12} alignItems="center">
          <Skeleton width={40} height={40} borderRadius={9999} />
          <YStack flex={1} gap={8}>
            <Skeleton width="65%" height={22} />
            <Skeleton width="45%" height={14} />
          </YStack>
          <Skeleton width={58} height={54} borderRadius={16} />
        </XStack>
        <Skeleton width="80%" height={14} />
        <Skeleton height={180} borderRadius={16} />
      </Page>
    )
  }

  // A failed refresh keeps the record and any half-checked result on screen; losing access closes it.
  if (q.error && (forbidden || !p)) {
    return (
      <Page>
        {forbidden ? (
          <EmptyState
            icon={ShieldAlert}
            title="Người bệnh không thuộc nhóm của bạn"
            body="Cần xem gấp? Dùng Truy cập khẩn cấp trên bản web; mọi lần mở đều được ghi nhật ký."
            action={{ label: 'Về danh sách', onPress: () => router.back() }}
          />
        ) : (
          <Notice text={q.error} onRetry={q.reload} />
        )}
      </Page>
    )
  }

  if (!p) {
    return (
      <Page>
        <EmptyState
          title="Không tìm thấy hồ sơ"
          body="Hồ sơ này có thể đã được chuyển khoa. Quay lại danh sách để chọn bệnh nhân khác."
          action={{ label: 'Về danh sách', onPress: () => router.back() }}
        />
      </Page>
    )
  }

  const s = score(p)
  const adult = scoreKind(p) === 'MELD'
  // MELD inputs lead for adults, PELD inputs for children.
  const primary: LabKey[] = adult
    ? ['bilirubin', 'inr', 'creatinine', 'sodium', 'albumin']
    : ['bilirubin', 'albumin', 'inr']
  const more = moreLabs.filter((k) => !primary.includes(k))
  const canApprove = can(me, 'document:approve', p)
  const canUpload = can(me, 'document:upload', p)
  // Post-operative day: the day of surgery is day 0.
  const postOpDay = p.transplantedAt
    ? Math.max(0, Math.floor((Date.now() - new Date(p.transplantedAt).getTime()) / 86400_000))
    : undefined
  const pending = docs.data?.filter((d) => d.ai === 'extracted') ?? []
  const reviewed = docs.data?.filter((d) => d.ai !== 'extracted') ?? []
  const latestAssessment = p.assessments[p.assessments.length - 1]
  const openComplications = p.complications.filter((c) => !c.resolved)
  const resolved = p.complications.filter((c) => c.resolved)
  const self = p.caregiver.relation === 'Bản thân'
  const ser = scoreSeries(p)
  // Change comes from the series only: score() uses today's age, the series each lab date's.
  const delta = ser.length > 1 ? ser[ser.length - 1].value - ser[ser.length - 2].value : undefined
  const recentStool = p.stoolHistory.slice(-3)
  const pale = recentStool.filter((x) => x.color <= 3).length
  const labsAsOf = primary.reduce<string | undefined>((m, k) => {
    const pts = p.labs[k]
    const at = pts?.[pts.length - 1]?.at
    return at && (!m || at > m) ? at : m
  }, undefined)
  const stepsDone = p.transplant.filter((x) => x.status === 'done').length
  // Same visit (author and day) reads as one card; Map keeps the newest-first order of first appearance.
  const noteGroups = [
    ...(notes.data ?? [])
      .reduce((m, n) => {
        const key = `${n.author}|${fmt.date(n.at)}`
        m.set(key, [...(m.get(key) ?? []), n])
        return m
      }, new Map<string, ClinicalNote[]>())
      .values(),
  ]
  const scoreChip = s ? <ScoreChip score={s} /> : undefined
  const donorCard = p.donor ? <DonorCard donor={p.donor} /> : null

  // Pessimistic: a clinical write is only shown as saved once the API accepted it.
  const approve = async (
    doc: MedicalDocument,
    labs: ExtractedLab[],
    conclusion: string,
    opts: { at: string; verified: boolean },
  ) => {
    await api.approveDocument(doc.id, labs, conclusion, opts)
    docs.reload()
    q.reload()
  }
  const reject = (doc: MedicalDocument, reason: string, purge?: boolean) =>
    docs.data &&
    docOpt.run(
      docs.data.map((d) => (d.id === doc.id ? { ...d, ai: 'rejected' as const, conclusion: reason } : d)),
      () => api.rejectDocument(doc.id, reason, { purge }),
    )

  const markStepDone = (key: string) => {
    const steps = p.transplant.map((x) =>
      x.key === key ? { ...x, status: 'done' as const, date: new Date().toISOString() } : x,
    )
    const next = steps.find((x) => x.status === 'todo')
    opt.run({ ...p, transplant: steps.map((x) => (x === next ? { ...x, status: 'active' as const } : x)) }, () =>
      api.updateStep(p.id, key, { status: 'done' }),
    )
  }

  const addNote = () => {
    const text = noteText.trim()
    if (!text || !notes.data) return
    setNoteText('')
    const local = {
      id: `local-${Date.now()}`,
      patientId: p.id,
      at: new Date().toISOString(),
      author: me?.name ?? '',
      kind: noteKind,
      text,
    }
    noteOpt.run([local, ...notes.data], () => api.addNote({ patientId: p.id, kind: noteKind, text }))
  }

  const addComplication = () => {
    const kind = compKind.trim()
    if (!kind) return
    const c = { kind, note: compNote.trim() }
    setCompKind('')
    setCompNote('')
    opt.run(
      {
        ...p,
        complications: [
          ...p.complications,
          { ...c, id: `local-${Date.now()}`, at: new Date().toISOString(), resolved: false },
        ],
      },
      () => api.addComplication(p.id, c),
    )
  }

  return (
    <Page onRefresh={refreshAll}>
      {/* Score chip on every tab except Tổng quan, whose trend card leads with the score. */}
      <ScreenHeader
        back="danh sách bệnh nhân"
        title={p.name}
        description={
          <>
            {p.code}, {fmt.age(p.dob)}, {p.sex === 'nam' ? 'nam' : 'nữ'}, nhóm máu {p.bloodGroup}
            {p.nextVisit ? (
              <>
                , tái khám{' '}
                <Num scale="small" fontSize="$1" color="$inkMuted">
                  {fmt.date(p.nextVisit)}
                </Num>
              </>
            ) : null}
          </>
        }
        action={
          canUpload || tab !== 'tongQuan' ? (
            <XStack gap={8} alignItems="center">
              {canUpload && (
                <IconButton
                  icon={ScanLine}
                  label="Chụp tài liệu"
                  onPress={() => router.push(`/staff/patients/scan?patientId=${p.id}`)}
                />
              )}
              {tab !== 'tongQuan' && scoreChip}
            </XStack>
          ) : undefined
        }
      />
      <Body small>{p.diagnosis}</Body>

      {error && <Notice text={`${error} Thay đổi vừa rồi đã được hoàn lại.`} onClose={clearError} />}
      {loadError && <Notice text={loadError} onRetry={refreshAll} />}

      {p.consultRequest?.status === 'moi' && (
        <Surface padding={16} gap={8} borderColor="$brand" backgroundColor="$brandSoft">
          <Body strong>{self ? 'Người bệnh' : 'Gia đình'} đăng ký nghe tư vấn ghép gan</Body>
          {p.consultRequest.note ? <Body small>“{p.consultRequest.note}”</Body> : null}
          <Caption>{fmt.ago(p.consultRequest.at)}</Caption>
          <Btn
            size="sm"
            alignSelf="flex-start"
            onPress={() =>
              opt.run({ ...p, consultRequest: { ...p.consultRequest!, status: 'daLienHe' } }, () =>
                api.markConsultContacted(p.id),
              )
            }
          >
            Đánh dấu đã liên hệ
          </Btn>
        </Surface>
      )}

      <TabBar<Tab>
        value={tab}
        onChange={setTab}
        fill
        tabs={[
          { value: 'tongQuan', label: 'Tổng quan' },
          { value: 'ketQua', label: 'Kết quả', count: pending.length },
          {
            value: 'ghepGan',
            label: 'Ghép gan',
            count: openComplications.length,
            tone: openComplications.length ? 'danger' : 'neutral',
          },
          { value: 'ghiChep', label: 'Ghi chép' },
        ]}
      />

      {tab === 'tongQuan' && (
        <YStack gap={20}>
          {/* The latest report is usually why the doctor opened this record. */}
          <Surface padding={16} gap={8}>
            <Heading>{self ? 'Báo cáo của người bệnh' : 'Báo cáo của gia đình'}</Heading>
            {reports.loading && !reports.data ? (
              <Skeleton height={60} />
            ) : !reports.data?.length ? (
              <Caption>Chưa có báo cáo triệu chứng</Caption>
            ) : (
              <>
                <ReportLines item={reports.data[0]} />
                {reports.data.length > 1 && (
                  <Disclosure label={`Xem báo cáo trước (${Math.min(reports.data.length - 1, 4)})`}>
                    <YStack>
                      {reports.data.slice(1, 5).map((r) => (
                        <YStack key={r.report.id} paddingVertical={12} borderTopWidth={1} borderTopColor="$line">
                          <ReportLines item={r} />
                        </YStack>
                      ))}
                    </YStack>
                  </Disclosure>
                )}
              </>
            )}
          </Surface>

          {isChild(p) && p.stoolHistory.length > 0 && (
            <Surface padding={16} gap={12}>
              <XStack justifyContent="space-between" alignItems="center" gap={8}>
                <Heading>Màu phân 7 ngày</Heading>
                {pale > 0 ? (
                  <Caption color="$danger">{`${pale}/${recentStool.length} ngày gần nhất bạc màu`}</Caption>
                ) : (
                  <Caption>Có màu</Caption>
                )}
              </XStack>
              <StoolStrip size="card" history={p.stoolHistory.slice(-7)} />
            </Surface>
          )}

          {s && (
            <Surface padding={16} gap={8}>
              <Heading>Diễn tiến {s.kind}</Heading>
              <ScoreValue size="large" kind={s.kind} value={s.value} delta={delta} />
              <Caption>
                {s.kind === 'PELD' ? `PELD cổ điển${p.growthZ < -2 ? ', có chậm tăng trưởng' : ''}` : 'MELD 3.0'}
                {ser.length ? `, ngày ${fmt.date(ser[ser.length - 1].at)}` : ''}
              </Caption>
              <TrendChart label={s.kind} points={ser} high={20} height={110} />
            </Surface>
          )}

          <Surface padding={16} gap={16}>
            <XStack justifyContent="space-between" alignItems="center">
              <Heading>Xét nghiệm chính</Heading>
              {labsAsOf ? <Caption>{fmt.date(labsAsOf)}</Caption> : null}
            </XStack>
            {primary.map((k) => p.labs[k] && <LabTrend key={k} lab={k} points={p.labs[k]!} adult={adult} />)}
            <Disclosure label="Xem thêm xét nghiệm">
              <YStack gap={16}>
                {more.map(
                  (k) => p.labs[k] && <LabTrend key={k} lab={k} points={p.labs[k]!} height={32} adult={adult} />,
                )}
              </YStack>
            </Disclosure>
          </Surface>

          <Surface padding={0}>
            <ListRow
              first
              title={p.caregiver.name}
              sub={
                <Caption>
                  {self ? 'Người bệnh tự liên hệ' : p.caregiver.relation},{' '}
                  <Num scale="small" fontSize="$1" color="$inkMuted">
                    {p.caregiver.phone}
                  </Num>
                </Caption>
              }
              trailing={
                <XStack gap={8}>
                  <IconButton
                    icon={MessageCircle}
                    label={`Nhắn ${self ? 'người bệnh' : 'gia đình'}`}
                    onPress={() => router.push(`/staff/messages/${p.id}`, { withAnchor: true })}
                  />
                  <IconButton
                    icon={Phone}
                    label={`Gọi ${p.caregiver.phone}`}
                    onPress={() => Linking.openURL(`tel:${p.caregiver.phone.replace(/\s/g, '')}`)}
                  />
                </XStack>
              }
            />
            {/* Self-managing adults: the relative to call when the patient cannot answer. */}
            {p.emergencyContact && (
              <ListRow
                title={p.emergencyContact.name}
                sub={
                  <Caption>
                    Liên hệ khẩn cấp, {p.emergencyContact.relation.toLowerCase()},{' '}
                    <Num scale="small" fontSize="$1" color="$inkMuted">
                      {p.emergencyContact.phone}
                    </Num>
                  </Caption>
                }
                trailing={
                  <IconButton
                    icon={Phone}
                    label={`Gọi ${p.emergencyContact.phone}`}
                    onPress={() => Linking.openURL(`tel:${p.emergencyContact!.phone.replace(/\s/g, '')}`)}
                  />
                }
              />
            )}
          </Surface>
        </YStack>
      )}

      {tab === 'ketQua' && (
        <YStack gap={16}>
          {!docs.data ? (
            <Skeleton height={200} borderRadius={16} />
          ) : (
            <>
              {pending.length > 0 ? (
                <YStack gap={12}>
                  <Heading>Chờ duyệt</Heading>
                  {pending.map((d) => (
                    <ReviewCard
                      key={d.id}
                      doc={d}
                      patient={p}
                      canApprove={canApprove}
                      onApprove={(labs, c, o) => approve(d, labs, c, o)}
                      onReject={(r, purge) => reject(d, r, purge)}
                    />
                  ))}
                </YStack>
              ) : (
                <EmptyState
                  title="Không có kết quả chờ duyệt"
                  body="Khi người bệnh, gia đình hoặc khoa gửi kết quả, kết quả chờ ở đây để duyệt trước khi vào hồ sơ."
                />
              )}
              {reviewed.length > 0 && (
                <Disclosure label={`Xem kết quả đã xử lý (${reviewed.length})`}>
                  <YStack gap={12}>
                    {reviewed.map((d) => (
                      <YStack key={d.id} gap={2}>
                        <Body small strong>
                          {d.title}, {fmt.date(d.at)}
                        </Body>
                        <Caption>
                          {d.ai === 'reading'
                            ? 'AI đang đọc'
                            : d.ai === 'rejected'
                              ? `Không dùng: ${d.conclusion}`
                              : (d.conclusion ?? 'Đã duyệt')}
                        </Caption>
                      </YStack>
                    ))}
                  </YStack>
                </Disclosure>
              )}
            </>
          )}
        </YStack>
      )}

      {tab === 'ghepGan' && (
        <YStack gap={20}>
          {latestAssessment && (
            <Surface padding={16} gap={8}>
              <Caption>
                Nhận định gần nhất, {latestAssessment.author}, {fmt.date(latestAssessment.at)}
              </Caption>
              <Body strong color={latestAssessment.urgency === 'khan' ? '$danger' : '$ink'}>
                {urgencyLabel[latestAssessment.urgency]} ({latestAssessment.kind}{' '}
                <Num fontWeight="600">{latestAssessment.score}</Num>)
              </Body>
              <Body small>{latestAssessment.opinion}</Body>
            </Surface>
          )}

          {p.transplant.length ? (
            <YStack gap={4}>
              <XStack justifyContent="space-between" alignItems="center">
                <Heading>Quy trình ghép</Heading>
                {postOpDay !== undefined ? (
                  <Caption>
                    Sau ghép · ngày thứ <Num scale="small">{postOpDay}</Num>
                  </Caption>
                ) : (
                  <Num scale="small">{`${stepsDone}/${p.transplant.length}`}</Num>
                )}
              </XStack>
              <StepList steps={p.transplant} />
              {donorCard}
              {(() => {
                const active = p.transplant.find((x) => x.status === 'active')
                return active ? (
                  <Btn tone="secondary" size="sm" alignSelf="flex-start" onPress={() => markStepDone(active.key)}>
                    {`Xong bước: ${active.title}`}
                  </Btn>
                ) : null
              })()}
            </YStack>
          ) : (
            <>
              <EmptyState
                title="Chưa bắt đầu quy trình ghép"
                body="Bắt đầu khi đã tư vấn người bệnh và gia đình, có chỉ định ghép."
                action={{
                  label: 'Bắt đầu quy trình',
                  onPress: () => opt.run({ ...p }, async () => (await api.startTransplantWorkup(p.id), q.reload())),
                }}
              />
              {donorCard}
            </>
          )}

          <YStack gap={12}>
            <Heading>{p.transplantedAt ? 'Biến chứng sau ghép' : 'Biến chứng trong lúc chờ ghép'}</Heading>
            {/* Open problems first; resolved ones are history, one tap away. */}
            {openComplications.length === 0 && <Body muted>Không có biến chứng đang theo dõi.</Body>}
            {openComplications
              .slice()
              .reverse()
              .map((c) => (
                <XStack key={c.id} gap={12} alignItems="flex-start">
                  <YStack flex={1} gap={2}>
                    <Body small strong>
                      {c.kind}
                    </Body>
                    <Caption>
                      {fmt.date(c.at)}
                      {c.note ? `. ${c.note}` : ''}
                    </Caption>
                  </YStack>
                  <Btn
                    tone="quiet"
                    size="sm"
                    onPress={() =>
                      opt.run(
                        {
                          ...p,
                          complications: p.complications.map((x) => (x.id === c.id ? { ...x, resolved: true } : x)),
                        },
                        () => api.resolveComplication(p.id, c.id),
                      )
                    }
                  >
                    Đã ổn
                  </Btn>
                </XStack>
              ))}
            {resolved.length > 0 && (
              <Disclosure label={`Đã ổn (${resolved.length})`}>
                <YStack gap={12}>
                  {resolved
                    .slice()
                    .reverse()
                    .map((c) => (
                      <YStack key={c.id} gap={2}>
                        <Body small strong>
                          {c.kind}
                        </Body>
                        <Caption>
                          {fmt.date(c.at)}
                          {c.note ? `. ${c.note}` : ''}
                        </Caption>
                      </YStack>
                    ))}
                </YStack>
              </Disclosure>
            )}
            <Disclosure label="Ghi nhận biến chứng mới">
              <YStack gap={12}>
                <TextField
                  label="Biến chứng"
                  value={compKind}
                  onChangeText={setCompKind}
                  placeholder="Ví dụ: Báng bụng, nhiễm trùng đường mật"
                />
                <TextField label="Xử trí" value={compNote} onChangeText={setCompNote} />
                <Btn size="sm" alignSelf="flex-start" disabled={!compKind.trim()} onPress={addComplication}>
                  Lưu biến chứng
                </Btn>
              </YStack>
            </Disclosure>
          </YStack>
        </YStack>
      )}

      {tab === 'ghiChep' && (
        <YStack gap={16}>
          {/* Collapsed: the record comes first, writing is one tap away. */}
          <Disclosure label="Thêm ghi chép">
            <YStack gap={12}>
              <Segmented label="Loại ghi chép" options={noteKinds} value={noteKind} onChange={setNoteKind} />
              <TextField label={noteKindLabel[noteKind]} value={noteText} onChangeText={setNoteText} multiline />
              <Btn size="sm" alignSelf="flex-start" disabled={!noteText.trim()} onPress={addNote}>
                Lưu ghi chép
              </Btn>
            </YStack>
          </Disclosure>
          {!notes.data ? (
            <Skeleton height={120} borderRadius={16} />
          ) : !notes.data.length ? (
            <EmptyState
              title="Chưa có ghi chép"
              body="Bệnh sử, khám lâm sàng, chẩn đoán và kế hoạch điều trị ghi ở đây, mới nhất ở trên."
            />
          ) : (
            noteGroups.map((g) => (
              <Surface key={g[0].id} padding={16} gap={12}>
                <Caption>
                  {g[0].author}, {fmt.date(g[0].at)}
                </Caption>
                {g.map((n, i) => (
                  <YStack key={n.id} gap={2} paddingTop={i ? 10 : 0} borderTopWidth={i ? 1 : 0} borderTopColor="$line">
                    <Body small strong>
                      {noteKindLabel[n.kind]}
                    </Body>
                    <Body small>{n.text}</Body>
                  </YStack>
                ))}
              </Surface>
            ))
          )}
        </YStack>
      )}
    </Page>
  )
}
