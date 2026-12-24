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
import { Mic, MicOff, PhoneOff, Video, VideoOff } from 'lucide-react-native'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Linking } from 'react-native'
import { ScrollView, XStack, YStack } from 'tamagui'
import { CameraView, useCallState, VideoCall } from '../video/VideoCall'
import { Fallback, leaveRoom } from './RoomParts'

/** The running call (M4-L11): what the family sees and does in the room. The E2EE label only with `e2ee` (HZ-65). */
export function RoomStage({ token, onDropped }: { token: VideoToken; onDropped: (e: RoomEvent) => void }) {
  const leaving = useRef(false)
  const [mediaBlocked, setMediaBlocked] = useState(false)
  // A long consultation has no touches: without this the phone locks and the call drops.
  useKeepAwake()

  // Stable on purpose, see VideoCall.
  const onEvent = useCallback(
    (e: RoomEvent) => {
      if (leaving.current) return
      if (roomOutcome(e).stay) setMediaBlocked(true)
      else onDropped(e)
    },
    [onDropped],
  )
  const onMediaBlocked = useCallback(() => setMediaBlocked(true), [])
  const leave = () => {
    leaving.current = true
    leaveRoom()
  }

  return (
    <VideoCall token={token} onEvent={onEvent} onMediaBlocked={onMediaBlocked}>
      <Stage mediaBlocked={mediaBlocked} encrypted={!!token.e2ee} onLeave={leave} onBlocked={onMediaBlocked} />
    </VideoCall>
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
  const { connected, people, otherCameras, ownCamera, micOn, cameraOn, setMic, setCamera } = useCallState()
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
        {otherCameras.length ? (
          <YStack position="absolute" top={0} right={0} bottom={0} left={0} gap={4}>
            {otherCameras.map((t) => (
              <CameraView key={t.id} source={t.source} style={{ flex: 1 }} zOrder={0} />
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
        {ownCamera && (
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
            <CameraView source={ownCamera.source} style={{ flex: 1 }} mirror zOrder={1} />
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
          icon={micOn ? Mic : MicOff}
          aria-pressed={!micOn}
          onPress={() => void setMic(!micOn).catch(onBlocked)}
        >
          {micOn ? 'Tắt micro' : 'Bật micro'}
        </Btn>
        <Btn
          tone="secondary"
          size="sm"
          icon={cameraOn ? Video : VideoOff}
          aria-pressed={!cameraOn}
          onPress={() => void setCamera(!cameraOn).catch(onBlocked)}
        >
          {cameraOn ? 'Tắt camera' : 'Bật camera'}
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
