'use client'

import {
  LiveKitRoom,
  RoomAudioRenderer,
  useConnectionState,
  useLocalParticipant,
  useParticipants,
  useTracks,
  VideoTrack,
} from '@livekit/components-react'
import type { AppointmentDetail, VideoToken } from '@liver-care/contracts'
import {
  allowedTransitions,
  appointmentStatusLabel,
  appointmentTimeVn,
  appointmentWriteError,
  contacts,
  grants,
  roomParticipant,
  VIDEO_CALLBACK_NOTE,
  VIDEO_E2EE_LABEL,
  videoDeniedMessage,
  videoWindow,
} from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  EmptyState,
  Heading,
  Icon,
  Notice,
  Pill,
  Skeleton,
  Surface,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { ConnectionState, ExternalE2EEKeyProvider, Room, Track } from 'livekit-client'
import { ChevronLeft, Video } from 'lucide-react-native'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { IdleGuard } from '@/components/IdleGuard'
import { appointmentDetail, transitionAppointment, videoToken } from '@/lib/client/appointments'
import { BffError, serverNow } from '@/lib/client/fetch'
import { restore } from '@/lib/demoSession'

/**
 * Video room on LiveKit (M4-L10; FR-1301, FR-1302; D-04, D-21, D-28, D-29, D-31, D-35, D-38; HZ-02, HZ-63, HZ-64):
 * header from `GET /v1/appointments/:id` (never from the token), token from the API through the BFF and kept in memory
 * only, people in the room with role and access basis, and the in-person/phone fallback on every failure. E2EE and its
 * label only when the response carries `e2ee` (M4-L13, D-15, D-18, D-28, HZ-65). Wording: proposal, pending PO + khoa.
 * Safety sign-off: khoa pending (gate before UAT M7).
 */
const DEVICE_KEY = 'lc_video_device'
const BACK = '/doctor/appointments'

// D-04: one id per browser profile, so this browser and another device of the same account do not kick each other.
const deviceId = () => {
  const known = localStorage.getItem(DEVICE_KEY)
  if (known) return known
  const id = crypto.randomUUID()
  localStorage.setItem(DEVICE_KEY, id)
  return id
}

const dmy = (isoDate: string) => isoDate.split('-').reverse().join('/')
const reasonDetails = (code?: string) => ({ details: code ? [{ path: 'reason', code }] : [] })

type Problem = { title: string; body: string }

/**
 * D-18 (ADR-018 proposal, OQ-029 open; LiveKit E2EE is experimental): shared room key, in memory only. The base64url
 * string goes in as a passphrase (PBKDF2), the form livekit-client recommends across SDKs, so the mobile room can match.
 */
const encryptedRoom = (key: string) => {
  const keyProvider = new ExternalE2EEKeyProvider()
  const worker = new Worker(new URL('livekit-client/e2ee-worker', import.meta.url))
  const room = new Room({ encryption: { keyProvider, worker } })
  const ready = keyProvider.setKey(key).then(() => room.setE2EEEnabled(true))
  const close = () => {
    void room.disconnect()
    worker.terminate()
  }
  return { room, ready, close }
}

export function RealRoom({ aid }: { aid: string }) {
  const router = useRouter()
  const me = useMe()
  const q = useQuery(async () => {
    if (!(await restore())) {
      router.replace(`/login?next=${encodeURIComponent(`${BACK}/${aid}`)}`)
      return new Promise<never>(() => {})
    }
    // Out of scope and missing look the same (404, D-07).
    return appointmentDetail(aid).catch((e) =>
      Promise.reject(
        new Error(
          e instanceof BffError && e.status === 404
            ? 'Không tìm thấy lịch hẹn, hoặc lịch không thuộc phạm vi của bạn.'
            : 'Không tải được lịch hẹn. Thử lại.',
        ),
      ),
    )
  }, [aid])
  const appt = q.data
  const [token, setToken] = useState<VideoToken>()
  const [problem, setProblem] = useState<Problem>()
  const [mediaError, setMediaError] = useState<string>()
  const [saveError, setSaveError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const leaving = useRef(false)
  // E2EE room from the response's `e2ee` (no client flag, D-15); LiveKitRoom connects only once the key is set.
  const [e2ee, setE2ee] = useState<{ room: Room; ready: boolean; token: VideoToken }>()
  useEffect(() => {
    setE2ee(undefined)
    if (!token?.e2ee) return
    const r = encryptedRoom(token.e2ee.key)
    let stale = false
    setE2ee({ room: r.room, ready: false, token })
    r.ready.then(
      () => !stale && setE2ee({ room: r.room, ready: true, token }),
      () => {
        if (stale) return
        setToken(undefined)
        setProblem({ title: 'Không bật được mã hóa cho phòng khám video', body: 'Bấm "Vào phòng" để thử lại.' })
      },
    )
    return () => {
      stale = true
      r.close()
    }
  }, [token])
  // Re-reads the window on the server clock while the page stays open (D-31).
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 15_000)
    return () => clearInterval(t)
  }, [])

  const join = async () => {
    setBusy(true)
    setProblem(undefined)
    setMediaError(undefined)
    leaving.current = false
    try {
      setToken(await videoToken(aid, { deviceId: deviceId() }))
    } catch (e) {
      // VIDEO_WINDOW_CLOSED / SCOPE_DENIED carry a reason; 404, 503 and a network failure get the generic text.
      setProblem(videoDeniedMessage(reasonDetails(e instanceof BffError ? e.reason : undefined)))
    } finally {
      setBusy(false)
    }
  }

  const dropped = (title: string) => () => {
    if (leaving.current) return
    setToken(undefined)
    setProblem({ title, body: 'Kết nối tới phòng khám video bị gián đoạn. Bấm "Vào phòng" để thử lại.' })
  }

  const leave = () => {
    leaving.current = true
    setToken(undefined)
    router.push(BACK)
  }

  const finish = async () => {
    if (!appt) return
    setBusy(true)
    setSaveError(undefined)
    try {
      await transitionAppointment(aid, { to: 'hoanTat', version: appt.version })
      leave()
    } catch (e) {
      const r = appointmentWriteError(e instanceof BffError ? e : {})
      setSaveError(r.text)
      // Stale version or gone: reload the appointment so the next press uses the current one.
      if (r.reload) q.reload()
    } finally {
      setBusy(false)
    }
  }

  if (q.loading && !appt)
    return (
      <YStack padding={32} gap={16}>
        <Skeleton width={320} height={28} />
        <Skeleton height={420} borderRadius={8} />
      </YStack>
    )
  if (!appt)
    return (
      <YStack padding={24} gap={16} maxWidth={720}>
        <EmptyState
          title="Không mở được phòng khám"
          body={q.error ?? 'Không tải được lịch hẹn.'}
          action={{ label: 'Về lịch hẹn', onPress: () => router.push(BACK) }}
        />
        <Fallback />
      </YStack>
    )

  const now = serverNow()
  // No server time yet → let the server answer VIDEO_WINDOW_CLOSED (D-31).
  const win = now === null ? ({ open: true } as const) : videoWindow({ ...appt, now })
  const closed = win.open ? undefined : videoDeniedMessage(reasonDetails(win.reason))
  // Same rule as the list (core state machine on the server clock); the server decides again.
  const canFinish = allowedTransitions({
    from: appt.status,
    perms: me?.status === 'active' ? grants[me.role] : [],
    isBooker: false,
    at: appt.at,
    now: now ?? Date.now(),
  }).includes('hoanTat')
  // An encrypted room mounts only once its key is set, so LiveKitRoom never starts on a room of its own first.
  const live = token && (!token.e2ee || (e2ee?.ready && e2ee.token === token)) ? token : undefined
  const finishBtn = canFinish && (
    <Btn tone="secondary" disabled={busy} onPress={finish}>
      Hoàn tất buổi khám
    </Btn>
  )

  return (
    <YStack minHeight="100vh" backgroundColor="#151B24" padding={{ default: 12, md: 24 }} gap={16}>
      <IdleGuard />
      <Header appt={appt} />
      {saveError && <Notice text={saveError} onClose={() => setSaveError(undefined)} />}
      {live ? (
        <LiveKitRoom
          serverUrl={live.url}
          token={live.token}
          room={e2ee?.room}
          connect
          audio
          video
          onError={dropped('Không kết nối được phòng khám video')}
          onEncryptionError={dropped('Lỗi mã hóa phòng khám video')}
          onDisconnected={dropped('Mất kết nối phòng khám video')}
          onMediaDeviceFailure={() =>
            setMediaError(
              'Trình duyệt chưa cho phép dùng camera hoặc micro. Bấm biểu tượng ổ khóa trên thanh địa chỉ để cho phép.',
            )
          }
          style={{ display: 'flex', flexDirection: 'column', gap: 16, flex: 1 }}
        >
          {mediaError && <Notice tone="caution" text={mediaError} />}
          {live.e2ee && (
            <XStack gap={10} alignItems="center" flexWrap="wrap">
              <Pill tint="stable">{VIDEO_E2EE_LABEL.title}</Pill>
              <Text fontFamily="$body" fontSize="$2" color="#AEB6C2">
                {VIDEO_E2EE_LABEL.body}
              </Text>
            </XStack>
          )}
          <Stage actions={finishBtn} onLeave={leave} />
          <RoomAudioRenderer />
        </LiveKitRoom>
      ) : (
        <Surface padding={24} gap={12} maxWidth={720}>
          {problem ? (
            <YStack gap={6}>
              <Heading>{problem.title}</Heading>
              <Body>{problem.body}</Body>
            </YStack>
          ) : closed ? (
            <YStack gap={6}>
              <Heading>{closed.title}</Heading>
              <Body>{closed.body}</Body>
            </YStack>
          ) : token ? (
            <Body>Đang bật mã hóa cho phòng khám video…</Body>
          ) : (
            <Body>Phòng khám video đang mở. Bấm "Vào phòng" để bật camera, micro và kết nối.</Body>
          )}
          <XStack gap={12} flexWrap="wrap">
            <Btn icon={Video} disabled={busy || !!closed || !!token} onPress={join}>
              {problem ? 'Vào lại phòng' : 'Vào phòng'}
            </Btn>
            {finishBtn}
            <Btn tone="quiet" onPress={() => router.push(BACK)}>
              Về lịch hẹn
            </Btn>
          </XStack>
          {(problem || closed) && <Fallback />}
        </Surface>
      )}
    </YStack>
  )
}

/** Two identifiers from the API by appointment id (D-38), plus the emergency line (HZ-02, HZ-63). */
function Header({ appt }: { appt: AppointmentDetail }) {
  return (
    <YStack gap={6}>
      <Link href={BACK} style={{ textDecoration: 'none', alignSelf: 'flex-start' }}>
        <XStack gap={4} alignItems="center">
          <Icon as={ChevronLeft} size={14} color="#AEB6C2" />
          <Text fontFamily="$body" fontSize="$1" fontWeight="600" color="#AEB6C2">
            Lịch hẹn
          </Text>
        </XStack>
      </Link>
      <Text fontFamily="$body" fontSize="$6" fontWeight="700" color="$surface">
        {appt.patient.fullName}
      </Text>
      <XStack gap={12} alignItems="center" flexWrap="wrap">
        <Text fontFamily="$body" fontSize="$3" color="$surface">
          Ngày sinh {dmy(appt.patient.dateOfBirth)} · Mã {appt.patient.code}
        </Text>
        <Text fontFamily="$body" fontSize="$2" color="#AEB6C2">
          Hẹn lúc {appointmentTimeVn(appt.at)} (giờ Việt Nam)
        </Text>
        <Pill tint={appt.status === 'daXacNhan' ? 'stable' : 'caution'}>{appointmentStatusLabel[appt.status]}</Pill>
      </XStack>
      <Text fontFamily="$body" fontSize="$2" fontWeight="600" color="#F3B3AD">
        Khẩn cấp: gọi {contacts.emergency} / gọi khoa {contacts.department}. Không dùng gọi video cho tình huống khẩn
        cấp.
      </Text>
    </YStack>
  )
}

/** Every failure path: in-person or phone visit, the department number and the department's call-back (HZ-63, D-29). */
function Fallback() {
  const m = videoDeniedMessage(null)
  return (
    <YStack gap={4}>
      <Body small>{m.fallback}</Body>
      <Body small strong>
        Số khoa: {m.phone}
      </Body>
      <Body small>{VIDEO_CALLBACK_NOTE}</Body>
    </YStack>
  )
}

function Stage({ actions, onLeave }: { actions: ReactNode; onLeave: () => void }) {
  const cameras = useTracks([Track.Source.Camera])
  // Re-renders once joined, so the own line shows the name and attributes from the join response.
  const state = useConnectionState()
  const people = useParticipants()
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant()
  const remote = cameras.filter((t) => !t.participant.isLocal)
  const own = cameras.find((t) => t.participant.isLocal)

  return (
    <XStack gap={16} flex={1} flexDirection={{ default: 'column', lg: 'row' }}>
      <YStack flex={{ default: 'none', lg: 1 }} minWidth={0} gap={12}>
        <YStack
          flex={1}
          minHeight={{ default: 320, md: 360 }}
          borderRadius={12}
          backgroundColor="#1F2733"
          position="relative"
          overflow="hidden"
          alignItems="center"
          justifyContent="center"
        >
          {remote.length ? (
            <XStack flex={1} width="100%" gap={4} flexWrap="wrap">
              {remote.map((t) => (
                <VideoTrack
                  key={t.publication.trackSid}
                  trackRef={t}
                  style={{ flex: 1, minWidth: 280, height: '100%', objectFit: 'cover' }}
                />
              ))}
            </XStack>
          ) : (
            <YStack gap={8} padding={24} maxWidth={520}>
              <Text fontFamily="$body" fontSize="$4" color="$surface">
                {state !== ConnectionState.Connected
                  ? 'Đang kết nối phòng khám video…'
                  : people.length > 1
                    ? 'Người trong phòng chưa bật camera'
                    : 'Chưa có ai khác trong phòng'}
              </Text>
              <Text fontFamily="$body" fontSize="$2" color="#AEB6C2">
                Nếu gia đình không vào được phòng: gọi điện cho gia đình để khám qua điện thoại hoặc hẹn khám trực tiếp.
                Số khoa: {contacts.department}.
              </Text>
            </YStack>
          )}
          {own && (
            <YStack
              position="absolute"
              right={16}
              bottom={16}
              width={{ default: 128, md: 220 }}
              height={{ default: 88, md: 150 }}
              borderRadius={8}
              overflow="hidden"
              borderWidth={1}
              borderColor="#3A4556"
            >
              <VideoTrack
                trackRef={own}
                aria-label="Hình của bạn"
                style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }}
              />
            </YStack>
          )}
        </YStack>
        <XStack gap={12} justifyContent="center" alignItems="center" flexWrap="wrap">
          <Btn
            tone="secondary"
            onPress={() => localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)}
            aria-pressed={!isMicrophoneEnabled}
          >
            {isMicrophoneEnabled ? 'Tắt micro' : 'Bật micro'}
          </Btn>
          <Btn
            tone="secondary"
            onPress={() => localParticipant.setCameraEnabled(!isCameraEnabled)}
            aria-pressed={!isCameraEnabled}
          >
            {isCameraEnabled ? 'Tắt camera' : 'Bật camera'}
          </Btn>
          {actions}
          <Btn tone="danger" onPress={onLeave}>
            Rời phòng
          </Btn>
        </XStack>
      </YStack>

      {/* D-21, D-35: everyone in the room, with the role and access basis the server signed into the token */}
      <Surface width={{ default: '100%', lg: 340 }} padding={20} gap={12} alignSelf="flex-start">
        <Heading>Người trong phòng ({people.length})</Heading>
        {people.map((p) => {
          const r = roomParticipant(p.name, p.attributes)
          return (
            <YStack key={p.identity} gap={2}>
              <Body strong>
                {r.name}
                {p.isLocal ? ' (bạn)' : ''}
              </Body>
              <Caption>
                {r.role} · {r.basis}
              </Caption>
            </YStack>
          )
        })}
      </Surface>
    </XStack>
  )
}
