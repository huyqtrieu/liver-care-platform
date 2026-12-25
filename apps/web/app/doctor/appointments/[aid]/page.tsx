'use client'

import { api, canJoin, fmt, type LabKey, score, scoreKind, scoreSeries, visitKindLabel } from '@liver-care/core'
import {
  Btn,
  Caption,
  EmptyState,
  Field,
  Heading,
  Icon,
  LabTrend,
  Notice,
  Pill,
  ScoreValue,
  Skeleton,
  TextField,
  useQuery,
} from '@liver-care/ui'
import { ChevronLeft } from 'lucide-react-native'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { RealRoom } from '@/components/appointments/RealRoom'
import { IdleGuard } from '@/components/IdleGuard'
import { restore } from '@/lib/demoSession'
import { REAL_AUTH } from '@/lib/mode'

export default function CallPage() {
  const { aid } = useParams<{ aid: string }>()
  return REAL_AUTH ? <RealRoom aid={aid} /> : <MockRoom />
}

/**
 * [mock] Video consult room. Shows the doctor's own camera and the patient summary side by side.
 * shortcut: demo only, no media server — the remote side is a waiting state. Real sign-in uses the self-hosted video
 * platform (RealRoom, M4-L10).
 */
function MockRoom() {
  const { aid } = useParams<{ aid: string }>()
  const router = useRouter()
  // Full-screen room outside <Shell>, so it restores the session itself. api.appointment checks
  // video:join and team scope (the real guard); a missing session goes to sign-in and stays loading.
  const q = useQuery(async () => {
    if (!(await restore())) {
      router.replace(`/login?next=${encodeURIComponent(`/doctor/appointments/${aid}`)}`)
      return new Promise<never>(() => {})
    }
    return api.appointment(aid)
  }, [aid])
  const appt = q.data
  const video = useRef<HTMLVideoElement>(null)
  const [stream, setStream] = useState<MediaStream>()
  const [camError, setCamError] = useState<string>()
  const [mic, setMic] = useState(true)
  const [cam, setCam] = useState(true)
  const [note, setNote] = useState('')
  const [saveError, setSaveError] = useState<string>()

  useEffect(() => {
    let s: MediaStream | undefined
    navigator.mediaDevices
      ?.getUserMedia({ video: true, audio: true })
      .then((m) => {
        s = m
        setStream(m)
        if (video.current) video.current.srcObject = m
      })
      .catch(() =>
        setCamError(
          'Trình duyệt chưa cho phép dùng camera và micro. Bấm biểu tượng ổ khóa trên thanh địa chỉ để cho phép.',
        ),
      )
    return () => {
      for (const t of s?.getTracks() ?? []) t.stop()
    }
  }, [])

  useEffect(() => {
    for (const t of stream?.getAudioTracks() ?? []) t.enabled = mic
  }, [mic, stream])
  useEffect(() => {
    for (const t of stream?.getVideoTracks() ?? []) t.enabled = cam
  }, [cam, stream])

  async function hangUp() {
    setSaveError(undefined)
    if (appt) {
      // Stay in the room on failure so the typed note is not lost.
      try {
        if (note.trim())
          await api.addNote({ patientId: appt.patientId, kind: 'khamLamSang', text: `Khám video: ${note.trim()}` })
        await api.setAppointmentStatus(appt.id, 'hoanTat')
      } catch (e) {
        return setSaveError(`Chưa lưu được ghi chép: ${(e as Error).message}. Hãy thử lại.`)
      }
    }
    for (const t of stream?.getTracks() ?? []) t.stop()
    router.push('/doctor/appointments')
  }

  if (q.loading && !q.data) {
    return (
      <YStack padding={32} gap={16}>
        <Skeleton width={320} height={28} />
        <Skeleton height={420} borderRadius={8} />
      </YStack>
    )
  }
  if (q.error)
    return (
      <EmptyState
        title="Không mở được phòng khám"
        body={q.error}
        action={{ label: 'Về lịch hẹn', onPress: () => router.push('/doctor/appointments') }}
      />
    )
  if (!appt)
    return (
      <EmptyState
        title="Không tìm thấy lịch hẹn"
        body="Lịch hẹn có thể đã bị hủy."
        action={{ label: 'Về lịch hẹn', onPress: () => router.push('/doctor/appointments') }}
      />
    )

  const p = appt.patient
  const s = score(p)
  const adult = fmt.isAdult(p.dob)
  const keyLabs = (
    (scoreKind(p) === 'MELD'
      ? ['bilirubin', 'inr', 'creatinine', 'sodium', 'albumin']
      : ['bilirubin', 'inr', 'albumin']) as LabKey[]
  ).filter((k) => p.labs[k]?.length)
  const prev = scoreSeries(p).at(-2)
  const isToday = fmt.todayKey(new Date(appt.at)) === fmt.todayKey()

  return (
    <XStack minHeight="100vh" backgroundColor="#151B24" flexDirection={{ default: 'column', lg: 'row' }}>
      <YStack flex={{ default: 'none', lg: 1 }} minWidth={0} padding={{ default: 12, md: 24 }} gap={16}>
        <IdleGuard />
        {saveError && <Notice text={saveError} />}
        <XStack justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={12}>
          <YStack gap={4}>
            {/* Leaving does not end the visit: the unmount cleanup only stops the camera tracks */}
            <Link href="/doctor/appointments" style={{ textDecoration: 'none', alignSelf: 'flex-start' }}>
              <XStack gap={4} alignItems="center">
                <Icon as={ChevronLeft} size={14} color="#AEB6C2" />
                <Text fontFamily="$body" fontSize="$1" fontWeight="600" color="#AEB6C2">
                  Lịch hẹn
                </Text>
              </XStack>
            </Link>
            <Text fontFamily="$body" fontSize="$5" fontWeight="600" color="$surface">
              {visitKindLabel[appt.kind]} với{' '}
              {p.caregiver.relation === 'Bản thân' ? p.name : `${p.caregiver.relation} ${p.caregiver.name}`}
            </Text>
            <XStack gap={8} alignItems="center">
              <Text fontFamily="$body" fontSize="$2" color="#AEB6C2">
                Hẹn lúc {fmt.time(appt.at)}
                {isToday ? '' : ` ${fmt.date(appt.at)}`}
              </Text>
              {!canJoin(appt) && new Date(appt.at).getTime() < Date.now() && <Pill tint="caution">Quá giờ</Pill>}
            </XStack>
          </YStack>
        </XStack>

        {/* Remote participant: waiting state until a media server is wired in */}
        <YStack
          flex={1}
          minHeight={{ default: 320, md: 360 }}
          borderRadius={12}
          backgroundColor="#1F2733"
          alignItems="center"
          justifyContent="center"
          gap={8}
          position="relative"
          overflow="hidden"
        >
          <Text fontFamily="$body" fontSize="$4" color="$surface" textAlign="center">
            Đang chờ {p.caregiver.relation === 'Bản thân' ? 'người bệnh' : 'gia đình'} vào phòng
          </Text>
          <Text fontFamily="$body" fontSize="$2" color="#AEB6C2">
            App đã gửi thông báo cho số {p.caregiver.phone}
          </Text>
          <YStack
            position="absolute"
            right={16}
            bottom={16}
            // The permission message needs more room than a small preview gives it.
            width={camError ? 220 : { default: 128, md: 220 }}
            height={camError ? 'auto' : { default: 88, md: 150 }}
            borderRadius={8}
            overflow="hidden"
            backgroundColor="#0E131A"
            borderWidth={1}
            borderColor="#3A4556"
          >
            {camError ? (
              <Text fontFamily="$body" fontSize={12} color="#F3B3AD" padding={10}>
                {camError}
              </Text>
            ) : (
              <video
                ref={video}
                autoPlay
                muted
                playsInline
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  transform: 'scaleX(-1)',
                  opacity: cam ? 1 : 0,
                }}
                aria-label="Hình của bạn"
              />
            )}
          </YStack>
        </YStack>

        <XStack gap={12} justifyContent="center" alignItems="center" flexWrap="wrap">
          <Btn tone="secondary" onPress={() => setMic(!mic)} aria-pressed={!mic}>
            {mic ? 'Tắt micro' : 'Bật micro'}
          </Btn>
          <Btn tone="secondary" onPress={() => setCam(!cam)} aria-pressed={!cam}>
            {cam ? 'Tắt camera' : 'Bật camera'}
          </Btn>
          <Btn tone="danger" onPress={hangUp}>
            Kết thúc buổi khám
          </Btn>
        </XStack>
      </YStack>

      {/* What the doctor needs during the call, without leaving the room */}
      <YStack
        width={{ default: '100%', lg: 400 }}
        backgroundColor="$surface"
        padding={{ default: 16, md: 24 }}
        gap={20}
      >
        <YStack gap={4}>
          <Heading>{p.name}</Heading>
          <Caption>
            {fmt.age(p.dob)}, {p.diagnosis}
          </Caption>
        </YStack>
        {s && (
          <YStack gap={2}>
            <Caption>Điểm hiện tại</Caption>
            <ScoreValue size="large" kind={s.kind} value={s.value} delta={prev ? s.value - prev.value : undefined} />
          </YStack>
        )}
        {keyLabs.length > 0 && (
          <YStack gap={6}>
            <Caption>
              Xét nghiệm gần nhất,{' '}
              {fmt.date(
                keyLabs
                  .map((k) => p.labs[k]?.at(-1)?.at ?? '')
                  .sort()
                  .at(-1) ?? '',
              )}
            </Caption>
            {keyLabs.map((k) => (
              <LabTrend key={k} lab={k} points={p.labs[k] ?? []} height={24} adult={adult} />
            ))}
          </YStack>
        )}
        {appt.reason && <Field label="Lý do hẹn">{appt.reason}</Field>}
        <TextField
          label="Ghi chép buổi khám"
          hint="Lưu vào bệnh sử khi kết thúc buổi khám"
          value={note}
          onChangeText={setNote}
          multiline
        />
      </YStack>
    </XStack>
  )
}
