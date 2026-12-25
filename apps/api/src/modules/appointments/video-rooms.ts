import { HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common'
import { and, eq } from 'drizzle-orm'
import { DB, type Db } from '../../platform/db'
import { requireVideo, VIDEO, type VideoProvider } from '../../platform/video'
import { appointments } from './schema'

/** Names this API issues: room `appt-{appointmentId}`, identity `{accountId}:{deviceId}` (L7a). */
export const roomOf = (appointmentId: string) => `appt-${appointmentId}`
export const identityOf = (accountId: string, deviceId: string) => `${accountId}:${deviceId}`

const unavailable = (): never => {
  throw new HttpException(
    { code: 'SERVICE_UNAVAILABLE', message: 'Video service unavailable' },
    HttpStatus.SERVICE_UNAVAILABLE,
  )
}

/**
 * Room operations of FR-1302 (M4-L7c): second device (D-20), close on `huy`/`hoanTat` (D-11) and the facade
 * `removeParticipant(patientId, accountId)` (D-33) for the later HZ-51 task (OQ-093). Video off → 503.
 */
@Injectable()
export class VideoRooms {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(VIDEO) private readonly video: VideoProvider | null,
  ) {}

  /** Creates room `appt-{id}` if missing; empty, it stays `seconds` for the tokens already handed out. Down → 503. */
  async openRoom(appointmentId: string, seconds: number): Promise<void> {
    await requireVideo(this.video).openRoom(roomOf(appointmentId), seconds).catch(unavailable)
  }

  /** D-20: another device of this account is in the room (attribute `accountId`); platform unreachable → 503. */
  async otherDeviceIn(appointmentId: string, accountId: string, deviceId: string): Promise<boolean> {
    const people = await requireVideo(this.video).people(roomOf(appointmentId)).catch(unavailable)
    return people.some((p) => p.attributes.accountId === accountId && p.identity !== identityOf(accountId, deviceId))
  }

  /** D-11: delete room `appt-{id}`, which disconnects everyone; a room that never opened counts as closed. */
  async closeRoom(appointmentId: string): Promise<void> {
    await requireVideo(this.video).closeRoom(roomOf(appointmentId))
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
    const video = requireVideo(this.video)
    // Every video appointment, not only `daXacNhan`: a room whose close failed after `huy` (D-11) is still open.
    const open = await video.openRooms(rows.map((r) => roomOf(r.id)))
    let removed = 0
    for (const room of open)
      for (const p of await video.people(room)) {
        if (!p.identity.startsWith(`${accountId}:`)) continue
        await video.removePerson(room, p.identity)
        removed++
      }
    return removed
  }
}
