'use client'

import {
  LiveKitRoom,
  RoomAudioRenderer,
  type TrackReference,
  useConnectionState,
  useLocalParticipant,
  useParticipants,
  useTracks,
  VideoTrack,
} from '@livekit/components-react'
import type { VideoToken } from '@liver-care/contracts'
import type { CallState, RoomEvent } from '@liver-care/core'
import { ConnectionState, DisconnectReason, ExternalE2EEKeyProvider, Room, Track } from 'livekit-client'
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'

/*
 * Video adapter of the web (ADR-019): the only web code that knows the video SDK. The room screen (RealRoom) keeps the
 * header, the people list, the messages and the fallback; another platform replaces this file.
 */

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

export type Call = { token: VideoToken; room?: Room }

/**
 * The call to mount for `token`; undefined without one, or until its E2EE key is set (no client flag, D-15), so
 * LiveKitRoom never starts on a room of its own first. Call it in the component that outlives `VideoCall`: the room
 * closes after LiveKitRoom let go of it, and its last event does not replace the one that ended the call.
 */
export function useCall(token: VideoToken | undefined, onEvent: (e: RoomEvent) => void): Call | undefined {
  const [e2ee, setE2ee] = useState<{ room: Room; token: VideoToken }>()
  const event = useRef(onEvent)
  event.current = onEvent
  useEffect(() => {
    setE2ee(undefined)
    if (!token?.e2ee) return
    const r = encryptedRoom(token.e2ee.key)
    let stale = false
    r.ready.then(
      () => !stale && setE2ee({ room: r.room, token }),
      () => !stale && event.current({ type: 'encryptionSetup' }),
    )
    return () => {
      stale = true
      r.close()
    }
  }, [token])
  if (!token?.e2ee) return token && { token }
  return e2ee?.token === token ? e2ee : undefined
}

/**
 * Connects with camera and micro on, plays the others' sound. `onEvent` and `onMediaBlocked` must be stable:
 * LiveKitRoom connects again when `onError` changes, which would end livekit's own reconnect.
 */
export function VideoCall({
  call,
  onEvent,
  onMediaBlocked,
  style,
  children,
}: {
  call: Call
  onEvent: (e: RoomEvent) => void
  onMediaBlocked: () => void
  style?: CSSProperties
  children: ReactNode
}) {
  const events = useMemo(
    () => ({
      onError: (error: Error) => onEvent({ type: 'error', error }),
      onEncryptionError: () => onEvent({ type: 'encryption' }),
      onDisconnected: (reason?: DisconnectReason) =>
        onEvent({ type: 'disconnected', roomClosed: reason === DisconnectReason.ROOM_DELETED }),
      onMediaDeviceFailure: onMediaBlocked,
    }),
    [onEvent, onMediaBlocked],
  )
  return (
    <LiveKitRoom
      serverUrl={call.token.url}
      token={call.token.token}
      room={call.room}
      connect
      audio
      video
      {...events}
      style={style}
    >
      {children}
      <RoomAudioRenderer />
    </LiveKitRoom>
  )
}

/** Inside `VideoCall` only. */
export function useCallState(): CallState<TrackReference> {
  // A camera switched off stays in the list as a black picture; the hook runs again when it is switched on or off.
  const cameras = useTracks([Track.Source.Camera]).filter((t) => !t.publication.isMuted)
  // Re-renders once joined, so the own line shows the name and attributes from the join response.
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

export function CameraView({
  source,
  label,
  mirror,
  style,
}: {
  source: TrackReference
  label?: string
  mirror?: boolean
  style?: CSSProperties
}) {
  return (
    <VideoTrack
      trackRef={source}
      aria-label={label}
      style={{ objectFit: 'cover', ...(mirror && { transform: 'scaleX(-1)' }), ...style }}
    />
  )
}
