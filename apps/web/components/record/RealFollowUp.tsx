'use client'

import type { AppointmentMode, VisitKindValue } from '@liver-care/contracts'
import { appointmentWriteError, hasPerm, visitKindLabel, vnDateKey, vnInstant } from '@liver-care/core'
import {
  Btn,
  Caption,
  Chip,
  EmptyState,
  FieldLabel,
  Notice,
  SectionHead,
  Segmented,
  SkeletonList,
  Surface,
  TextField,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { createAppointment, patientAppointments } from '@/lib/client/appointments'
import { BffError } from '@/lib/client/fetch'
import { apiPatients } from '@/lib/client/patients'
import { AppointmentRow } from '../appointments/AppointmentRow'
import { SelectField } from './SelectField'

/**
 * Treatment-tab appointments on the real API (M4-L8; FR-601; GAP-35; HZ-66): a booking from the record is created
 * `choXacNhan` and confirmed by its own status change, never confirmed on creation. Times are Vietnam time. GAP-28
 * bridge: the record around it is still the mock patient, so the API record is picked explicitly.
 */
const KINDS: VisitKindValue[] = ['taiKham', 'tuVanGhep', 'bilan', 'xetNghiem']
const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const dayLabel = (key: string) =>
  `${WEEKDAY[new Date(`${key}T00:00:00Z`).getUTCDay()]} ${key.slice(8, 10)}/${key.slice(5, 7)}`

export function RealFollowUp() {
  const patients = useQuery(apiPatients, [])
  const [patientId, setPatientId] = useState<string>()

  return (
    <YStack gap={12}>
      <SectionHead title="Lịch hẹn trên hệ thống" />
      <Surface padding={16} gap={12}>
        <Caption>Hồ sơ trên màn này còn là dữ liệu mẫu. Chọn hồ sơ trên hệ thống để xem và đặt lịch hẹn thật.</Caption>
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
      </Surface>
      {patientId && <PatientAppointments key={patientId} patientId={patientId} />}
    </YStack>
  )
}

function PatientAppointments({ patientId }: { patientId: string }) {
  const me = useMe()
  const q = useQuery(
    () => patientAppointments(patientId).catch(() => Promise.reject(new Error('Không tải được lịch hẹn. Thử lại.'))),
    [patientId],
  )
  const days = Array.from({ length: 14 }, (_, i) => vnDateKey(Date.now() + (i + 1) * 86_400_000))
  const [adding, setAdding] = useState(false)
  const [kind, setKind] = useState<VisitKindValue>('taiKham')
  const [mode, setMode] = useState<AppointmentMode>('trucTiep')
  const [day, setDay] = useState(days[6])
  const [time, setTime] = useState('08:00')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ text: string; ok?: boolean }>()
  const canBook = hasPerm(me, 'appointment:manage')

  const book = async () => {
    setBusy(true)
    setNotice(undefined)
    try {
      await createAppointment({ patientId, at: vnInstant(day, time), kind, mode })
      setAdding(false)
      setNotice({ ok: true, text: 'Đã tạo lịch, đang chờ xác nhận. Bấm "Xác nhận" ở dòng lịch khi khoa đã sắp xếp.' })
      q.reload()
    } catch (e) {
      setNotice({ text: appointmentWriteError(e instanceof BffError ? e : {}).text })
    } finally {
      setBusy(false)
    }
  }

  return (
    <YStack gap={12}>
      <XStack gap={12} alignItems="center" justifyContent="space-between">
        <Caption>Mọi giờ hẹn là giờ Việt Nam</Caption>
        {canBook && !adding && (
          <Btn tone="secondary" size="sm" onPress={() => setAdding(true)}>
            Hẹn lịch
          </Btn>
        )}
      </XStack>
      {notice && (
        <Notice tone={notice.ok ? 'info' : 'danger'} text={notice.text} onClose={() => setNotice(undefined)} />
      )}
      {adding && (
        <Surface padding={16} gap={12} borderColor="$brand">
          <Segmented
            label="Loại hẹn"
            options={KINDS.map((k) => ({ value: k, label: visitKindLabel[k] }))}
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
            <XStack gap={6} flexWrap="wrap" role="radiogroup" aria-label="Ngày hẹn">
              {days.map((d) => (
                <Chip key={d} role="radio" selected={d === day} onPress={() => setDay(d)}>
                  {dayLabel(d)}
                </Chip>
              ))}
            </XStack>
          </YStack>
          <TextField
            label="Giờ (giờ Việt Nam)"
            value={time}
            onChangeText={setTime}
            width={160}
            error={TIME.test(time) ? undefined : 'Dạng 08:00'}
          />
          <XStack gap={8}>
            <Btn size="sm" onPress={book} disabled={busy || !TIME.test(time)}>
              Tạo lịch chờ xác nhận
            </Btn>
            <Btn tone="quiet" size="sm" disabled={busy} onPress={() => setAdding(false)}>
              Hủy
            </Btn>
          </XStack>
        </Surface>
      )}
      <Surface overflow="hidden">
        {q.loading && !q.data ? (
          <SkeletonList rows={2} label="Đang tải lịch hẹn" />
        ) : q.error && !q.data ? (
          <EmptyState
            compact
            title="Không tải được lịch hẹn"
            body={q.error}
            action={{ label: 'Tải lại', onPress: q.reload }}
          />
        ) : !q.data?.data.length ? (
          <EmptyState compact title="Chưa có lịch hẹn" body="Hồ sơ này chưa có lịch hẹn trên hệ thống." />
        ) : (
          q.data.data.map((a, i) => (
            <AppointmentRow
              key={a.id}
              a={a}
              border={i > 0}
              onChanged={(n) => {
                setNotice(n ? { text: n } : undefined)
                q.reload()
              }}
            />
          ))
        )}
      </Surface>
    </YStack>
  )
}
