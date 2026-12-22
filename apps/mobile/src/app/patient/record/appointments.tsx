import { type Appointment, api, fmt, type VisitKind, visitKindLabel } from '@liver-care/core'
import {
  Btn,
  Caption,
  Chip,
  Disclosure,
  EmptyState,
  elevation,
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
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { ApptRow } from '@/lib/ApptRow'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { useCan, usePid } from '@/lib/session'

type Row = Awaited<ReturnType<typeof api.appointments>>[number]

const bookable: VisitKind[] = ['taiKham', 'tuVanGhep', 'xetNghiem']
const slots = ['08:00', '09:30', '10:30', '14:00', '15:30']

/** Next 7 working days (Sunday skipped). */
function nextDays() {
  const out: Date[] = []
  for (let i = 1; out.length < 7; i++) {
    const d = new Date(Date.now() + i * 86400_000)
    if (d.getDay() !== 0) out.push(d)
  }
  return out
}

function Booking({
  patientId,
  onBook,
}: {
  patientId: string
  onBook: (a: Omit<Appointment, 'id' | 'status'>) => void
}) {
  const days = nextDays()
  const [kind, setKind] = useState<VisitKind>('taiKham')
  const [mode, setMode] = useState<Appointment['mode']>('trucTiep')
  const [day, setDay] = useState<number>()
  const [slot, setSlot] = useState<string>()
  const [reason, setReason] = useState('')
  const ready = day !== undefined && slot

  const submit = () => {
    if (day === undefined || !slot) return
    const d = new Date(days[day])
    const [h, m] = slot.split(':').map(Number)
    d.setHours(h, m, 0, 0)
    onBook({ patientId, at: d.toISOString(), kind, mode, reason: reason.trim() || undefined })
  }

  return (
    <Surface padding={16} gap={18}>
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
            { value: 'video', label: 'Gọi video' },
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
          {days.map((d, i) => (
            <Chip key={d.toISOString()} selected={day === i} onPress={() => setDay(i)}>
              {fmt.day(d.toISOString())}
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
      />
      <Btn disabled={!ready} onPress={submit}>
        Gửi yêu cầu đặt lịch
      </Btn>
      <Caption>Khoa xác nhận trong giờ hành chính. Bạn sẽ thấy trạng thái ngay trong danh sách.</Caption>
    </Surface>
  )
}

export default function Appointments() {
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
    <Page>
      <ScreenHeader
        back="Hồ sơ"
        title="Lịch hẹn"
        description="Tái khám tại khoa hoặc khám trực tuyến qua video"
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
      {opt.error && <Notice text={`${opt.error} Yêu cầu đặt lịch chưa được gửi.`} onClose={opt.clearError} />}

      {canRequest && booking && (
        <YStack gap={8}>
          <XStack justifyContent="space-between" alignItems="center">
            <Heading>Đặt lịch mới</Heading>
            <Btn tone="quiet" size="sm" marginRight={-12} onPress={() => setBooking(false)}>
              Hủy
            </Btn>
          </XStack>
          <Booking patientId={pid} onBook={book} />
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
        <YStack
          borderWidth={1}
          borderColor="$line"
          borderRadius={22}
          boxShadow={elevation.card}
          overflow="hidden"
          backgroundColor="$surface"
        >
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
        </YStack>
      </YStack>

      {past.length > 0 && (
        <Disclosure label={`Xem lịch đã qua (${past.length})`}>
          <YStack
            borderWidth={1}
            borderColor="$line"
            borderRadius={22}
            boxShadow={elevation.card}
            overflow="hidden"
            backgroundColor="$surface"
          >
            {past.map((a, i) => (
              <ApptRow key={a.id} a={a} first={i === 0} />
            ))}
          </YStack>
        </Disclosure>
      )}
    </Page>
  )
}
