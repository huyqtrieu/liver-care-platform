'use client'

import {
  api,
  appetiteLabel,
  type Complication,
  can,
  ForbiddenError,
  fmt,
  type LabKey,
  type Patient,
  score,
  scoreKind,
  scoreSeries,
  symptomLabel,
  type TriageItem,
  urgencyLabel,
} from '@liver-care/core'
import {
  Avatar,
  Body,
  Btn,
  Caption,
  Disclosure,
  EmptyState,
  Field,
  IconBadge,
  LabTrend,
  Notice,
  Num,
  Pill,
  ScoreValue,
  SectionHead,
  Segmented,
  SeverityTag,
  Skeleton,
  SkeletonList,
  StoolStrip,
  Surface,
  TabBar,
  TextField,
  TrendChart,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { MessageCircle, MessageSquareText, Phone, Scale } from 'lucide-react-native'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { BreakGlass, BreakGlassNotice } from '@/components/BreakGlass'
import { FamilyAccessCard } from '@/components/record/FamilyAccessCard'
import { HistoryTab } from '@/components/record/HistoryTab'
import { ResultsTab } from '@/components/record/ResultsTab'
import { Thread } from '@/components/record/Thread'
import { TransplantTab } from '@/components/record/TransplantTab'
import { TreatmentTab } from '@/components/record/TreatmentTab'
import { PageHead, Shell } from '@/components/Shell'

const TABS = ['tong-quan', 'benh-su', 'ket-qua', 'dieu-tri', 'transplant', 'trao-doi'] as const
type Tab = (typeof TABS)[number]

export default function Page() {
  // useSearchParams needs a Suspense boundary in the app router.
  return (
    <Suspense>
      <PatientPage />
    </Suspense>
  )
}

function PatientPage() {
  const { id } = useParams<{ id: string }>()
  const search = useSearchParams()
  const router = useRouter()
  const raw = search.get('tab')
  const tab: Tab = TABS.includes(raw as Tab) ? (raw as Tab) : 'tong-quan'
  // Out of scope is a state of its own (break-glass), not "not found".
  const patient = useQuery(
    () => api.patient(id).catch((e) => (e instanceof ForbiddenError ? ('forbidden' as const) : Promise.reject(e))),
    [id],
  )
  const docs = useQuery(() => api.documents(id), [id])
  const forbidden = patient.data === 'forbidden'
  const p = patient.data === 'forbidden' ? undefined : patient.data
  // Mutations mutate the shared mock; a fresh copy re-renders dependents.
  const refresh = () => {
    patient.reload()
    docs.reload()
  }
  const pendingDocs = docs.data?.filter((d) => d.ai === 'extracted').length ?? 0
  const openComplications = p?.complications.filter((c) => !c.resolved) ?? []

  return (
    <Shell>
      <PageHead
        title={p?.name ?? 'Hồ sơ bệnh nhân'}
        description={
          p ? p.code : forbidden ? 'Ngoài nhóm điều trị của bạn' : patient.loading ? 'Đang tải hồ sơ' : undefined
        }
        back={{ href: '/doctor/patients', label: 'Danh sách bệnh nhân' }}
      />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={32} gap={14} maxWidth={1680}>
        <BreakGlassNotice pid={id} onEnded={refresh} />
        {patient.loading && !patient.data ? (
          <HeaderSkeleton />
        ) : forbidden ? (
          <BreakGlass pid={id} onOpened={refresh} />
        ) : !p ? (
          <EmptyState
            title="Không tìm thấy hồ sơ"
            body={`Không có bệnh nhân mã ${id}. Hồ sơ có thể đã được chuyển khoa.`}
          />
        ) : (
          <>
            <Header patient={p} tab={tab} onMessage={() => router.replace(`?tab=trao-doi`)} onChanged={refresh} />
            <TabBar
              value={tab}
              onChange={(t) => router.replace(`?tab=${t}`, { scroll: false })}
              tabs={[
                { value: 'tong-quan', label: 'Tổng quan' },
                { value: 'benh-su', label: 'Bệnh sử và khám' },
                { value: 'ket-qua', label: 'Kết quả, hình ảnh', count: pendingDocs },
                { value: 'dieu-tri', label: 'Điều trị, thuốc' },
                {
                  value: 'transplant',
                  label: 'Ghép gan',
                  count: openComplications.length + (p.consultRequest?.status === 'moi' ? 1 : 0),
                  tone: openComplications.length > 0 ? 'danger' : 'neutral',
                },
                { value: 'trao-doi', label: 'Trao đổi' },
              ]}
            />
            {tab === 'tong-quan' && (
              <Overview
                patient={p}
                pendingDocs={pendingDocs}
                openComplications={openComplications}
                goTo={(t) => router.replace(`?tab=${t}`)}
              />
            )}
            {tab === 'benh-su' && <HistoryTab patient={p} onChanged={refresh} />}
            {tab === 'ket-qua' && <ResultsTab patient={p} onChanged={refresh} />}
            {tab === 'dieu-tri' && <TreatmentTab patient={p} />}
            {tab === 'transplant' && <TransplantTab patient={p} onChanged={refresh} />}
            {tab === 'trao-doi' && (
              <XStack gap={14} alignItems="flex-start">
                <YStack flex={1} minWidth={0}>
                  <Thread patient={p} />
                </YStack>
                <ActiveMeds patient={p} />
              </XStack>
            )}
          </>
        )}
      </YStack>
    </Shell>
  )
}

function Header({
  patient: p,
  tab,
  onMessage,
  onChanged,
}: {
  patient: Patient
  tab: Tab
  onMessage: () => void
  onChanged: () => void
}) {
  const self = p.caregiver.relation === 'Bản thân'
  const s = score(p)
  const lastGrowth = p.growth.at(-1)
  return (
    // Top-aligned: opening 'Chuyển nhóm' grows the card, and centred items jumped to its middle.
    <Surface
      paddingVertical={14}
      paddingHorizontal={16}
      gap={16}
      flexDirection={{ default: 'column', lg: 'row' }}
      alignItems="flex-start"
    >
      <XStack gap={14} alignItems="flex-start" flex={1}>
        <Avatar name={p.name} size={52} />
        <YStack gap={4} flexShrink={1}>
          <Body small strong>
            {p.diagnosis}
            {/* the diagnosis often already names Kasai; then only the date is added */}
            {p.kasaiDate
              ? /Kasai/i.test(p.diagnosis)
                ? ` ${fmt.date(p.kasaiDate)}`
                : `, Kasai ${fmt.date(p.kasaiDate)}`
              : ''}
          </Body>
          <Body muted small>
            {fmt.age(p.dob)}, {p.sex === 'nam' ? 'nam' : 'nữ'}, nhóm máu {p.bloodGroup},{' '}
            <Num scale="small">{fmt.num(lastGrowth?.weightKg ?? p.weightKg, 1)}</Num> kg
          </Body>
          {(p.history.allergies !== 'Chưa ghi nhận' || p.transplantedAt) && (
            <XStack gap={6} flexWrap="wrap" marginTop={2}>
              {p.history.allergies !== 'Chưa ghi nhận' && <Pill tint="danger">Dị ứng: {p.history.allergies}</Pill>}
              {p.transplantedAt && (
                <Pill>
                  Sau ghép · ngày thứ {Math.floor((Date.now() - new Date(p.transplantedAt).getTime()) / 864e5)}
                </Pill>
              )}
            </XStack>
          )}
          <CareTeam patient={p} onChanged={onChanged} />
        </YStack>
      </XStack>
      {/* tong-quan and transplant open with their own large score */}
      {tab !== 'tong-quan' && tab !== 'transplant' && !p.transplantedAt && s && (
        <ScoreValue size="cell" kind={s.kind} value={s.value} />
      )}
      <XStack gap={12} alignItems="center" padding={10} borderRadius={14} backgroundColor="$surfaceMuted">
        <IconBadge icon={Phone} tint="mint" size={34} />
        <YStack>
          <Caption>{self ? 'Người bệnh tự liên hệ' : `${p.caregiver.relation}: ${p.caregiver.name}`}</Caption>
          <Num fontWeight="600">{p.caregiver.phone}</Num>
          {/* Self-managing adults: the relative to call when the patient cannot answer (confused, MELD high). */}
          {self && p.emergencyContact && (
            <Caption>
              Khẩn cấp: {p.emergencyContact.relation.toLowerCase()} {p.emergencyContact.name},{' '}
              <Num scale="small" color="$inkMuted">
                {p.emergencyContact.phone}
              </Num>
            </Caption>
          )}
        </YStack>
        {tab !== 'trao-doi' && (
          <Btn tone="secondary" size="sm" icon={MessageCircle} onPress={onMessage}>
            Nhắn {self ? 'người bệnh' : 'gia đình'}
          </Btn>
        )}
      </XStack>
    </Surface>
  )
}

const GRAFT_LABS: LabKey[] = ['alt', 'ast', 'ggt', 'bilirubin', 'creatinine']

function Overview({
  patient: p,
  pendingDocs,
  openComplications,
  goTo,
}: {
  patient: Patient
  pendingDocs: number
  openComplications: Complication[]
  goTo: (t: Tab) => void
}) {
  const reports = useQuery(() => api.reportsFor(p.id), [p.id])
  const s = score(p)
  const inputs: LabKey[] =
    s?.kind === 'MELD' ? ['bilirubin', 'inr', 'creatinine', 'sodium', 'albumin'] : ['bilirubin', 'albumin', 'inr']
  const lastAssessment = p.assessments[p.assessments.length - 1]
  const lastGrowth = p.growth[p.growth.length - 1]
  const lastStool = p.stoolHistory.at(-1)
  const series = scoreSeries(p)
  // The score is computed from the latest bilirubin draw; its date says how fresh the number is.
  const bili = p.labs.bilirubin ?? []
  const drawn = bili.at(-1)?.at
  const prevDrawn = bili.at(-2)?.at
  const consult = p.consultRequest?.status === 'moi' ? p.consultRequest : undefined
  const weightDelta = p.growth.length > 1 ? lastGrowth.weightKg - p.growth[0].weightKg : undefined
  const scoreDrift = s && lastAssessment && s.kind === lastAssessment.kind ? s.value - lastAssessment.score : 0

  const renderRow = ({ report, severity, reasons }: TriageItem, i: number) => (
    <YStack
      key={report.id}
      paddingVertical={10}
      paddingHorizontal={14}
      gap={3}
      borderTopWidth={i ? 1 : 0}
      borderColor="$line"
    >
      <XStack gap={10} alignItems="center">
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
      {report.note && (
        <Body small muted>
          “{report.note}”
        </Body>
      )}
    </YStack>
  )

  // Open problems, one row each; the card is absent when there is nothing to act on.
  const problems = [
    ...openComplications.map((c) => (
      <>
        <Body small strong>
          {c.kind}
        </Body>
        <Body small muted flex={1} minWidth={0} numberOfLines={1}>
          {c.note}
        </Body>
        <Caption>Từ {fmt.date(c.at)}</Caption>
        <Btn tone="quiet" size="sm" onPress={() => goTo('transplant')}>
          Xem
        </Btn>
      </>
    )),
    ...(consult
      ? [
          <>
            <Body small strong>
              {p.caregiver.relation === 'Bản thân' ? 'Người bệnh' : 'Gia đình'} đăng ký tư vấn ghép
            </Body>
            <Body small muted flex={1} minWidth={0} numberOfLines={1}>
              {consult.note}
            </Body>
            <Caption>{fmt.ago(consult.at)}</Caption>
            <Btn tone="quiet" size="sm" onPress={() => goTo('transplant')}>
              Xem
            </Btn>
          </>,
        ]
      : []),
    ...(pendingDocs > 0
      ? [
          <>
            <Body small flex={1}>
              <Num scale="small">{pendingDocs}</Num> kết quả chờ duyệt
            </Body>
            <Btn tone="quiet" size="sm" onPress={() => goTo('ket-qua')}>
              Duyệt
            </Btn>
          </>,
        ]
      : []),
  ]

  return (
    <YStack gap={14}>
      {problems.length > 0 && (
        <Surface overflow="hidden">
          {problems.map((row, i) => (
            <XStack
              key={i}
              paddingVertical={8}
              paddingHorizontal={14}
              gap={10}
              alignItems="center"
              borderTopWidth={i ? 1 : 0}
              borderColor="$line"
            >
              {row}
            </XStack>
          ))}
        </Surface>
      )}

      {p.transplantedAt ? (
        // MELD/PELD rank the waiting list and mean nothing after the graft; graft function does.
        // shortcut: tacrolimus trough level is not in labMeta yet (P1 gap).
        <Surface padding={16} gap={20} flexDirection={{ default: 'column', lg: 'row' }}>
          <YStack gap={6} minWidth={220}>
            <Caption>Theo dõi sau ghép</Caption>
            <XStack>
              <Pill>Sau ghép · ngày thứ {Math.floor((Date.now() - new Date(p.transplantedAt).getTime()) / 864e5)}</Pill>
            </XStack>
          </YStack>
          <YStack width={1} backgroundColor="$line" display={{ default: 'none', lg: 'flex' }} />
          <YStack flex={1} gap={6} maxWidth={640}>
            <Caption>Chức năng gan ghép</Caption>
            {GRAFT_LABS.map(
              (k) => p.labs[k] && <LabTrend key={k} lab={k} points={p.labs[k]!} adult={fmt.isAdult(p.dob)} />,
            )}
          </YStack>
        </Surface>
      ) : (
        /* How sick: the score is the first number a hepatologist looks for */
        <Surface padding={16} gap={20} flexDirection={{ default: 'column', lg: 'row' }}>
          <YStack gap={6} minWidth={220}>
            <Caption>
              {s?.kind ?? 'Điểm'}
              {s && drawn ? `, xét nghiệm ${fmt.date(drawn)}` : ''}
            </Caption>
            {s ? (
              <>
                <ScoreValue size="large" kind={s.kind} value={s.value} />
                <Caption>
                  {s.kind === 'PELD' ? `PELD cổ điển${p.growthZ < -2 ? ', có chậm tăng trưởng' : ''}` : 'MELD 3.0'}
                </Caption>
              </>
            ) : (
              <Body muted>Chưa đủ xét nghiệm để tính điểm</Body>
            )}
            {lastAssessment && (
              <YStack marginTop={8} gap={2}>
                <Caption>
                  Nhận định gần nhất · {fmt.date(lastAssessment.at)} · {lastAssessment.author}
                </Caption>
                <Body
                  small
                  strong
                  color={
                    lastAssessment.urgency === 'khan'
                      ? '$danger'
                      : lastAssessment.urgency === 'som'
                        ? '$caution'
                        : '$ink'
                  }
                >
                  {urgencyLabel[lastAssessment.urgency]}, khi {lastAssessment.kind}{' '}
                  <Num scale="small">{lastAssessment.score}</Num>
                </Body>
                {scoreDrift !== 0 && (
                  <Caption color={scoreDrift > 0 ? '$danger' : '$inkMuted'}>
                    {scoreDrift > 0 ? '+' : '−'}
                    {Math.abs(scoreDrift)} từ lúc nhận định
                  </Caption>
                )}
              </YStack>
            )}
            {scoreKind(p) === 'PELD' && lastStool && (
              <YStack marginTop={8}>
                <Field label="Màu phân 7 ngày">
                  <XStack gap={8} alignItems="flex-start" flexWrap="wrap">
                    <StoolStrip history={p.stoolHistory.slice(-7)} />
                    <Body small strong color={lastStool.color <= 3 ? '$danger' : '$ink'}>
                      Thẻ số {lastStool.color}, {fmt.date(lastStool.at)}
                    </Body>
                  </XStack>
                </Field>
              </YStack>
            )}
          </YStack>
          <YStack width={1} backgroundColor="$line" display={{ default: 'none', lg: 'flex' }} />
          <YStack flex={1} gap={8}>
            <Caption>
              Diễn tiến điểm {s?.kind}
              {series.length > 1 ? `: ${series[0].value} → ${series.at(-1)!.value}` : ''}
            </Caption>
            <TrendChart label={`Điểm ${s?.kind}`} points={series} high={20} height={120} />
          </YStack>
          <YStack width={1} backgroundColor="$line" display={{ default: 'none', lg: 'flex' }} />
          <YStack flex={1.3} gap={6} maxWidth={520}>
            <Caption>
              Chỉ số đầu vào {s?.kind}
              {drawn ? `, ngày ${fmt.date(drawn)}` : ''}
              {prevDrawn ? `, so với ${fmt.date(prevDrawn)}` : ''}
            </Caption>
            {inputs.map(
              (k) => p.labs[k] && <LabTrend key={k} lab={k} points={p.labs[k]!} adult={fmt.isAdult(p.dob)} />,
            )}
          </YStack>
        </Surface>
      )}

      <XStack gap={14} flexDirection={{ default: 'column', lg: 'row' }} alignItems="flex-start">
        <YStack flex={3} gap={12} width="100%">
          <SectionHead
            title={`Báo cáo của ${p.caregiver.relation === 'Bản thân' ? 'người bệnh' : 'gia đình'}`}
            icon={MessageSquareText}
            tint="sky"
            count={reports.data?.length}
          />
          <Surface overflow="hidden">
            {reports.loading && !reports.data ? (
              <SkeletonList rows={2} />
            ) : !reports.data?.length ? (
              <EmptyState
                compact
                title="Chưa có báo cáo triệu chứng"
                body="Triệu chứng gửi từ ứng dụng sẽ hiện ở đây, mới nhất trước."
              />
            ) : (
              <>
                {reports.data.slice(0, 4).map(renderRow)}
                {reports.data.length > 4 && (
                  <YStack borderTopWidth={1} borderColor="$line" paddingHorizontal={14} paddingVertical={6}>
                    <Disclosure label={`Xem thêm ${reports.data.length - 4} báo cáo cũ hơn`}>
                      <YStack marginHorizontal={-14}>{reports.data.slice(4).map((r, i) => renderRow(r, i + 1))}</YStack>
                    </Disclosure>
                  </YStack>
                )}
              </>
            )}
          </Surface>
        </YStack>

        <YStack flex={2} gap={12} width="100%">
          <SectionHead title="Cân nặng và dinh dưỡng" icon={Scale} tint="mint" />
          <Surface padding={14} gap={10}>
            <XStack gap={20} flexWrap="wrap">
              <YStack gap={2}>
                <Field label="Cân nặng" unit="kg" at={lastGrowth?.at}>
                  <Num scale="large" fontSize="$6">
                    {fmt.num(lastGrowth?.weightKg ?? p.weightKg, 1)}
                  </Num>
                </Field>
                {weightDelta !== undefined && (
                  <Caption>
                    {weightDelta === 0
                      ? 'Không đổi'
                      : `${weightDelta > 0 ? '+' : '−'}${fmt.num(Math.abs(weightDelta), 1)} kg`}{' '}
                    từ {fmt.date(p.growth[0].at)}
                  </Caption>
                )}
              </YStack>
              {/* Growth still matters for teenagers on the MELD scale. */}
              {!fmt.isAdult(p.dob) && (
                <Field label="Z-score cân nặng">
                  <Num scale="large" fontSize="$6" tone={p.growthZ < -2 ? 'caution' : undefined}>
                    {fmt.num(p.growthZ, 1)}
                  </Num>
                </Field>
              )}
              {lastGrowth?.heightCm && (
                <Field label="Chiều cao" unit="cm">
                  <Num scale="large" fontSize="$6">
                    {lastGrowth.heightCm}
                  </Num>
                </Field>
              )}
              {lastGrowth?.appetite && (
                <Field label="Ăn uống">
                  <Pill tint={lastGrowth.appetite === 'tot' ? 'neutral' : 'caution'}>
                    {appetiteLabel[lastGrowth.appetite]}
                  </Pill>
                </Field>
              )}
            </XStack>
            <TrendChart
              label="Cân nặng"
              points={p.growth.map((g) => ({ at: g.at, value: g.weightKg }))}
              digits={1}
              unit="kg"
              height={80}
            />
          </Surface>
        </YStack>
      </XStack>

      <FamilyAccessCard patient={p} />
    </YStack>
  )
}

/** Team and treating doctor; the head may move the patient (pessimistic, reason logged). */
function CareTeam({ patient: p, onChanged }: { patient: Patient; onChanged: () => void }) {
  const info = useQuery(() => api.careInfo(p.id), [p.id, p.teamId, p.doctorId])
  const assign = can(useMe(), 'patient:assign', p)
  if (!info.data) return null
  return (
    <YStack gap={4}>
      <Caption>
        Nhóm: {info.data.team.name || 'Chưa xếp nhóm'} · BS phụ trách: {info.data.doctor?.name ?? 'Chưa phân công'}
      </Caption>
      {assign && (
        <Disclosure label="Chuyển nhóm">
          <AssignForm patient={p} onDone={onChanged} />
        </Disclosure>
      )}
    </YStack>
  )
}

function AssignForm({ patient: p, onDone }: { patient: Patient; onDone: () => void }) {
  const teams = useQuery(() => api.teams(), [])
  const staff = useQuery(() => api.staff({ status: 'active' }), [])
  const [teamId, setTeamId] = useState(p.teamId)
  const [doctorId, setDoctorId] = useState<string | undefined>(p.doctorId)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  // Only doctors of the chosen team (or the head) keep the patient in their scope.
  const doctors =
    staff.data?.filter((s) => s.role === 'head' || (s.role === 'doctor' && s.teamIds.includes(teamId))) ?? []
  const pick = doctors.some((d) => d.id === doctorId) ? doctorId : undefined

  async function save() {
    if (!pick) return
    setBusy(true)
    setError(undefined)
    try {
      await api.assignPatient(p.id, teamId, pick, reason.trim())
      setReason('')
      onDone()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!teams.data || !staff.data) return <SkeletonList rows={2} />
  return (
    <YStack gap={12} paddingTop={4} maxWidth={560}>
      <YStack gap={6}>
        <Caption>Nhóm điều trị</Caption>
        <Segmented
          label="Nhóm điều trị"
          options={teams.data.map((t) => ({ value: t.id, label: t.name }))}
          value={teamId}
          onChange={setTeamId}
        />
      </YStack>
      <YStack gap={6}>
        <Caption>Bác sĩ phụ trách</Caption>
        <Segmented
          label="Bác sĩ phụ trách"
          options={doctors.map((d) => ({ value: d.id, label: d.name }))}
          value={pick}
          onChange={setDoctorId}
        />
      </YStack>
      <TextField
        label="Lý do"
        value={reason}
        onChangeText={setReason}
        placeholder="Ví dụ: chuyển sang theo dõi sau ghép người lớn"
      />
      {error && <Notice text={error} onClose={() => setError(undefined)} />}
      <Btn tone="secondary" size="sm" alignSelf="flex-start" disabled={!pick || !reason.trim() || busy} onPress={save}>
        {busy ? 'Đang chuyển…' : 'Chuyển nhóm'}
      </Btn>
    </YStack>
  )
}

/** Thread's companion: what the child takes now, so a reply about doses needs no tab switch. */
function ActiveMeds({ patient }: { patient: Patient }) {
  const router = useRouter()
  const meds = useQuery(() => api.medHistory(patient.id), [patient.id])
  const active = meds.data?.filter((m) => !m.stoppedAt) ?? []
  return (
    <Surface width={300} flexShrink={0} display={{ default: 'none', lg: 'flex' }} overflow="hidden">
      <XStack paddingVertical={8} paddingHorizontal={14} alignItems="center" justifyContent="space-between">
        <Body small strong>
          Thuốc đang dùng
        </Body>
        <Btn tone="quiet" size="sm" onPress={() => router.replace('?tab=dieu-tri')}>
          Mở
        </Btn>
      </XStack>
      {meds.loading && !meds.data ? (
        <SkeletonList rows={3} />
      ) : active.length === 0 ? (
        <Caption paddingVertical={8} paddingHorizontal={14} borderTopWidth={1} borderColor="$line">
          Chưa kê thuốc
        </Caption>
      ) : (
        active.map((m) => (
          <YStack key={m.id} paddingVertical={8} paddingHorizontal={14} borderTopWidth={1} borderColor="$line">
            <Body small strong>
              {m.name}
            </Body>
            <Caption>
              {m.dose} · {m.times.join(', ')}
            </Caption>
          </YStack>
        ))
      )}
    </Surface>
  )
}

function HeaderSkeleton() {
  return (
    <YStack gap={14} aria-busy aria-label="Đang tải hồ sơ">
      <Surface
        paddingVertical={14}
        paddingHorizontal={16}
        gap={16}
        flexDirection={{ default: 'column', lg: 'row' }}
        alignItems={{ default: 'flex-start', lg: 'center' }}
      >
        <XStack gap={14} alignItems="center" flex={1}>
          <Skeleton width={52} height={52} borderRadius={26} />
          <YStack gap={8}>
            <Skeleton width={200} height={18} />
            <Skeleton width={280} height={12} />
            <XStack gap={6}>
              {[64, 48, 88, 72].map((w, i) => (
                <Skeleton key={i} width={w} height={22} borderRadius={11} />
              ))}
            </XStack>
          </YStack>
        </XStack>
        <Skeleton width={300} height={56} borderRadius={14} />
      </Surface>
      <Skeleton width={620} maxWidth="100%" height={44} borderRadius={15} />
      <Surface padding={16} gap={20} flexDirection={{ default: 'column', lg: 'row' }}>
        <YStack gap={8} minWidth={220}>
          <Skeleton width={90} height={12} />
          <Skeleton width={64} height={46} />
          <Skeleton width={160} height={12} />
        </YStack>
        <YStack flex={1} gap={8}>
          <Skeleton width={110} height={12} />
          <Skeleton height={120} />
        </YStack>
        <YStack flex={1.3} gap={10} maxWidth={520}>
          <Skeleton width={140} height={12} />
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={44} />
          ))}
        </YStack>
      </Surface>
    </YStack>
  )
}
