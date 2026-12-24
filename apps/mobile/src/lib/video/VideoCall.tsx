import type { VideoToken } from '@liver-care/contracts'
import type { CallState, RoomEvent } from '@liver-care/core'
import type { ReactNode } from 'react'
import type { ViewStyle } from 'react-native'

/*
 * Video adapter of the app (ADR-019), Expo web and typecheck side: the video SDK needs the native dev build (D-14), so
 * the web screen shows the fallback and nothing here runs. `VideoCall.native.tsx` has the same exports.
 */
export type VideoCallProps = {
  token: VideoToken
  /** Stable, or the call reconnects. */
  onEvent: (e: RoomEvent) => void
  /** Stable, or the call reconnects. */
  onMediaBlocked: () => void
  children: ReactNode
}
export type CameraViewProps = { source: unknown; mirror?: boolean; zOrder: number; style?: ViewStyle }

export const CALL_SUPPORTED: boolean = false

export function VideoCall(_: VideoCallProps): ReactNode {
  return null
}

export function useCallState(): CallState {
  throw new Error('No video call on this platform')
}

export function CameraView(_: CameraViewProps): ReactNode {
  return null
}
