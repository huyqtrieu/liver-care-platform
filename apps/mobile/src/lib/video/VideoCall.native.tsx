import {
  AudioSession,
  LiveKitRoom,
  registerGlobals,
  type TrackReference,
  useConnectionState,
  useLocalParticipant,
  useParticipants,
  useRNE2EEManager,
  useTracks,
  VideoTrack,
} from '@livekit/react-native'
import type { CallState } from '@liver-care/core'
import { ConnectionState, DisconnectReason, Room, Track } from 'livekit-client'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { CameraViewProps, VideoCallProps } from './VideoCall'

/*
 * Video adapter of the app (ADR-019): the only app code that knows the video SDK. The room screen (RoomStage) keeps the
 * people list, the wait for the doctor, the messages and the fallback; another platform replaces this folder.
 */

// WebRTC globals (and crypto.randomUUID for the install id) before any LiveKit use; native dev build only (D-14).
registerGlobals()

export const CALL_SUPPORTED: boolean = true

/**
 * Connects with camera and micro on. Not recorded: no egress is started from the app or the API. E2EE only when the
 * response carries `e2ee` (M4-L14, D-15, D-18, D-28, HZ-65); no `e2ee` → plain room as in L11.
 */
export function VideoCall(props: VideoCallProps) {
  return props.token.e2ee ? <EncryptedCall {...props} sharedKey={props.token.e2ee.key} /> : <PlainCall {...props} />
}

/**
 * D-18 (ADR-018 proposal, OQ-029 open; `useRNE2EEManager` is experimental): the base64url key goes in as a string
 * passphrase (PBKDF2), the same form as the web room, so both sides derive one AES-GCM key. Memory only, never logged.
 */
function EncryptedCall({ sharedKey, ...props }: VideoCallProps & { sharedKey: string }) {
  const { keyProvider, e2eeManager } = useRNE2EEManager({ sharedKey })
  const [room] = useState(() => new Room({ encryption: { e2eeManager } }))
  const [ready, setReady] = useState(false)
  const event = useRef(props.onEvent)
  event.current = props.onEvent
  useEffect(() => {
    let stale = false
    // The hook sets the key in an effect without telling when; set it again and wait so the room connects only after.
    keyProvider
      .setSharedKey(sharedKey)
      .then(() => room.setE2EEEnabled(true))
      .then(
        () => !stale && setReady(true),
        () => !stale && event.current({ type: 'encryptionSetup' }),
      )
    return () => {
      stale = true
    }
  }, [keyProvider, room, sharedKey])
  return <PlainCall {...props} room={room} connect={ready} />
}

function PlainCall({
  token,
  onEvent,
  onMediaBlocked,
  children,
  room,
  connect = true,
}: VideoCallProps & { room?: Room; connect?: boolean }) {
  useEffect(() => {
    void AudioSession.startAudioSession()
    return () => {
      void AudioSession.stopAudioSession()
    }
  }, [])

  // Stable on purpose: LiveKitRoom connects again when `onError` changes, which would end livekit's own reconnect.
  const events = useMemo(
    () => ({
      // Refused camera or micro: WebRTC on React Native rejects with a MediaStreamError, which is no `Error`, so LiveKit
      // reports it here and never through onMediaDeviceFailure. The family stays in the room and can still listen.
      onError: (error: unknown) => onEvent({ type: 'error', error }),
      onEncryptionError: () => onEvent({ type: 'encryption' }),
      onDisconnected: (reason?: DisconnectReason) =>
        onEvent({ type: 'disconnected', roomClosed: reason === DisconnectReason.ROOM_DELETED }),
      onMediaDeviceFailure: onMediaBlocked,
    }),
    [onEvent, onMediaBlocked],
  )

  return (
    <LiveKitRoom serverUrl={token.url} token={token.token} room={room} connect={connect} audio video {...events}>
      {children}
    </LiveKitRoom>
  )
}

/** Inside `VideoCall` only. */
export function useCallState(): CallState {
  // A camera switched off stays in the list as a black picture; the hook runs again when it is switched on or off.
  const cameras = useTracks([Track.Source.Camera]).filter((t) => !t.publication.isMuted)
  const state = useConnectionState()
  const people = useParticipants()
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant()
  const camera = (t: TrackReference) => ({ id: t.publication.trackSid, source: t })
  const own = cameras.find((t) => t.participant.isLocal)
  return {
    connected: state === ConnectionState.Connected,
    people,
    otherCameras: cameras.filter((t) => !t.participant.isLocal).map(camera),
    ownCamera: own && camera(own),
    micOn: isMicrophoneEnabled,
    cameraOn: isCameraEnabled,
    setMic: async (on) => void (await localParticipant.setMicrophoneEnabled(on)),
    setCamera: async (on) => void (await localParticipant.setCameraEnabled(on)),
  }
}

export function CameraView({ source, mirror, zOrder, style }: CameraViewProps) {
  return (
    <VideoTrack trackRef={source as TrackReference} style={style} objectFit="cover" mirror={mirror} zOrder={zOrder} />
  )
}
