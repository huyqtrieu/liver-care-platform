import { randomUUID } from 'node:crypto'
import type {
  AppointmentDetail,
  AppointmentList,
  AppointmentResult,
  appointmentCreateBodySchema,
  appointmentListQuerySchema,
  appointmentTransitionBodySchema,
  PatientAppointmentList,
  VideoToken,
} from '@liver-care/contracts'
import { appointmentStatusChangedEvent } from '@liver-care/contracts/events'
import {
  type AppointmentRules,
  type AppointmentStatusValue as AppointmentStatus,
  appointmentTransition,
  can,
  type Me,
  type Perm,
  type TransitionDenial,
  VIDEO_WINDOW_UNAPPROVED,
  type VideoWindowConfig,
  type VideoWindowDenial,
  videoTokenExpiry,
  videoWindow,
} from '@liver-care/core'
import { HttpException, HttpStatus, Inject, Injectable, Logger } from '@nestjs/common'
import { and, asc, count, eq, gte, inArray, isNull, lt, type SQL, sql } from 'drizzle-orm'
import { AccessToken, WebhookReceiver } from 'livekit-server-sdk'
import type { z } from 'zod'
import { invalid, notFound } from '../../common/errors'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { clock } from '../../platform/clock'
import { FIELD_CRYPTO, type FieldCrypto } from '../../platform/crypto'
import { DB, type Db, type Tx } from '../../platform/db'
import { ENV, type Env, livekitConfig } from '../../platform/env'
import { publish } from '../../platform/outbox'
import { accessBasis, scopeFilter } from '../access'
import { authRequired } from '../identity'
import { patientCards } from '../patients'
import { appointments, videoE2eeKeys, videoWebhookEvents } from './schema'
import { videoRoomKey } from './video-keys'
import { VideoRooms } from './video-rooms'

type Row = typeof appointments.$inferSelect
type Query = z.output<typeof appointmentListQuerySchema>
type CreateBody = z.output<typeof appointmentCreateBodySchema>
type TransitionBody = z.output<typeof appointmentTransitionBodySchema>

const toAppointment = (r: Row): AppointmentResult => ({
  id: r.id,
  patientId: r.patientId,
  at: r.at.toISOString(),
  kind: r.kind as AppointmentResult['kind'],
  mode: r.mode as AppointmentResult['mode'],
  status: r.status as AppointmentResult['status'],
  with: r.with,
  reason: r.reason,
  cancelledBy: r.cancelledBy,
  cancelReason: r.cancelReason,
  version: r.version,
})

// `from` inclusive, `to` exclusive, both instants (UTC), so back-to-back ranges never count a slot twice.
const filters = ({ status, from, to }: Query): SQL[] => [
  ...(status ? [eq(appointments.status, status)] : []),
  ...(from ? [gte(appointments.at, new Date(from))] : []),
  ...(to ? [lt(appointments.at, new Date(to))] : []),
]

// OQ-083 interim (D-07): out of scope looks exactly like missing, so an appointment's existence never leaks.
// D-08 mapping of the state machine's refusals (packages/core appointment-status.ts).
const refusal = (denial: TransitionDenial): HttpException => {
  switch (denial) {
    case 'notAllowed':
    case 'beforeAppointment':
      return new HttpException({ code: 'INVALID_TRANSITION', message: 'Transition not allowed' }, HttpStatus.CONFLICT)
    case 'reasonRequired':
      return invalid('reason', 'required', 'A cancel reason is required')
    default:
      return new HttpException({ code: 'SCOPE_DENIED', message: 'Forbidden' }, HttpStatus.FORBIDDEN)
  }
}

const BOOKING_PERMS: Perm[] = ['appointment:request', 'appointment:manage']

// Audit `reason` carries the move as a short enum-like string (tech-lead choice, M4-L6): never the free-text reason.
const move = (from: AppointmentStatus | null, to: AppointmentStatus, denial?: TransitionDenial) =>
  `status:${from}>${to}${denial ? `:${denial}` : ''}`

// D-35: why this account may join, set by the server only (participant attributes, audit `reason`).
const joinBasis = (me: Me, patientId: string, teamId: string) =>
  me.role === 'caregiver' ? 'caregiver' : accessBasis(me, patientId, teamId)

// FR-1007, M5-L12: a break-glass or on-call token opens no room after the grant ends.
const grantEnd = (me: Me, patientId: string, basis: string) =>
  basis === 'breakGlass' || basis === 'onCall'
    ? Math.max(
        ...me.grants.filter((g) => g.patientId === patientId && !g.revokedAt).map((g) => Date.parse(g.expiresAt)),
      )
    : Number.POSITIVE_INFINITY

// M4-L7b (D-36): the only LiveKit webhook events audited; anything else is acknowledged and dropped.
const WEBHOOK_ACTIONS: Record<string, string> = {
  participant_joined: 'video.participantJoined',
  participant_left: 'video.participantLeft',
}
const UUID = '[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}'
// Names this API issues in L7a: room `appt-{appointmentId}`, identity `{accountId}:{deviceId}`.
const ROOM = new RegExp(`^appt-(${UUID})$`)
const IDENTITY = new RegExp(`^(${UUID}):(${UUID})$`)

// D-04: no patient data in the display name; a caregiver's own name may be the child's ("Bản thân"), so use the relation.
const displayName = (me: Me, patientId: string) =>
  me.kind === 'staff' ? me.name : (me.links.find((l) => l.patientId === patientId)?.relation ?? 'Người nhà')

/** Read side of SRS 4 `Appointment` (M4-L5, FR-601, FR-602). Patient data only through the patients/access facades. */
@Injectable()
export class AppointmentsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(ENV) private readonly env: Env,
    @Inject(FIELD_CRYPTO) private readonly crypto: FieldCrypto,
    private readonly rooms: VideoRooms,
  ) {}

  private readonly log = new Logger(AppointmentsService.name)

  /** FR-601: book `choXacNhan` for a patient the caller sees; a `view` link or no booking perm → 403 (SRS 4.1a). */
  async create(me: Me, now: Date, body: CreateBody): Promise<AppointmentResult> {
    const perms = await this.permsOn(me, now, body.patientId, 'appointment.create', { targetId: body.patientId })
    const decision = appointmentTransition({
      from: null,
      to: 'choXacNhan',
      perms,
      isBooker: true,
      at: body.at,
      now: now.getTime(),
    })
    if (!decision.ok) {
      await this.record(
        me,
        'appointment.create',
        'denied',
        { patientId: body.patientId },
        move(null, 'choXacNhan', decision.denial),
      )
      throw refusal(decision.denial)
    }
    return this.db.transaction(async (tx) => {
      // One booking of a person at a time, so a request sent again (lost answer, double tap) finds the first one.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`appointment.create:${me.id}`}))`)
      const [same] = await tx
        .select()
        .from(appointments)
        .where(
          and(
            eq(appointments.patientId, body.patientId),
            eq(appointments.at, new Date(body.at)),
            eq(appointments.createdBy, me.id),
            eq(appointments.kind, body.kind),
            eq(appointments.mode, body.mode),
            body.reason === undefined ? isNull(appointments.reason) : eq(appointments.reason, body.reason),
            inArray(appointments.status, ['choXacNhan', 'daXacNhan']),
          ),
        )
      if (same) return toAppointment(same)
      const [row] = await tx
        .insert(appointments)
        .values({ ...body, at: new Date(body.at), status: 'choXacNhan', createdBy: me.id })
        .returning()
      await this.changed(tx, me, now, row, null)
      return toAppointment(row)
    })
  }

  /**
   * SRS 4.1a transition (D-08): perms read again on every request, stale `version` → 409 VERSION_CONFLICT, then the
   * core state machine decides. Audit + `appointment.statusChanged.v1` in the same transaction (HZ-37, HZ-66).
   */
  async transition(me: Me, now: Date, id: string, body: TransitionBody): Promise<AppointmentResult> {
    // Perms and denied audits stay outside the transaction: they use the pool, and a refusal must not roll its audit back.
    const [found] = await this.db
      .select({ patientId: appointments.patientId })
      .from(appointments)
      .where(eq(appointments.id, id))
    if (!found) {
      await this.record(me, 'appointment.transition', 'denied', { targetId: id })
      throw notFound()
    }
    const about = { patientId: found.patientId, targetId: id }
    const perms = await this.permsOn(me, now, found.patientId, 'appointment.transition', about)
    const outcome = await this.db.transaction(async (tx) => {
      const [row] = await tx.select().from(appointments).where(eq(appointments.id, id)).for('update')
      if (row.version !== body.version)
        throw new HttpException(
          { code: 'VERSION_CONFLICT', message: 'The appointment changed since it was read' },
          HttpStatus.CONFLICT,
        )
      const from = row.status as AppointmentStatus
      const decision = appointmentTransition({
        from,
        to: body.to,
        perms,
        isBooker: row.createdBy === me.id,
        at: row.at.getTime(),
        now: now.getTime(),
        reason: body.reason,
        rules: this.rules(),
      })
      if (!decision.ok) return { from, denial: decision.denial }
      const cancel = body.to === 'huy' ? { cancelledBy: me.id, cancelReason: body.reason ?? null } : {}
      const [updated] = await tx
        .update(appointments)
        .set({ status: body.to, ...cancel, version: sql`${appointments.version} + 1`, updatedAt: now })
        .where(eq(appointments.id, id))
        .returning()
      await this.changed(tx, me, now, updated, from)
      // D-18 destroy step: an ended appointment keeps no E2EE room key.
      if (body.to === 'huy' || body.to === 'hoanTat')
        await tx.delete(videoE2eeKeys).where(eq(videoE2eeKeys.appointmentId, id))
      return { result: toAppointment(updated) }
    })
    if (outcome.denial) {
      const reason = move(outcome.from, body.to, outcome.denial)
      await this.record(me, 'appointment.transition', 'denied', about, reason)
      throw refusal(outcome.denial)
    }
    const { result } = outcome
    if (result.mode === 'video' && (result.status === 'huy' || result.status === 'hoanTat'))
      await this.closeRoom(me, result.id)
    return result
  }

  /**
   * Staff list (`appointment:manage`, D-12): scope in the WHERE clause, so totalItems counts in-scope rows (HZ-54).
   * `displayName` = card name — proposal from D-12, pending review-clinical (the other option is the code only).
   */
  async list(me: Me, now: Date, query: Query): Promise<AppointmentList> {
    const { rows, pagination } = await this.page(
      and(scopeFilter(me, now, appointments.patientId), ...filters(query)),
      query,
    )
    const cards = await patientCards(this.db, [...new Set(rows.map((r) => r.patientId))])
    const data = rows.flatMap((r) => {
      const card = cards.get(r.patientId)
      return card
        ? [{ ...toAppointment(r), patient: { id: r.patientId, code: card.code, displayName: card.name } }]
        : []
    })
    await this.record(me, 'appointment.list', 'ok', { detail: { count: data.length } })
    return { data, pagination }
  }

  /** One patient's appointments (`record:read`): missing or out-of-scope patient → 404, like `GET /patients/:id`. */
  async listForPatient(me: Me, now: Date, patientId: string, query: Query): Promise<PatientAppointmentList> {
    const card = (await patientCards(this.db, [patientId])).get(patientId)
    if (!card || !can(me, 'record:read', { id: patientId, teamId: card.teamId }, now)) {
      await this.record(me, 'appointment.list', 'denied', card ? { patientId } : { targetId: patientId })
      throw notFound()
    }
    const { rows, pagination } = await this.page(and(eq(appointments.patientId, patientId), ...filters(query)), query)
    await this.record(me, 'appointment.list', 'ok', { patientId, detail: { count: rows.length } })
    return { data: rows.map((r) => ({ ...toAppointment(r), bookedByMe: r.createdBy === me.id })), pagination }
  }

  /** One appointment (`record:read` on its patient, D-12) with two identifiers for the room header (D-38). */
  async findOne(me: Me, now: Date, id: string): Promise<AppointmentDetail> {
    const [row] = await this.db.select().from(appointments).where(eq(appointments.id, id))
    const card = row && (await patientCards(this.db, [row.patientId])).get(row.patientId)
    if (!row || !card || !can(me, 'record:read', { id: row.patientId, teamId: card.teamId }, now)) {
      await this.record(me, 'appointment.read', 'denied', row ? { patientId: row.patientId } : { targetId: id })
      throw notFound()
    }
    await this.record(me, 'appointment.read', 'ok', { patientId: row.patientId, targetId: id })
    return {
      ...toAppointment(row),
      patient: { id: row.patientId, code: card.code, fullName: card.name, dateOfBirth: card.dob },
    }
  }

  /**
   * FR-1302 (M4-L7a; D-04, D-05, D-06, D-35): LiveKit join token for room `appt-{id}`. Scope by `video:join` on the
   * appointment's patient (out of scope → 404), then the window on the server clock (`platform/clock`). Every issue and
   * refusal is audited with the access basis. Second device per D-20 (M4-L7c) via LiveKit `listParticipants`.
   */
  async videoToken(me: Me, dbNow: Date, appointmentId: string, device: string): Promise<VideoToken> {
    const livekit = livekitConfig(this.env)
    const [row] = await this.db.select().from(appointments).where(eq(appointments.id, appointmentId))
    // Lower case as stored: the room name, the key context and the webhook's patterns all use these ids.
    const id = row?.id ?? appointmentId
    const deviceId = device.toLowerCase()
    const card = row && (await patientCards(this.db, [row.patientId])).get(row.patientId)
    const audit = (outcome: 'ok' | 'denied', reason?: string) =>
      this.audit.record(this.db, {
        actor: actorOf(me),
        category: 'view',
        action: 'appointment.videoToken',
        outcome,
        reason,
        targetId: id,
        ...(row && { patientId: row.patientId }),
      })
    if (!row || !card || !can(me, 'video:join', { id: row.patientId, teamId: card.teamId }, dbNow)) {
      await audit('denied')
      throw notFound()
    }
    const basis = joinBasis(me, row.patientId, card.teamId)
    const now = clock.now().getTime()
    const config = this.videoConfig()
    const windowAt = (status: string) =>
      videoWindow({
        at: row.at.getTime(),
        status: status as AppointmentStatus,
        mode: row.mode as 'trucTiep' | 'video',
        now,
        config,
      })
    const windowClosed = async (reason: VideoWindowDenial) => {
      await audit('denied', `basis:${basis}:${reason}`)
      return new HttpException(
        {
          code: 'VIDEO_WINDOW_CLOSED',
          message: 'The video room is not open for this appointment',
          details: [{ path: 'reason', code: reason, message: 'The video room is not open for this appointment' }],
        },
        HttpStatus.FORBIDDEN,
      )
    }
    const window = windowAt(row.status)
    if (!window.open) throw await windowClosed(window.reason)
    // D-20 (OQ-091 interim, chưa duyệt): one device per account while it is in the room; the same device may rejoin.
    if (this.env.VIDEO_SECOND_DEVICE === 'deny' && (await this.rooms.otherDeviceIn(id, me.id, deviceId))) {
      await audit('denied', `basis:${basis}:otherDevice`)
      throw new HttpException(
        {
          code: 'SCOPE_DENIED',
          message: 'Another device of this account is in the room',
          details: [{ path: 'reason', code: 'otherDevice', message: 'Another device of this account is in the room' }],
        },
        HttpStatus.FORBIDDEN,
      )
    }
    // Only this call makes a room (LiveKit `auto_create: false`), so once `huy`/`hoanTat` deleted it no old token gets in.
    const lastExpiry = videoTokenExpiry(Number.POSITIVE_INFINITY, row.at.getTime(), config)
    await this.rooms.openRoom(id, Math.ceil((lastExpiry - now) / 1000))
    // D-18 (ADR-018 proposal, OQ-029 open): the room key goes only into this response, never the JWT, log or audit.
    const ready = await this.db.transaction(async (tx) => {
      // The appointment may have ended since the first read; a transition waits for this lock, then deletes room and key.
      const [{ status }] = await tx
        .select({ status: appointments.status })
        .from(appointments)
        .where(eq(appointments.id, id))
        .for('share')
      const still = windowAt(status)
      if (!still.open) return still
      const key = livekit.e2ee
        ? await videoRoomKey(tx, this.crypto, id, new Date(now), new Date(lastExpiry))
        : undefined
      return { open: true as const, key }
    })
    if (!ready.open) {
      await this.closeRoom(me, id)
      throw await windowClosed(ready.reason)
    }
    // Whole seconds: LiveKit counts `exp` from its own `Date.now()`; floor so it never outlives the D-06 bound.
    const expiry = Math.min(videoTokenExpiry(now, row.at.getTime(), config), grantEnd(me, row.patientId, basis))
    const ttl = Math.max(1, Math.floor((expiry - now) / 1000))
    const token = new AccessToken(livekit.apiKey, livekit.apiSecret, {
      identity: `${me.id}:${deviceId}`,
      name: displayName(me, row.patientId),
      ttl,
      attributes: { accountId: me.id, role: me.role, accessBasis: basis },
    })
    token.addGrant({ roomJoin: true, room: `appt-${id}`, canUpdateOwnMetadata: false })
    const jwt = await token.toJwt()
    const expiresAt = new Date(now + ttl * 1000)
    await audit('ok', `basis:${basis}`)
    return {
      token: jwt,
      url: livekit.publicUrl,
      roomName: `appt-${id}`,
      expiresAt: expiresAt.toISOString(),
      ...(ready.key && { e2ee: { key: ready.key } }),
    }
  }

  /**
   * FR-1302 (M4-L7b, D-36): who really joined/left room `appt-{id}`, from LiveKit's webhook. Signature checked by
   * `WebhookReceiver` with LIVEKIT_API_KEY/SECRET (D-32): missing/bad → 401 `webhookSignature`, nothing written.
   * LiveKit resends events: the event id goes into `video_webhook_events` in the audit's transaction, so a resend
   * (even a concurrent one) writes no second row. Account and access basis come from what L7a put in the token.
   */
  async livekitWebhook(body: unknown, authorization?: string): Promise<void> {
    const livekit = livekitConfig(this.env)
    const receiver = new WebhookReceiver(livekit.apiKey, livekit.apiSecret)
    const event = Buffer.isBuffer(body)
      ? await receiver.receive(body.toString('utf8'), authorization).catch(() => undefined)
      : undefined
    if (!event) throw authRequired('webhookSignature')
    const action = WEBHOOK_ACTIONS[event.event]
    if (!action) return
    const room = ROOM.exec(event.room?.name ?? '')
    const identity = IDENTITY.exec(event.participant?.identity ?? '')
    if (!room || !identity || !event.id) {
      // Event name only: room names and identities are ids, but nothing from the payload goes to the log.
      this.log.warn(`LiveKit ${event.event} ignored: room or identity not issued by this API`)
      return
    }
    const [, appointmentId] = room
    const [, accountId, deviceId] = identity
    const { role, accessBasis } = event.participant?.attributes ?? {}
    const [row] = await this.db
      .select({ patientId: appointments.patientId })
      .from(appointments)
      .where(eq(appointments.id, appointmentId))
    await this.db.transaction(async (tx) => {
      const fresh = await tx
        .insert(videoWebhookEvents)
        .values({ eventId: event.id })
        .onConflictDoNothing()
        .returning({ eventId: videoWebhookEvents.eventId })
      if (fresh.length === 0) return
      await this.audit.record(tx, {
        actor: { kind: role === 'caregiver' ? 'patientUser' : 'staff', id: accountId, ...(role && { role }) },
        category: 'view',
        action,
        outcome: 'ok',
        reason: `basis:${accessBasis ?? 'unknown'}`,
        targetId: appointmentId,
        device: deviceId,
        ...(row && { patientId: row.patientId }),
      })
    })
  }

  /**
   * D-11 (M4-L7c): after commit, `huy`/`hoanTat` deletes the room so nobody stays in it. A LiveKit failure never undoes
   * the saved transition: log without PHI and audit `video.roomCloseFailed` with the appointment id only (HZ-64
   * residual). No LiveKit env means no token was ever issued here, so there is no room to close.
   */
  private async closeRoom(me: Me, id: string) {
    if (!this.env.LIVEKIT_URL || !this.env.LIVEKIT_API_KEY || !this.env.LIVEKIT_API_SECRET) return
    try {
      await this.rooms.closeRoom(id)
    } catch {
      this.log.warn('LiveKit deleteRoom failed after an appointment ended')
      await this.audit.record(this.db, {
        actor: actorOf(me),
        category: 'edit',
        action: 'video.roomCloseFailed',
        outcome: 'denied',
        targetId: id,
      })
    }
  }

  private async page(where: SQL | undefined, { page, pageSize }: Query) {
    const [{ total }] = await this.db.select({ total: count() }).from(appointments).where(where)
    const rows = await this.db
      .select()
      .from(appointments)
      .where(where)
      .orderBy(asc(appointments.at), asc(appointments.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize)
    return { rows, pagination: { page, pageSize, totalItems: total, totalPages: Math.ceil(total / pageSize) } }
  }

  private record(
    me: Me,
    action: string,
    outcome: 'ok' | 'denied',
    extra: { patientId?: string; targetId?: string; detail?: { count: number } },
    reason?: string,
  ) {
    const category = reason ? 'edit' : 'view'
    return this.audit.record(this.db, { actor: actorOf(me), category, action, outcome, reason, ...extra })
  }

  /** Booking perms on the patient; missing or out-of-scope patient → 404 like the reads (D-07). */
  private async permsOn(
    me: Me,
    now: Date,
    patientId: string,
    action: string,
    denied: { patientId?: string; targetId?: string },
  ): Promise<Perm[]> {
    const card = (await patientCards(this.db, [patientId])).get(patientId)
    const patient = card && { id: patientId, teamId: card.teamId }
    if (!patient || !can(me, 'record:read', patient, now)) {
      await this.record(me, action, 'denied', card ? { ...denied, patientId } : denied)
      throw notFound()
    }
    return BOOKING_PERMS.filter((perm) => can(me, perm, patient, now))
  }

  /** Window from SRS 6.8 (OQ-050); TTL from env (D-06, OQ-090 interim, chưa duyệt). */
  private videoConfig(): VideoWindowConfig {
    return {
      ...VIDEO_WINDOW_UNAPPROVED,
      tokenMaxMs: this.env.VIDEO_TOKEN_MAX_MIN * 60_000,
      tokenAfterWindowMs: this.env.VIDEO_TOKEN_AFTER_WINDOW_MIN * 60_000,
    }
  }

  /** D-22, D-23 from env (OQ-030 interim, chưa duyệt). */
  private rules(): AppointmentRules {
    return {
      caregiverCancelLeadMs: this.env.APPOINTMENT_CAREGIVER_CANCEL_LEAD_MIN * 60_000,
      caregiverCancelPendingBookerOnly: this.env.APPOINTMENT_CAREGIVER_CANCEL_PENDING_BOOKER_ONLY,
    }
  }

  /** Audit `ok` and the domain event, both in the caller's transaction (D-10: ids and states only). */
  private async changed(tx: Tx, me: Me, now: Date, row: Row, from: AppointmentStatus | null) {
    const to = row.status as AppointmentStatus
    await this.audit.record(tx, {
      actor: actorOf(me),
      category: 'edit',
      action: from === null ? 'appointment.create' : 'appointment.transition',
      outcome: 'ok',
      patientId: row.patientId,
      targetId: row.id,
      reason: move(from, to),
    })
    await publish(tx, appointmentStatusChangedEvent, {
      id: randomUUID(),
      type: 'appointment.statusChanged.v1',
      version: 1,
      occurredAt: now.toISOString(),
      aggregateId: row.id,
      aggregateVersion: row.version,
      patientId: row.patientId,
      actor: { kind: actorOf(me).kind, id: me.id },
      correlationId: row.id,
      payload: { appointmentId: row.id, from, to },
    })
  }
}
