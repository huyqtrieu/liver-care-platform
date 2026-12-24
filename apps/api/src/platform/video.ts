import { HttpException, HttpStatus } from '@nestjs/common'
import { AccessToken, RoomServiceClient, WebhookReceiver } from 'livekit-server-sdk'
import type { Env } from './env'

export type VideoPerson = { identity: string; attributes: Record<string, string> }

/** One person's entry to one room. `attributes` are set by this API and come back in `people` and `readEvent`. */
export type VideoTicketRequest = VideoPerson & { room: string; name: string; ttlSec: number }

/** `other` = any event the platform sends that is not somebody joining or leaving. */
export type VideoEvent = { id: string; type: 'joined' | 'left' | 'other'; room: string; person: VideoPerson }

/**
 * Video platform (ADR-019, FR-1301): only what the appointments module uses. Room names, identities, who may join, for
 * how long and what is audited stay with the caller. Methods reject when the platform cannot be reached.
 */
export type VideoProvider = {
  /** Creates the room if missing; empty, it stays `keepEmptySec`. Tickets must not create rooms by themselves. */
  openRoom(room: string, keepEmptySec: number): Promise<void>
  /** Disconnects everyone; a room that is already gone counts as closed. */
  closeRoom(room: string): Promise<void>
  /** Which of these rooms are open now. */
  openRooms(rooms: string[]): Promise<string[]>
  /** Empty for a room that is not open. */
  people(room: string): Promise<VideoPerson[]>
  /** Somebody who already left counts as removed. */
  removePerson(room: string, identity: string): Promise<void>
  /** `url` is what a device connects to. */
  ticket(request: VideoTicketRequest): Promise<{ url: string; token: string }>
  /** Event sent by the platform; null when the signature over the raw body is missing or wrong. */
  readEvent(body: Buffer, authorization?: string): Promise<VideoEvent | null>
}

const LIVEKIT_EVENTS: Record<string, VideoEvent['type']> = { participant_joined: 'joined', participant_left: 'left' }

// LiveKit answers `not_found` for a room or participant that is already gone: the wanted end state.
const ignoreGone = (e: unknown) => {
  if ((e as { code?: unknown })?.code !== 'not_found') throw e
}

/** Needs `auto_create: false` on the server (infra/livekit), so only `openRoom` makes a room. */
function livekit(url: string, publicUrl: string, apiKey: string, apiSecret: string): VideoProvider {
  const client = new RoomServiceClient(url, apiKey, apiSecret, { failover: false })
  const receiver = new WebhookReceiver(apiKey, apiSecret)
  return {
    async openRoom(room, keepEmptySec) {
      await client.createRoom({ name: room, emptyTimeout: keepEmptySec, departureTimeout: keepEmptySec })
    },
    async closeRoom(room) {
      await client.deleteRoom(room).catch(ignoreGone)
    },
    openRooms: async (rooms) => (await client.listRooms(rooms)).map((r) => r.name),
    people: async (room) =>
      (await client.listParticipants(room)).map(({ identity, attributes }) => ({ identity, attributes })),
    async removePerson(room, identity) {
      await client.removeParticipant(room, identity).catch(ignoreGone)
    },
    async ticket({ room, identity, name, ttlSec, attributes }) {
      const token = new AccessToken(apiKey, apiSecret, { identity, name, ttl: ttlSec, attributes })
      token.addGrant({ roomJoin: true, room, canUpdateOwnMetadata: false })
      return { url: publicUrl, token: await token.toJwt() }
    },
    async readEvent(body, authorization) {
      const event = await receiver.receive(body.toString('utf8'), authorization).catch(() => null)
      return (
        event && {
          id: event.id,
          type: LIVEKIT_EVENTS[event.event] ?? 'other',
          room: event.room?.name ?? '',
          person: { identity: event.participant?.identity ?? '', attributes: event.participant?.attributes ?? {} },
        }
      )
    },
  }
}

/** The platform chosen by VIDEO_PROVIDER; null = video is off (no platform chosen yet, OQ-107). */
export function createVideo(env: Env): VideoProvider | null {
  if (!env.VIDEO_PROVIDER) return null
  const { LIVEKIT_URL, LIVEKIT_PUBLIC_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = env
  if (!LIVEKIT_URL || !LIVEKIT_PUBLIC_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET)
    throw new Error('LIVEKIT_* are required when VIDEO_PROVIDER=livekit')
  return livekit(LIVEKIT_URL, LIVEKIT_PUBLIC_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET)
}

/** For routes that cannot work without video: off → 503 SERVICE_UNAVAILABLE. */
export function requireVideo(video: VideoProvider | null): VideoProvider {
  if (video) return video
  throw new HttpException(
    { code: 'SERVICE_UNAVAILABLE', message: 'Video is not configured' },
    HttpStatus.SERVICE_UNAVAILABLE,
  )
}

export const VIDEO = Symbol('VIDEO')
