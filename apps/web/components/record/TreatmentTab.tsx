'use client'

import { api, can, canJoin, fmt, type Medication, type Patient, type VisitKind, visitKindLabel } from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  Chip,
  Disclosure,
  EmptyState,
  FieldLabel,
  Notice,
  Num,
  SectionHead,
  Segmented,
  SkeletonList,
  Pill as StatusPill,
  Surface,
  TextField,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { Video } from 'lucide-react-native'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { REAL_AUTH } from '@/lib/mode'
import { ApptWhen } from '../ApptWhen'
import { RealFollowUp } from './RealFollowUp'

export function TreatmentTab({ patient }: { patient: Patient }) {
  return (
    <XStack gap={16} flexDirection={{ default: 'column', lg: 'row' }} alignItems="flex-start">
      <YStack flex={{ default: 'none', lg: 3 }} gap={12} width="100%">
        <Prescription patient={patient} />
      </YStack>
      <YStack flex={{ default: 'none', lg: 2 }} gap={12} width="100%" minWidth={300}>
        <FollowUp patient={patient} />
        {REAL_AUTH && <RealFollowUp />}
      </YStack>
    </XStack>
  )
}

const parseTimes = (s: string) =>
  s
    .split(/[,\s]+/)
    .map((t) => t.trim())
    .filter((t) => /^\d{1,2}:\d{2}$/.test(t))
    .map((t) => t.padStart(5, '0'))

function Prescription({ patient }: { patient: Patient }) {
  const q = useQuery(() => api.medHistory(patient.id), [patient.id])
  const [editing, setEditing] = useState<string | 'new'>()
  const [stopping, setStopping] = useState<string>()
  const [error, setError] = useState<string>()
  const canPrescribe = can(useMe(), 'med:prescribe', patient)
  const active = q.data?.filter((m) => !m.stoppedAt) ?? []
  const stopped = q.data?.filter((m) => m.stoppedAt) ?? []

  async function act(fn: () => Promise<unknown>) {
    setError(undefined)
    try {
      await fn()
      setEditing(undefined)
      setStopping(undefined)
      q.reload()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <>
      <SectionHead
        title="Đơn thuốc đang dùng"
        action={
          canPrescribe && editing !== 'new' && !(q.data && active.length === 0) ? (
            <Btn size="sm" onPress={() => setEditing('new')}>
              Kê thêm thuốc
            </Btn>
          ) : null
        }
      />
      {error && <Notice text={error} onClose={() => setError(undefined)} />}
      {editing === 'new' && (
        <MedForm
          onCancel={() => setEditing(undefined)}
          onSave={(m) => act(() => api.addMed({ ...m, patientId: patient.id }))}
          submitLabel="Kê thuốc"
        />
      )}
      <Surface overflow="hidden">
        {q.loading && !q.data ? (
          <SkeletonList rows={3} />
        ) : active.length === 0 ? (
          <EmptyState
            title="Chưa kê thuốc"
            body="Thuốc kê ở đây sẽ hiện trong lịch uống thuốc của người bệnh trên app."
            action={canPrescribe ? { label: 'Kê thuốc đầu tiên', onPress: () => setEditing('new') } : undefined}
          />
        ) : (
          active.map((m, i) => (
            <YStack
              key={m.id}
              paddingVertical={10}
              paddingHorizontal={14}
              gap={6}
              borderTopWidth={i ? 1 : 0}
              borderColor="$line"
            >
              {editing === m.id ? (
                <MedForm
                  initial={m}
                  lockName
                  onCancel={() => setEditing(undefined)}
                  onSave={(v) => act(() => api.changeMed(m.id, v))}
                  submitLabel="Lưu thay đổi liều"
                />
              ) : (
                <XStack gap={16} alignItems="center" flexWrap="wrap">
                  <YStack flex={1} minWidth={200} gap={2}>
                    <Body strong>{m.name}</Body>
                    {(m.note || m.startedAt) && (
                      <Caption>
                        {[m.note, m.startedAt && `Từ ${fmt.date(m.startedAt)}`].filter(Boolean).join(' · ')}
                      </Caption>
                    )}
                  </YStack>
                  <YStack width={160} gap={2}>
                    <Num fontWeight="600">{m.dose}</Num>
                    <Num scale="small" tone="muted">
                      {m.times.join(' · ')}
                    </Num>
                  </YStack>
                  {canPrescribe && stopping !== m.id && (
                    <XStack gap={4}>
                      <Btn tone="quiet" size="sm" onPress={() => setEditing(m.id)}>
                        Đổi liều
                      </Btn>
                      <Btn tone="quiet" size="sm" color="$inkMuted" onPress={() => setStopping(m.id)}>
                        Ngừng
                      </Btn>
                    </XStack>
                  )}
                  {/* Stopping reaches the family's app at once and has no undo, so it asks first. */}
                  {canPrescribe && stopping === m.id && (
                    <XStack
                      gap={8}
                      alignItems="center"
                      flexWrap="wrap"
                      flexShrink={1}
                      role="group"
                      aria-label={`Ngừng ${m.name}`}
                    >
                      <Caption color="$ink">App người bệnh sẽ thôi nhắc thuốc này</Caption>
                      <Btn tone="danger" size="sm" onPress={() => act(() => api.stopMed(m.id))}>
                        Ngừng thuốc
                      </Btn>
                      <Btn tone="quiet" size="sm" onPress={() => setStopping(undefined)}>
                        Thôi
                      </Btn>
                    </XStack>
                  )}
                </XStack>
              )}
            </YStack>
          ))
        )}
      </Surface>
      {stopped.length > 0 && (
        <Disclosure label={`Thuốc đã ngừng hoặc đổi liều (${stopped.length})`}>
          <Surface overflow="hidden">
            {stopped.map((m, i) => (
              <XStack key={m.id} padding={12} gap={12} borderTopWidth={i ? 1 : 0} borderColor="$line" flexWrap="wrap">
                <YStack flex={1} gap={2}>
                  <Body small color="$inkMuted">
                    {m.name}
                  </Body>
                  <Num scale="small" tone="muted">
                    {m.dose} · {m.times.join(' · ')}
                  </Num>
                </YStack>
                <Caption>
                  {m.startedAt ? fmt.date(m.startedAt) : '?'} đến {fmt.date(m.stoppedAt!)}
                </Caption>
              </XStack>
            ))}
          </Surface>
        </Disclosure>
      )}
    </>
  )
}

function MedForm({
  initial,
  lockName,
  onSave,
  onCancel,
  submitLabel,
}: {
  initial?: Medication
  lockName?: boolean
  onSave: (m: { name: string; dose: string; times: string[]; note?: string }) => void
  onCancel: () => void
  submitLabel: string
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [dose, setDose] = useState(initial?.dose ?? '')
  const [times, setTimes] = useState(initial?.times.join(', ') ?? '08:00')
  const [note, setNote] = useState(initial?.note ?? '')
  const parsed = parseTimes(times)
  const valid = name.trim() && dose.trim() && parsed.length > 0
  return (
    <Surface padding={16} gap={12} borderColor="$brand">
      {lockName ? (
        <Body strong>{name}</Body>
      ) : (
        <TextField
          label="Tên thuốc, hàm lượng"
          value={name}
          onChangeText={setName}
          placeholder="Ví dụ: Spironolactone 25 mg"
        />
      )}
      <XStack gap={12} flexWrap="wrap">
        <TextField label="Liều mỗi lần" value={dose} onChangeText={setDose} width={180} placeholder="1 viên" />
        <TextField
          label="Giờ uống"
          value={times}
          onChangeText={setTimes}
          width={220}
          hint="Cách nhau bằng dấu phẩy, ví dụ 07:00, 19:00"
          error={times && !parsed.length ? 'Nhập giờ dạng 07:00' : undefined}
        />
      </XStack>
      <TextField
        label="Hướng dẫn cho người bệnh, người nhà"
        value={note}
        onChangeText={setNote}
        placeholder="Ví dụ: uống sau ăn"
      />
      <XStack gap={8}>
        <Btn
          size="sm"
          disabled={!valid}
          onPress={() =>
            onSave({ name: name.trim(), dose: dose.trim(), times: parsed, note: note.trim() || undefined })
          }
        >
          {submitLabel}
        </Btn>
        <Btn tone="quiet" size="sm" onPress={onCancel}>
          Hủy
        </Btn>
      </XStack>
    </Surface>
  )
}

const weekday = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

const nextDays = Array.from({ length: 14 }, (_, i) => {
  const d = new Date()
  d.setDate(d.getDate() + i + 1)
  d.setHours(0, 0, 0, 0)
  return d
})

function FollowUp({ patient }: { patient: Patient }) {
  const q = useQuery(() => api.appointments(patient.id), [patient.id])
  const router = useRouter()
  const [adding, setAdding] = useState(false)
  const [kind, setKind] = useState<VisitKind>('taiKham')
  const [mode, setMode] = useState<'trucTiep' | 'video'>('trucTiep')
  const [day, setDay] = useState(nextDays[6].toISOString())
  const [time, setTime] = useState('08:00')
  const [error, setError] = useState<string>()
  const me = useMe()
  const canBook = can(me, 'appointment:manage', patient)
  // Today's unfinished visits stay (marked 'Quá giờ' once past) instead of vanishing an hour after the slot.
  const upcoming =
    q.data?.filter(
      (a) =>
        a.status !== 'huy' &&
        a.status !== 'hoanTat' &&
        (fmt.todayKey(new Date(a.at)) >= fmt.todayKey() || a.at >= new Date(Date.now() - 3600_000).toISOString()),
    ) ?? []

  async function book() {
    const [h, m] = time.split(':').map(Number)
    const at = new Date(day)
    at.setHours(h, m)
    try {
      await api.bookAppointment({
        patientId: patient.id,
        at: at.toISOString(),
        kind,
        mode,
        with: me?.name,
      })
      setAdding(false)
      q.reload()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <>
      <SectionHead
        title="Lịch tái khám, tư vấn"
        action={
          canBook && !adding && !(q.data && upcoming.length === 0) ? (
            <Btn tone="secondary" size="sm" onPress={() => setAdding(true)}>
              Hẹn lịch
            </Btn>
          ) : null
        }
      />
      {error && <Notice text={error} onClose={() => setError(undefined)} />}
      {adding && (
        <Surface padding={16} gap={12} borderColor="$brand">
          <Segmented
            label="Loại hẹn"
            options={(['taiKham', 'tuVanGhep', 'bilan', 'xetNghiem'] as VisitKind[]).map((k) => ({
              value: k,
              label: visitKindLabel[k],
            }))}
            value={kind}
            onChange={setKind}
          />
          <Segmented
            label="Hình thức"
            options={[
              { value: 'trucTiep', label: 'Tại khoa' },
              { value: 'video', label: 'Gọi video' },
            ]}
            value={mode}
            onChange={setMode}
          />
          <YStack gap={6}>
            <FieldLabel>Ngày</FieldLabel>
            <XStack gap={6} flexWrap="wrap">
              {nextDays.map((d) => (
                <Chip
                  key={d.toISOString()}
                  role="radio"
                  selected={d.toISOString() === day}
                  onPress={() => setDay(d.toISOString())}
                >
                  {`${weekday[d.getDay()]} ${fmt.date(d.toISOString()).slice(0, 5)}`}
                </Chip>
              ))}
            </XStack>
          </YStack>
          <TextField
            label="Giờ"
            value={time}
            onChangeText={setTime}
            width={120}
            error={/^\d{2}:\d{2}$/.test(time) ? undefined : 'Dạng 08:00'}
          />
          <XStack gap={8}>
            <Btn size="sm" onPress={book} disabled={!/^\d{2}:\d{2}$/.test(time)}>
              Đặt lịch và gửi thông báo
            </Btn>
            <Btn tone="quiet" size="sm" onPress={() => setAdding(false)}>
              Hủy
            </Btn>
          </XStack>
        </Surface>
      )}
      <Surface overflow="hidden">
        {q.loading && !q.data ? (
          <SkeletonList rows={2} />
        ) : upcoming.length === 0 ? (
          <EmptyState
            compact
            title="Chưa có lịch hẹn"
            body="Đặt lịch tái khám hoặc tư vấn video. Người bệnh hoặc người nhà nhận thông báo trong app."
            action={adding || !canBook ? undefined : { label: 'Hẹn lịch', onPress: () => setAdding(true) }}
          />
        ) : (
          upcoming.map((a, i) => (
            <XStack
              key={a.id}
              paddingVertical={10}
              paddingHorizontal={14}
              gap={12}
              alignItems="center"
              borderTopWidth={i ? 1 : 0}
              borderColor="$line"
            >
              <ApptWhen a={a} withDate />
              <YStack flex={1} minWidth={0} gap={2}>
                <Body strong>{visitKindLabel[a.kind]}</Body>
                {(a.reason || a.with) && <Caption>{[a.reason, a.with].filter(Boolean).join(' · ')}</Caption>}
                {a.status === 'choXacNhan' && <StatusPill tint="caution">Chờ xác nhận</StatusPill>}
                {a.status === 'daXacNhan' && !canJoin(a) && new Date(a.at).getTime() < Date.now() && (
                  <StatusPill tint="caution">Quá giờ</StatusPill>
                )}
              </YStack>
              {a.mode === 'video' && canJoin(a) && (
                <Btn
                  size="sm"
                  tone="secondary"
                  icon={Video}
                  onPress={() => router.push(`/doctor/appointments/${a.id}`)}
                >
                  Vào phòng khám video
                </Btn>
              )}
            </XStack>
          ))
        )}
      </Surface>
    </>
  )
}
