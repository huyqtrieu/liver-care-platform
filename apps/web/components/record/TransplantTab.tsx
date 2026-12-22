'use client'

import { type Assessment, api, can, fmt, type Patient, score, urgencyLabel } from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  Disclosure,
  EmptyState,
  Field,
  Icon,
  Notice,
  Num,
  Pill,
  ScoreValue,
  SectionHead,
  Segmented,
  StepList,
  Surface,
  TextField,
  useMe,
} from '@liver-care/ui'
import { AlertTriangle, Gauge, HeartHandshake, ListChecks, ShieldAlert } from 'lucide-react-native'
import { useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'

const urgencyTone = { theoDoi: '$ink', som: '$caution', khan: '$danger' } as const
const donorStatus = { dangDanhGia: 'Đang đánh giá', phuHop: 'Phù hợp để hiến', khongPhuHop: 'Không phù hợp' } as const

/** Every write here reloads the record; failures say what was not saved. */
export function TransplantTab({ patient, onChanged }: { patient: Patient; onChanged: () => void }) {
  const [error, setError] = useState<string>()
  const act = async (fn: () => Promise<unknown>) => {
    setError(undefined)
    try {
      await fn()
      onChanged()
    } catch (e) {
      setError(`${(e as Error).message} Thay đổi chưa được lưu.`)
    }
  }
  const active = patient.transplant.find((s) => s.status === 'active')
  const self = patient.caregiver.relation === 'Bản thân'
  const editSteps = can(useMe(), 'transplant:edit', patient)
  const steps = (
    <StepList
      steps={patient.transplant}
      activeSlot={
        editSteps &&
        active && (
          <YStack gap={6} paddingTop={6}>
            {active.missing?.map((m) => (
              <XStack key={m} justifyContent="space-between" alignItems="center" gap={12}>
                <XStack gap={6} alignItems="center" flexShrink={1}>
                  <Icon as={AlertTriangle} size={14} color="$caution" />
                  <Body small color="$caution">
                    {m}
                  </Body>
                </XStack>
                <Btn
                  tone="quiet"
                  size="sm"
                  onPress={() =>
                    act(() =>
                      api.updateStep(patient.id, active.key, { missing: active.missing!.filter((x) => x !== m) }),
                    )
                  }
                >
                  Đã có
                </Btn>
              </XStack>
            ))}
            <Btn
              tone="secondary"
              size="sm"
              alignSelf="flex-start"
              disabled={!!active.missing?.length}
              onPress={() => act(() => api.updateStep(patient.id, active.key, { status: 'done', missing: [] }))}
            >
              Hoàn tất bước này
            </Btn>
          </YStack>
        )
      }
    />
  )

  return (
    <YStack gap={16}>
      {error && <Notice text={error} onClose={() => setError(undefined)} />}

      {patient.consultRequest?.status === 'moi' && (
        <Surface padding={16} borderLeftWidth={3} borderLeftColor="$brand" gap={8}>
          <Body strong>
            {self ? 'Người bệnh' : 'Gia đình'} đăng ký nghe tư vấn ghép gan {fmt.ago(patient.consultRequest.at)}
          </Body>
          <Body small muted>
            “{patient.consultRequest.note}”
          </Body>
          {editSteps && (
            <Btn
              tone="secondary"
              size="sm"
              alignSelf="flex-start"
              onPress={() => act(() => api.markConsultContacted(patient.id))}
            >
              {self ? 'Đã liên hệ người bệnh' : 'Đã liên hệ gia đình'}
            </Btn>
          )}
        </Surface>
      )}

      <XStack gap={16} flexDirection={{ default: 'column', lg: 'row' }} alignItems="flex-start">
        <YStack flex={3} gap={12} width="100%">
          {/* Open complications first: they are what the tab badge counts. */}
          <WaitlistPanel patient={patient} act={act} />
          {patient.transplantedAt ? (
            <>
              <SectionHead title="Ca ghép" icon={ListChecks} tint="brand" />
              <Surface padding={14} gap={12}>
                <XStack gap={24} flexWrap="wrap">
                  <Field label="Ngày ghép">{fmt.date(patient.transplantedAt)}</Field>
                  <Field label="Số ngày sau ghép">
                    <Num fontWeight="600">
                      {Math.floor((Date.now() - new Date(patient.transplantedAt).getTime()) / 864e5)}
                    </Num>
                  </Field>
                  <Field label="Người hiến">
                    {patient.donor ? `${patient.donor.name}, ${patient.donor.relation}` : 'Chưa ghi nhận'}
                  </Field>
                </XStack>
                {patient.transplant.length > 0 && (
                  <Disclosure label="Quy trình chuẩn bị ghép (đã xong)">{steps}</Disclosure>
                )}
              </Surface>
            </>
          ) : (
            <>
              <SectionHead title="Quy trình đánh giá người nhận và người hiến" icon={ListChecks} tint="brand" />
              {patient.transplant.length === 0 ? (
                <Surface>
                  <EmptyState
                    title="Chưa có chỉ định ghép"
                    body="Bắt đầu khi đã tư vấn và người bệnh hoặc gia đình đồng ý. Bảy bước từ tư vấn đến lên lịch phẫu thuật sẽ được theo dõi tại đây."
                    action={
                      editSteps
                        ? {
                            label: 'Bắt đầu quy trình ghép',
                            onPress: () => act(() => api.startTransplantWorkup(patient.id)),
                          }
                        : undefined
                    }
                  />
                </Surface>
              ) : (
                <Surface paddingHorizontal={16} paddingVertical={6} gap={8}>
                  {steps}
                </Surface>
              )}
            </>
          )}
        </YStack>

        {/* Urgency assessment and donor work-up are pre-transplant; after the graft 'Ca ghép' names the donor. */}
        {!patient.transplantedAt && (
          <YStack flex={2} gap={24} width="100%" minWidth={300}>
            <AssessmentPanel patient={patient} act={act} />
            <DonorPanel patient={patient} />
          </YStack>
        )}
      </XStack>
    </YStack>
  )
}

function AssessmentPanel({ patient, act }: { patient: Patient; act: (fn: () => Promise<unknown>) => Promise<void> }) {
  const s = score(patient)
  const history = [...patient.assessments].reverse()
  const last = history[0]
  // Start from the last decision so re-confirming it is one tap, not a re-pick.
  const [urgency, setUrgency] = useState<Assessment['urgency']>(last?.urgency ?? 'theoDoi')
  const [opinion, setOpinion] = useState('')
  const canWrite = can(useMe(), 'assessment:write', patient)
  // PELD and MELD are different scales: only compare like with like.
  const d = last && s && last.kind === s.kind ? s.value - last.score : undefined
  const row = (a: Assessment) => (
    <XStack gap={8} alignItems="baseline" flexWrap="wrap">
      <Num fontWeight="600">
        {a.kind} {a.score}
      </Num>
      <Text fontFamily="$body" fontSize="$2" fontWeight="600" color={urgencyTone[a.urgency]}>
        {urgencyLabel[a.urgency]}
      </Text>
      <Caption>
        {fmt.date(a.at)}, {a.author}
      </Caption>
    </XStack>
  )
  return (
    <YStack gap={12}>
      <SectionHead title="Đánh giá mức độ và chỉ định ghép" icon={Gauge} tint="pink" />
      <Surface padding={14} gap={14}>
        <YStack gap={4}>
          <Caption>{s?.kind ?? 'Điểm'} hiện tại</Caption>
          <ScoreValue size="large" kind={s?.kind} value={s?.value} />
          {d !== undefined && last && (
            <Caption>
              {d > 0 ? '+' : d < 0 ? '−' : '±'}
              {Math.abs(d)} so với lần đánh giá {fmt.date(last.at)}
            </Caption>
          )}
        </YStack>
        {last ? (
          <YStack gap={4}>
            {row(last)}
            <Body small>{last.opinion}</Body>
          </YStack>
        ) : (
          <Caption>Chưa có đánh giá chỉ định ghép.</Caption>
        )}
        {canWrite && (
          <YStack borderTopWidth={1} borderColor="$line" paddingTop={8}>
            <Disclosure label="Ghi đánh giá mới" defaultOpen={!last}>
              <YStack gap={14} paddingTop={4}>
                <Segmented
                  label="Mức độ cần ghép"
                  options={(['theoDoi', 'som', 'khan'] as const).map((u) => ({ value: u, label: urgencyLabel[u] }))}
                  value={urgency}
                  onChange={setUrgency}
                />
                <TextField
                  label="Nhận định chuyên môn"
                  value={opinion}
                  onChangeText={setOpinion}
                  multiline
                  placeholder="Ví dụ: vàng da tăng, đáp ứng điều trị kém; chuẩn bị ghép từ người cho sống."
                />
                <Btn
                  alignSelf="flex-start"
                  disabled={!opinion.trim() || !s}
                  onPress={() =>
                    act(async () => {
                      await api.addAssessment(patient.id, { urgency, opinion: opinion.trim() })
                      setOpinion('')
                    })
                  }
                >
                  Lưu đánh giá {s ? `${s.kind} ${s.value}` : ''}
                </Btn>
              </YStack>
            </Disclosure>
          </YStack>
        )}
      </Surface>
      {history.length > 1 && (
        <Disclosure label={`Đánh giá trước (${history.length - 1})`}>
          <Surface overflow="hidden">
            {history.slice(1).map((a, i) => (
              <YStack key={a.id} padding={14} gap={4} borderTopWidth={i ? 1 : 0} borderColor="$line">
                {row(a)}
                <Body small>{a.opinion}</Body>
              </YStack>
            ))}
          </Surface>
        </Disclosure>
      )}
    </YStack>
  )
}

function DonorPanel({ patient }: { patient: Patient }) {
  const d = patient.donor
  const total = d ? d.stepsDone.length + d.stepsLeft.length : 0
  return (
    <YStack gap={12}>
      <SectionHead title="Người hiến" icon={HeartHandshake} tint="mint" />
      <Surface padding={14} gap={12}>
        {!d ? (
          <Body muted>
            Chưa xác định người hiến. Nếu không có người hiến sống, đăng ký chờ gan từ người chết não ở bước 6.
          </Body>
        ) : (
          <>
            <XStack justifyContent="space-between" alignItems="center" gap={12}>
              <YStack gap={2} flexShrink={1}>
                <Body strong>{d.name}</Body>
                <Caption>
                  {d.relation} · <Num scale="small">{d.age}</Num> tuổi
                </Caption>
              </YStack>
              <Pill tint={d.status === 'phuHop' ? 'stable' : d.status === 'khongPhuHop' ? 'danger' : 'neutral'}>
                {donorStatus[d.status]}
              </Pill>
            </XStack>
            <Field label="Nhóm máu">
              <Body>
                {d.bloodGroup} · người nhận{' '}
                <Text
                  color={
                    d.bloodGroup.replace(/[+-]/, '') !== patient.bloodGroup.replace(/[+-]/, '') ? '$caution' : '$ink'
                  }
                >
                  {patient.bloodGroup}
                </Text>
              </Body>
            </Field>
            {total > 0 && (
              <YStack gap={4}>
                <XStack alignItems="baseline" gap={8}>
                  <Caption>Bilan người hiến</Caption>
                  <Num scale="small">
                    {d.stepsDone.length}/{total}
                  </Num>
                </XStack>
                {d.stepsLeft.length > 0 && (
                  <Body small color="$caution">
                    Còn: {d.stepsLeft.join(', ')}
                  </Body>
                )}
                {d.stepsDone.length > 0 && (
                  <Disclosure label={`Đã xong (${d.stepsDone.length})`}>
                    <Caption>{d.stepsDone.join(', ')}</Caption>
                  </Disclosure>
                )}
              </YStack>
            )}
          </>
        )}
      </Surface>
    </YStack>
  )
}

function WaitlistPanel({ patient, act }: { patient: Patient; act: (fn: () => Promise<unknown>) => Promise<void> }) {
  const [adding, setAdding] = useState(false)
  const [kind, setKind] = useState('')
  const [note, setNote] = useState('')
  const open = patient.complications.filter((c) => !c.resolved)
  const resolved = patient.complications.filter((c) => c.resolved)
  const canEdit = can(useMe(), 'record:edit', patient)
  return (
    <YStack gap={12}>
      <SectionHead
        title={patient.transplantedAt ? 'Biến chứng sau ghép' : 'Biến chứng trong thời gian chờ ghép'}
        icon={ShieldAlert}
        tint="orange"
        count={open.length || undefined}
        action={
          canEdit &&
          !adding && (
            <Btn tone="quiet" size="sm" onPress={() => setAdding(true)}>
              Ghi nhận
            </Btn>
          )
        }
      />
      <Surface overflow="hidden">
        {open.length === 0 ? (
          patient.transplantedAt ? (
            <EmptyState
              compact
              title="Không có biến chứng đang theo dõi"
              body="Ghi thải ghép, nhiễm CMV, hẹp đường mật, tác dụng phụ thuốc ức chế miễn dịch."
            />
          ) : (
            <Body small muted padding={14}>
              Không có biến chứng đang theo dõi
            </Body>
          )
        ) : (
          open.map((c, i) => (
            <XStack
              key={c.id}
              padding={14}
              gap={12}
              alignItems="center"
              borderTopWidth={i ? 1 : 0}
              borderColor="$line"
              flexWrap="wrap"
            >
              <YStack flex={1} minWidth={200} gap={2}>
                <Body strong color="$caution">
                  {c.kind}
                </Body>
                <Body small>{c.note}</Body>
                <Caption>Từ {fmt.date(c.at)}</Caption>
              </YStack>
              {canEdit && (
                <Btn tone="secondary" size="sm" onPress={() => act(() => api.resolveComplication(patient.id, c.id))}>
                  Đã ổn
                </Btn>
              )}
            </XStack>
          ))
        )}
      </Surface>
      {adding && (
        <Surface padding={16} gap={12}>
          <TextField
            label="Biến chứng"
            value={kind}
            onChangeText={setKind}
            placeholder="Ví dụ: Nhiễm trùng dịch báng"
          />
          <TextField label="Diễn tiến, xử trí" value={note} onChangeText={setNote} multiline />
          <XStack gap={8}>
            <Btn
              tone="secondary"
              size="sm"
              disabled={!kind.trim()}
              onPress={() =>
                act(async () => {
                  await api.addComplication(patient.id, { kind: kind.trim(), note: note.trim() })
                  setKind('')
                  setNote('')
                  setAdding(false)
                })
              }
            >
              Lưu biến chứng
            </Btn>
            <Btn tone="quiet" size="sm" onPress={() => setAdding(false)}>
              Hủy
            </Btn>
          </XStack>
        </Surface>
      )}
      {resolved.length > 0 && (
        <Disclosure label={`Đã ổn (${resolved.length})`}>
          <Surface overflow="hidden">
            {resolved.map((c, i) => (
              <YStack
                key={c.id}
                paddingHorizontal={14}
                paddingVertical={10}
                gap={2}
                borderTopWidth={i ? 1 : 0}
                borderColor="$line"
              >
                <Body small>{c.kind}</Body>
                {/* `at` is the onset date; the model has no resolution date. */}
                <Caption>Từ {fmt.date(c.at)}</Caption>
              </YStack>
            ))}
          </Surface>
        </Disclosure>
      )}
    </YStack>
  )
}
