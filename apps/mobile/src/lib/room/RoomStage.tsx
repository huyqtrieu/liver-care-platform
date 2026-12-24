import type { VideoToken } from '@liver-care/contracts'
import type { RoomEvent } from '@liver-care/core'

// Expo web and typecheck: LiveKit React Native needs the native dev build (D-14), so the web screen shows the fallback.
export const ROOM_SUPPORTED = false

export function RoomStage(_: { token: VideoToken; onDropped: (e: RoomEvent) => void }) {
  return null
}
