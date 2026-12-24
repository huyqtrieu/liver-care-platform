import type { MyRecords } from '@liver-care/contracts'
import {
  type Appointment,
  api,
  appointmentWriteError,
  caregiverCanCancel,
  caregiverJoinButton,
  type VisitKind,
  visitKindLabel,
  vnDateKey,
  vnDayLabel,
  vnInstant,
} from '@liver-care/core'
import {
  Btn,
  Caption,
  Chip,
  Disclosure,
  EmptyState,
  Heading,
  Notice,
  Num,
  Segmented,
  SkeletonList,
  Surface,
  TextField,
  useOptimistic,
  useQuery,
} from '@liver-care/ui'
import { useEffect, useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { ApptRow } from '@/lib/ApptRow'
import { bookAppointment, patientAppointments, transitionAppointment } from '@/lib/api/appointments'
import { me as fetchMe } from '@/lib/api/auth'
import { ApiError, serverClockOffset } from '@/lib/api/client'
import { REAL_API } from '@/lib/api/mode'
import { myRecords } from '@/lib/api/records'
import { type ApiRow, asRow, loadFailed } from '@/lib/caregiverAppointments'
import { Page } from '@/lib/Page'
import { ReminderNotice } from '@/lib/ReminderNotice'
import { syncReminders } from '@/lib/reminders'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { useCan, usePid } from '@/lib/session'
import { useOnReturn } from '@/lib/useOnReturn'

type Row = Awaited<ReturnType<typeof api.appointments>>[number]

const bookable: VisitKind[] = ['taiKham', 'tuVanGhep', 'xetNghiem']
const slots = ['08:00', '09:30', '10:30', '14:00', '15:30']

/** Next 7 working days in Vietnam (Sunday skipped), as `YYYY-MM-DD` (D-17). */
function nextDays() {
  const out: string[] = []
  for (let i = 1; out.length < 7; i++) {
    const key = vnDateKey(Date.now() + i * 86400_000)
    if (new Date(`${key}T00:00:00Z`).getUTCDay() !== 0) out.push(key)
  }
  return out
}

function Booking({
  patientId,
  video,
  onBook,
}: {
  patientId: string
  /** Offered only when the server says so: a video visit nobody can join must not be booked (HZ-63). */
  video: boolean
  onBook: (a: Omit<Appointment, 'id' | 'status'>) => void
}) {
  const days = nextDays()
  const [kind, setKind] = useState<VisitKind>('taiKham')
  const [mode, setMode] = useState<Appointment['mode']>('trucTiep')
  // The date itself, not its place in the list: a form left open past midnight must not book the next day.
  const [day, setDay] = useState<string>()
  const [slot, setSlot] = useState<string>()
  const [reason, setReason] = useState('')
  const ready = day !== undefined && days.includes(day) && slot

  const submit = () => {
    if (!ready) return
    // The slot is Vietnam time whatever the device zone (D-17).
    onBook({ patientId, at: vnInstant(day, slot), kind, mode, reason: reason.trim() || undefined })
  }

  return (
    <Surface padding={16} gap={16}>
      <YStack gap={8}>
        <Caption>Loại lịch hẹn</Caption>
        <XStack flexWrap="wrap" gap={8}>
          {bookable.map((k) => (
            <Chip key={k} selected={kind === k} onPress={() => setKind(k)}>
              {visitKindLabel[k]}
            </Chip>
          ))}
        </XStack>
      </YStack>
      <YStack gap={8}>
        <Caption>Hình thức</Caption>
        <Segmented
          label="Hình thức khám"
          options={[
            { value: 'trucTiep', label: 'Đến khoa' },
            ...(video ? [{ value: 'video' as const, label: 'Gọi video' }] : []),
          ]}
          value={mode}
          onChange={setMode}
        />
        {mode === 'video' && (
          <Caption>Lấy máu, siêu âm vẫn cần đến khoa. Gọi video phù hợp để xem kết quả, chỉnh thuốc, tư vấn.</Caption>
        )}
      </YStack>
      <YStack gap={8}>
        <Caption>Ngày</Caption>
        <XStack flexWrap="wrap" gap={8}>
          {days.map((d) => (
            <Chip key={d} selected={day === d} onPress={() => setDay(d)}>
              {d === vnDateKey(Date.now() + 86400_000) ? 'Ngày mai' : vnDayLabel(d)}
            </Chip>
          ))}
        </XStack>
      </YStack>
      {day !== undefined && (
        <YStack gap={8}>
          <Caption>Giờ</Caption>
          <XStack flexWrap="wrap" gap={8}>
            {slots.map((s) => (
              <Chip key={s} selected={slot === s} onPress={() => setSlot(s)}>
                {s}
              </Chip>
            ))}
          </XStack>
        </YStack>
      )}
      <TextField
        label="Lý do (không bắt buộc)"
        value={reason}
        onChangeText={setReason}
        placeholder="Ví dụ: muốn hỏi kết quả siêu âm tuần trước"
        maxLength={500}
      />
      <Btn disabled={!ready} onPress={submit}>
        Gửi yêu cầu đặt lịch
      </Btn>
      <Caption>Khoa xác nhận trong giờ hành chính. Bạn sẽ thấy trạng thái ngay trong danh sách.</Caption>
    </Surface>
  )
}

export default function Appointments() {
  return REAL_API ? <RealAppointments /> : <MockAppointments />
}

function MockAppointments() {
  const pid = usePid()
  const q = useQuery(() => api.appointments(pid), [pid])
  const canRequest = useCan('appointment:request')
  const opt = useOptimistic(q.data, q.setData as (v: Row[]) => void)
  const [booking, setBooking] = useState(false)

  const upcoming =
    q.data?.filter(
      (a) => a.status !== 'huy' && a.status !== 'hoanTat' && new Date(a.at).getTime() > Date.now() - 3600_000,
    ) ?? []
  const past = q.data?.filter((a) => !upcoming.includes(a)) ?? []

  const book = (a: Omit<Appointment, 'id' | 'status'>) => {
    if (!q.data) return
    setBooking(false)
    const local = { ...a, id: `local-${Date.now()}`, status: 'choXacNhan' as const, patient: q.data[0]?.patient }
    opt.run(
      [...q.data, local as Row].sort((x, y) => x.at.localeCompare(y.at)),
      async () => {
        await api.bookAppointment(a)
        q.reload()
      },
    )
  }

  return (
    <Page onRefresh={q.refresh}>
      <ScreenHeader
        back="Hồ sơ"
        title="Lịch hẹn"
        // Booking is rare: a secondary header action, so the list's join button stays the one primary.
        action={
          canRequest &&
          !booking && (
            <Btn tone="secondary" size="sm" onPress={() => setBooking(true)}>
              Đặt lịch hẹn
            </Btn>
          )
        }
      />
      {q.error && <Notice text={q.error} onRetry={q.reload} />}
      {opt.error && <Notice text={`${opt.error} Yêu cầu đặt lịch chưa được gửi.`} onClose={opt.clearError} />}

      {canRequest && booking && (
        <YStack gap={8}>
          <XStack justifyContent="space-between" alignItems="center">
            <Heading>Đặt lịch mới</Heading>
            <Btn tone="quiet" size="sm" marginRight={-12} onPress={() => setBooking(false)}>
              Hủy
            </Btn>
          </XStack>
          <Booking patientId={pid} video onBook={book} />
        </YStack>
      )}

      <YStack gap={8}>
        <Heading>
          Sắp tới{' '}
          {q.data && (
            <Num fontSize="$4" color="$inkMuted">
              ({upcoming.length})
            </Num>
          )}
        </Heading>
        <Surface overflow="hidden">
          {!q.data ? (
            <SkeletonList rows={2} label="Đang tải lịch hẹn" />
          ) : !upcoming.length ? (
            <EmptyState
              title="Chưa có lịch hẹn sắp tới"
              body={
                canRequest
                  ? 'Đặt lịch tái khám hoặc khám trực tuyến. Khoa sẽ xác nhận giờ.'
                  : 'Lịch hẹn khoa đã xếp sẽ hiện ở đây.'
              }
              action={canRequest ? { label: 'Đặt lịch hẹn', onPress: () => setBooking(true) } : undefined}
            />
          ) : (
            upcoming.map((a, i) => <ApptRow key={a.id} a={a} first={i === 0} />)
          )}
        </Surface>
      </YStack>

      {past.length > 0 && (
        <Disclosure label={`Xem lịch đã qua (${past.length})`}>
          <Surface overflow="hidden">
            {past.map((a, i) => (
              <ApptRow key={a.id} a={a} first={i === 0} />
            ))}
          </Surface>
        </Disclosure>
      )}
    </Page>
  )
}

type Rec = MyRecords['data'][number]

/** Caregiver cancel (SRS 4.1a): the reason is optional for the family, asked once more before sending. */
function CancelAction({ busy, onCancel }: { busy: boolean; onCancel: (reason?: string) => void }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  if (!open)
    return (
      <Btn tone="quiet" size="sm" alignSelf="flex-start" marginLeft={-12} onPress={() => setOpen(true)}>
        Hủy lịch
      </Btn>
    )
  return (
    <YStack gap={8} marginTop={4}>
      <TextField label="Lý do hủy (không bắt buộc)" value={reason} onChangeText={setReason} maxLength={500} />
      <XStack gap={8} flexWrap="wrap">
        <Btn tone="danger" size="sm" disabled={busy} onPress={() => onCancel(reason.trim() || undefined)}>
          Xác nhận hủy lịch
        </Btn>
        <Btn tone="quiet" size="sm" onPress={() => setOpen(false)}>
          Không hủy
        </Btn>
      </XStack>
    </YStack>
  )
}

/**
 * M4-L9 (FR-602, FR-601, SRS 4.1a): the caregiver's appointments on the real API. Book → `choXacNhan`; cancel and
 * "Vào phòng" by server time (D-31); a `view` link sees the list and the room button, never book or cancel (FR-1504).
 */
function RealAppointments() {
  const records = useQuery(() => myRecords().catch(loadFailed), [])
  // The department confirms or cancels, and links change, while this screen stays mounted.
  useOnReturn(records.reload)
  const [chosen, setChosen] = useState<string>()
  const rec = records.data?.data.find((r) => r.patientId === chosen) ?? records.data?.data[0]
  // Keyed: rows, cancel buttons and messages of one child never stay on screen under another.
  return <RecordAppointments key={rec?.patientId} records={records} rec={rec} onChoose={setChosen} />
}

function RecordAppointments({
  records,
  rec,
  onChoose,
}: {
  records: ReturnType<typeof useQuery<MyRecords>>
  rec?: Rec
  onChoose: (patientId: string) => void
}) {
  const q = useQuery(
    async () => (rec ? (await patientAppointments(rec.patientId).catch(loadFailed)).data.map(asRow) : []),
    [rec?.patientId],
  )
  useOnReturn(q.reload)
  const me = useQuery(() => fetchMe().catch(loadFailed), [])
  useOnReturn(me.reload)
  const [now, setNow] = useState(Date.now())
  // The join window and the cancel deadline move with the clock, not only with a reload.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])
  const [booking, setBooking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ text: string; tone: 'danger' | 'info' }>()
  const offset = serverClockOffset()
  const serverNow = now + (offset ?? 0)
  const full = rec?.level === 'full'

  const write = async (request: () => Promise<unknown>, done: string) => {
    setBusy(true)
    setNotice(undefined)
    try {
      await request()
      setNotice({ text: done, tone: 'info' })
      q.reload()
      void syncReminders()
    } catch (e) {
      const w = appointmentWriteError(e instanceof ApiError ? { status: e.status || undefined, code: e.code } : {})
      setNotice({ text: w.text, tone: 'danger' })
      if (w.reload) q.reload()
    } finally {
      setBusy(false)
    }
  }

  const book = (a: Omit<Appointment, 'id' | 'status'>) => {
    setBooking(false)
    void write(
      () => bookAppointment({ patientId: a.patientId, at: a.at, kind: a.kind, mode: a.mode, reason: a.reason }),
      'Đã gửi yêu cầu đặt lịch. Lịch chờ khoa xác nhận.',
    )
  }

  const row = (a: ApiRow, i: number) => (
    <ApptRow
      key={a.id}
      a={a}
      first={i === 0}
      vn={{ now: serverNow }}
      join={caregiverJoinButton(a, offset, now)}
      actions={
        <>
          {a.status === 'huy' && (
            <Caption>{a.cancelReason ? `Lý do hủy: ${a.cancelReason}` : 'Hủy không kèm lý do.'}</Caption>
          )}
          {rec && caregiverCanCancel(a, rec.level, offset, now) && (
            <CancelAction
              busy={busy}
              onCancel={(reason) =>
                void write(
                  () => transitionAppointment(a.id, { to: 'huy', version: a.version, reason }),
                  'Đã hủy lịch hẹn.',
                )
              }
            />
          )}
        </>
      }
    />
  )

  const rows = q.data ?? []
  const upcoming = rows.filter(
    (a) => a.status !== 'huy' && a.status !== 'hoanTat' && Date.parse(a.at) > serverNow - 3600_000,
  )
  const past = rows.filter((a) => !upcoming.includes(a))
  const error = records.error ?? q.error

  return (
    <Page onRefresh={() => Promise.all([records.refresh(), q.refresh()])}>
      <ScreenHeader
        back="Hồ sơ"
        title="Lịch hẹn"
        action={
          full &&
          !booking && (
            <Btn tone="secondary" size="sm" onPress={() => setBooking(true)}>
              Đặt lịch hẹn
            </Btn>
          )
        }
      />
      {error && (
        <Notice
          text={error}
          onRetry={() => {
            records.reload()
            q.reload()
          }}
        />
      )}
      {notice && <Notice tone={notice.tone} text={notice.text} onClose={() => setNotice(undefined)} />}

      {(records.data?.data.length ?? 0) > 1 && (
        <XStack flexWrap="wrap" gap={8}>
          {records.data?.data.map((r) => (
            <Chip key={r.patientId} selected={r.patientId === rec?.patientId} onPress={() => onChoose(r.patientId)}>
              {r.name}
            </Chip>
          ))}
        </XStack>
      )}
      <ReminderNotice />
      {rec && !full && (
        <Caption>Bạn có quyền chỉ xem hồ sơ này: không đặt hay hủy lịch, vẫn vào được phòng khám video.</Caption>
      )}

      {rec && full && booking && (
        <YStack gap={8}>
          <XStack justifyContent="space-between" alignItems="center">
            <Heading>Đặt lịch mới</Heading>
            <Btn tone="quiet" size="sm" marginRight={-12} onPress={() => setBooking(false)}>
              Hủy
            </Btn>
          </XStack>
          <Booking patientId={rec.patientId} video={!!me.data?.videoEnabled} onBook={book} />
        </YStack>
      )}

      <YStack gap={8}>
        <Heading>
          Sắp tới{' '}
          {q.data && (
            <Num fontSize="$4" color="$inkMuted">
              ({upcoming.length})
            </Num>
          )}
        </Heading>
        <Surface overflow="hidden">
          {!records.data || !q.data ? (
            error ? (
              <EmptyState title="Chưa xem được lịch hẹn" body="Bấm Thử lại, hoặc gọi khoa nếu cần biết giờ hẹn." />
            ) : (
              <SkeletonList rows={2} label="Đang tải lịch hẹn" />
            )
          ) : !rec ? (
            <EmptyState title="Chưa có hồ sơ nào" body="Tài khoản chưa được liên kết với hồ sơ người bệnh nào." />
          ) : !upcoming.length ? (
            <EmptyState
              title="Chưa có lịch hẹn sắp tới"
              body={
                full
                  ? 'Đặt lịch tái khám hoặc khám trực tuyến. Khoa sẽ xác nhận giờ.'
                  : 'Lịch hẹn khoa đã xếp sẽ hiện ở đây.'
              }
              action={full ? { label: 'Đặt lịch hẹn', onPress: () => setBooking(true) } : undefined}
            />
          ) : (
            upcoming.map(row)
          )}
        </Surface>
      </YStack>

      {past.length > 0 && (
        <Disclosure label={`Xem lịch đã qua và đã hủy (${past.length})`}>
          <Surface overflow="hidden">{past.map(row)}</Surface>
        </Disclosure>
      )}
    </Page>
  )
}
