import { HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common'
import { and, eq } from 'drizzle-orm'
import { RoomServiceClient } from 'livekit-server-sdk'
import { DB, type Db } from '../../platform/db'
import { ENV, type Env, livekitConfig } from '../../platform/env'
import { appointments } from './schema'

/** LiveKit server API client for the current env; tests point LIVEKIT_URL at an HTTP (Twirp) stub (D-32). */
export const ROOM_SERVICE = Symbol('ROOM_SERVICE')
export type RoomService = () => RoomServiceClient

export const roomServiceProvider = {
  provide: ROOM_SERVICE,
  inject: [ENV],
  // Built per call from env, so a missing LiveKit variable answers 503 at use, not at boot (D-32).
  useFactory:
    (env: Env): RoomService =>
    () => {
      const { url, apiKey, apiSecret } = livekitConfig(env)
      return new RoomServiceClient(url, apiKey, apiSecret, { failover: false })
    },
}

const roomOf = (appointmentId: string) => `appt-${appointmentId}`
// LiveKit answers `not_found` for a room or participant that is already gone: the wanted end state.
const gone = (e: unknown) => (e as { code?: unknown })?.code === 'not_found'

const unavailable = (): never => {
  throw new HttpException(
    { code: 'SERVICE_UNAVAILABLE', message: 'Video service unavailable' },
    HttpStatus.SERVICE_UNAVAILABLE,
  )
}

/**
 * LiveKit room operations of FR-1302 (M4-L7c): second device (D-20), close on `huy`/`hoanTat` (D-11) and the facade
 * `removeParticipant(patientId, accountId)` (D-33) for the later HZ-51 task (OQ-093). Identities are
 * `{accountId}:{deviceId}` and rooms `appt-{appointmentId}`, both set by this API (L7a).
 */
@Injectable()
export class VideoRooms {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(ROOM_SERVICE) private readonly rooms: RoomService,
  ) {}

  /** Creates room `appt-{id}` if missing; empty, it stays `seconds` for the tokens already handed out. Down → 503. */
  async openRoom(appointmentId: string, seconds: number): Promise<void> {
    await this.rooms()
      .createRoom({ name: roomOf(appointmentId), emptyTimeout: seconds, departureTimeout: seconds })
      .catch(unavailable)
  }

  /** D-20: another device of this account is in the room (attribute `accountId`); LiveKit unreachable → 503. */
  async otherDeviceIn(appointmentId: string, accountId: string, deviceId: string): Promise<boolean> {
    const client = this.rooms()
    const participants = await client.listParticipants(roomOf(appointmentId)).catch(unavailable)
    return participants.some((p) => p.attributes.accountId === accountId && p.identity !== `${accountId}:${deviceId}`)
  }

  /** D-11: delete room `appt-{id}`, which disconnects everyone; a room that never opened counts as closed. */
  async closeRoom(appointmentId: string): Promise<void> {
    await this.rooms()
      .deleteRoom(roomOf(appointmentId))
      .catch((e: unknown) => {
        if (!gone(e)) throw e
      })
  }

  /**
   * D-33 facade, not called in M4 (OQ-093): disconnect every device of `accountId` (identity prefix `{accountId}:`) from
   * the open rooms of the patient's video appointments. The caller re-checks `can('video:join', patientId)` first and
   * calls this only when no basis is left (proposal, pending PO + tech lead + khoa). Returns how many were removed.
   */
  async removeParticipant(patientId: string, accountId: string): Promise<number> {
    const rows = await this.db
      .select({ id: appointments.id })
      .from(appointments)
      .where(and(eq(appointments.patientId, patientId), eq(appointments.mode, 'video')))
    if (!rows.length) return 0
    const client = this.rooms()
    // Every video appointment, not only `daXacNhan`: a room whose close failed after `huy` (D-11) is still open.
    const open = await client.listRooms(rows.map((r) => roomOf(r.id)))
    let removed = 0
    for (const room of open)
      for (const p of await client.listParticipants(room.name)) {
        if (!p.identity.startsWith(`${accountId}:`)) continue
        await client.removeParticipant(room.name, p.identity).catch((e: unknown) => {
          if (!gone(e)) throw e
        })
        removed++
      }
    return removed
  }
}
