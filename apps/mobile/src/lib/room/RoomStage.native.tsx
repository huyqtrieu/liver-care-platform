import {
  AudioSession,
  LiveKitRoom,
  registerGlobals,
  useConnectionState,
  useLocalParticipant,
  useParticipants,
  useRNE2EEManager,
  useTracks,
  VideoTrack,
} from '@livekit/react-native'
import type { VideoToken } from '@liver-care/contracts'
import {
  doctorWait,
  isStaffParticipant,
  type RoomEvent,
  roomOutcome,
  roomParticipant,
  VIDEO_E2EE_LABEL,
} from '@liver-care/core'
import { Body, Btn, Caption, Heading, Notice, Num, Pill, Surface } from '@liver-care/ui'
import { useKeepAwake } from 'expo-keep-awake'
import { ConnectionState, type DisconnectReason, Room, Track } from 'livekit-client'
import { Mic, MicOff, PhoneOff, Video, VideoOff } from 'lucide-react-native'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Linking } from 'react-native'
import { ScrollView, XStack, YStack } from 'tamagui'
import { Fallback, leaveRoom } from './RoomParts'

// WebRTC globals (and crypto.randomUUID for the install id) before any LiveKit use; native dev build only (D-14).
registerGlobals()

export const ROOM_SUPPORTED = true

type StageProps = { token: VideoToken; onDropped: (e: RoomEvent) => void }

/**
 * LiveKit room in the native dev build (M4-L11). Not recorded: no egress is started from the app or the API. E2EE and
 * its label only when the response carries `e2ee` (M4-L14, D-15, D-18, D-28, HZ-65); no `e2ee` → plain room as in L11.
 */
export function RoomStage(props: StageProps) {
  return props.token.e2ee ? <EncryptedCall {...props} sharedKey={props.token.e2ee.key} /> : <Call {...props} />
}

/**
 * D-18 (ADR-018 proposal, OQ-029 open; `useRNE2EEManager` is experimental): the base64url key goes in as a string
 * passphrase (PBKDF2), the same form as the web room, so both sides derive one AES-GCM key. Memory only, never logged.
 */
function EncryptedCall({ sharedKey, ...props }: StageProps & { sharedKey: string }) {
  const { keyProvider, e2eeManager } = useRNE2EEManager({ sharedKey })
  const [room] = useState(() => new Room({ encryption: { e2eeManager } }))
  const [ready, setReady] = useState(false)
  const dropped = useRef(props.onDropped)
  dropped.current = props.onDropped
  useEffect(() => {
    let stale = false
    // The hook sets the key in an effect without telling when; set it again and wait so the room connects only after.
    keyProvider
      .setSharedKey(sharedKey)
      .then(() => room.setE2EEEnabled(true))
      .then(
        () => !stale && setReady(true),
        () => !stale && dropped.current({ type: 'encryptionSetup' }),
      )
    return () => {
      stale = true
    }
  }, [keyProvider, room, sharedKey])
  return <Call {...props} room={room} connect={ready} />
}

function Call({ token, onDropped, room, connect = true }: StageProps & { room?: Room; connect?: boolean }) {
  const leaving = useRef(false)
  const [mediaBlocked, setMediaBlocked] = useState(false)
  // A long consultation has no touches: without this the phone locks and the call drops.
  useKeepAwake()

  useEffect(() => {
    void AudioSession.startAudioSession()
    return () => {
      void AudioSession.stopAudioSession()
    }
  }, [])

  // Stable on purpose: LiveKitRoom connects again when `onError` changes, which would end livekit's own reconnect.
  const callEvents = useMemo(() => {
    const stop = (e: RoomEvent) => {
      if (leaving.current) return
      if (roomOutcome(e).stay) setMediaBlocked(true)
      else onDropped(e)
    }
    return {
      // Refused camera or micro: WebRTC on React Native rejects with a MediaStreamError, which is no `Error`, so LiveKit
      // reports it here and never through onMediaDeviceFailure. The family stays in the room and can still listen.
      onError: (error: unknown) => stop({ type: 'error', error }),
      onEncryptionError: () => stop({ type: 'encryption' }),
      onDisconnected: (reason?: DisconnectReason) => stop({ type: 'disconnected', reason }),
      onMediaDeviceFailure: () => setMediaBlocked(true),
    }
  }, [onDropped])
  const leave = () => {
    leaving.current = true
    leaveRoom()
  }

  return (
    <LiveKitRoom serverUrl={token.url} token={token.token} room={room} connect={connect} audio video {...callEvents}>
      <Stage
        mediaBlocked={mediaBlocked}
        encrypted={!!token.e2ee}
        onLeave={leave}
        onBlocked={() => setMediaBlocked(true)}
      />
    </LiveKitRoom>
  )
}

const mmss = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

function Stage({
  mediaBlocked,
  encrypted,
  onLeave,
  onBlocked,
}: {
  mediaBlocked: boolean
  encrypted: boolean
  onLeave: () => void
  onBlocked: () => void
}) {
  const cameras = useTracks([Track.Source.Camera])
  const state = useConnectionState()
  const people = useParticipants()
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant()
  const remote = cameras.filter((t) => !t.participant.isLocal)
  const own = cameras.find((t) => t.participant.isLocal)
  const connected = state === ConnectionState.Connected
  const staffIn = people.some((p) => !p.isLocal && isStaffParticipant(p.attributes))

  // D-30: the wait counts from joining, or from the moment the last staff member left; a reconnect does not restart it.
  const [aloneSince, setAloneSince] = useState<number>()
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (staffIn) setAloneSince(undefined)
    else if (connected) setAloneSince((t) => t ?? Date.now())
  }, [connected, staffIn])
  useEffect(() => {
    if (aloneSince === undefined) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [aloneSince])
  const wait = aloneSince === undefined ? undefined : doctorWait({ aloneSince, now, staffIn })
  const fallbackDue = wait?.state === 'waiting' && wait.showFallback

  return (
    <ScrollView flex={1} contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>
      {mediaBlocked && (
        <Notice
          tone="caution"
          text="App chưa được phép dùng camera hoặc micro. Mở Cài đặt của điện thoại, chọn Ghép Gan, cho phép Camera và Micro, rồi vào lại phòng."
          action={{ label: 'Mở Cài đặt', onPress: () => void Linking.openSettings() }}
        />
      )}
      {encrypted && (
        <XStack gap={12} alignItems="center" flexWrap="wrap">
          <Pill tint="stable">{VIDEO_E2EE_LABEL.title}</Pill>
          <Caption color="$lineStrong">{VIDEO_E2EE_LABEL.body}</Caption>
        </XStack>
      )}
      <YStack
        height={360}
        borderRadius={16}
        overflow="hidden"
        backgroundColor="$stageWell"
        alignItems="center"
        justifyContent="center"
      >
        {remote.length ? (
          <YStack position="absolute" top={0} right={0} bottom={0} left={0} gap={4}>
            {remote.map((t) => (
              <VideoTrack key={t.publication.trackSid} trackRef={t} style={{ flex: 1 }} objectFit="cover" zOrder={0} />
            ))}
          </YStack>
        ) : (
          <YStack gap={8} padding={24} alignItems="center">
            <Heading fontSize="$4" lineHeight="$4" color="$surface" textAlign="center">
              {!connected
                ? 'Đang kết nối phòng khám video…'
                : staffIn
                  ? 'Bác sĩ đã vào phòng, chưa bật camera'
                  : 'Bác sĩ chưa vào phòng'}
            </Heading>
            {wait?.state === 'waiting' && (
              <Num fontSize="$5" lineHeight="$5" color="$lineStrong">
                {mmss(wait.waitedMs)}
              </Num>
            )}
            {connected && !staffIn && (
              <Caption color="$lineStrong" textAlign="center">
                Giữ máy. Chuẩn bị sổ khám, danh sách thuốc và ảnh kết quả gần nhất.
              </Caption>
            )}
          </YStack>
        )}
        {own && (
          <YStack
            position="absolute"
            right={12}
            bottom={12}
            width={96}
            height={128}
            borderRadius={16}
            overflow="hidden"
            aria-label="Hình của bạn"
          >
            <VideoTrack trackRef={own} style={{ flex: 1 }} objectFit="cover" mirror zOrder={1} />
          </YStack>
        )}
      </YStack>

      {(mediaBlocked || fallbackDue) && (
        <Surface padding={16} gap={8}>
          {fallbackDue && <Heading>Bác sĩ vẫn chưa vào phòng</Heading>}
          <Fallback />
        </Surface>
      )}

      <XStack gap={8} justifyContent="center" flexWrap="wrap">
        <Btn
          tone="secondary"
          size="sm"
          icon={isMicrophoneEnabled ? Mic : MicOff}
          aria-pressed={!isMicrophoneEnabled}
          onPress={() => void localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled).catch(onBlocked)}
        >
          {isMicrophoneEnabled ? 'Tắt micro' : 'Bật micro'}
        </Btn>
        <Btn
          tone="secondary"
          size="sm"
          icon={isCameraEnabled ? Video : VideoOff}
          aria-pressed={!isCameraEnabled}
          onPress={() => void localParticipant.setCameraEnabled(!isCameraEnabled).catch(onBlocked)}
        >
          {isCameraEnabled ? 'Tắt camera' : 'Bật camera'}
        </Btn>
        <Btn tone="danger" size="sm" icon={PhoneOff} onPress={onLeave}>
          Rời phòng
        </Btn>
      </XStack>

      {/* D-21, D-35: everyone in the room, with the role and access basis the server signed into the token. */}
      <Surface padding={16} gap={12}>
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
    </ScrollView>
  )
}
