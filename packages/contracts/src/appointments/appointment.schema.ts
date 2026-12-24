import { z } from 'zod'
import { isoDateSchema, isoDateTimeSchema } from '../common/datetime'
import { idSchema, patientIdSchema } from '../common/ids'
import { pageQuerySchema, paginatedSchema } from '../common/pagination'

/** SRS 4 `VisitKind`; matches packages/core/src/types.ts. */
export const visitKindSchema = z.enum(['taiKham', 'tuVanGhep', 'bilan', 'xetNghiem'])
export type VisitKindValue = z.infer<typeof visitKindSchema>
export const appointmentModeSchema = z.enum(['trucTiep', 'video'])
export type AppointmentMode = z.infer<typeof appointmentModeSchema>
/** SRS 4.1a; `hoanTat` and `huy` are terminal. */
export const appointmentStatusSchema = z.enum(['choXacNhan', 'daXacNhan', 'hoanTat', 'huy'])
export type AppointmentStatus = z.infer<typeof appointmentStatusSchema>

/** SRS 4 `Appointment` (M4-L1, FR-601). */
export const appointmentSchema = z.object({
  id: idSchema,
  patientId: patientIdSchema,
  at: isoDateTimeSchema,
  kind: visitKindSchema,
  mode: appointmentModeSchema,
  status: appointmentStatusSchema,
  /** Staff display name, set by staff; no patient data. */
  with: z.string().nullable(),
  reason: z.string().nullable(),
  /** Account id of whoever cancelled (caregiver or staff). */
  cancelledBy: idSchema.nullable(),
  cancelReason: z.string().nullable(),
  /** Optimistic concurrency (SRS 4): stale version on write → 409 VERSION_CONFLICT. */
  version: z.number().int().min(1),
})
export type AppointmentResult = z.infer<typeof appointmentSchema>

/** Staff list row (D-12): `displayName` = card name or the code only, minimum PHI (proposal, waiting review-clinical). */
export const appointmentListItemSchema = appointmentSchema.extend({
  patient: z.object({ id: patientIdSchema, code: z.string().min(1), displayName: z.string().min(1) }),
})
export type AppointmentListItem = z.infer<typeof appointmentListItemSchema>

/** One appointment with two identifiers for the room header (D-38). */
export const appointmentDetailSchema = appointmentSchema.extend({
  patient: z.object({
    id: patientIdSchema,
    code: z.string().min(1),
    fullName: z.string().min(1),
    dateOfBirth: isoDateSchema,
  }),
})
export type AppointmentDetail = z.infer<typeof appointmentDetailSchema>

export const appointmentParamsSchema = z.object({ id: idSchema }).strict()

/** `GET /appointments` and `GET /patients/{id}/appointments` (D-12, ADR-010); unknown params → 400. */
export const appointmentListQuerySchema = pageQuerySchema
  .extend({
    status: appointmentStatusSchema.optional(),
    from: isoDateTimeSchema.optional(),
    to: isoDateTimeSchema.optional(),
  })
  .strict()
export type AppointmentListQuery = z.input<typeof appointmentListQuerySchema>
export const appointmentListSchema = paginatedSchema(appointmentListItemSchema)
export type AppointmentList = z.infer<typeof appointmentListSchema>
/** Per-patient row (M4-L9): `bookedByMe` = the caller booked it, so the app hides a cancel the API refuses (D-22). */
export const patientAppointmentSchema = appointmentSchema.extend({ bookedByMe: z.boolean() })
export type PatientAppointment = z.infer<typeof patientAppointmentSchema>
export const patientAppointmentListSchema = paginatedSchema(patientAppointmentSchema)
export type PatientAppointmentList = z.infer<typeof patientAppointmentListSchema>

/** `POST /appointments`: caregiver (`appointment:request`) or staff (`appointment:manage`); new status = `choXacNhan`. */
export const appointmentCreateBodySchema = z.strictObject({
  patientId: patientIdSchema,
  at: isoDateTimeSchema,
  kind: visitKindSchema,
  mode: appointmentModeSchema,
  reason: z.string().trim().min(1).max(500).optional(),
})
export type AppointmentCreateBody = z.input<typeof appointmentCreateBodySchema>

/** `POST /appointments/{id}/status` (SRS 4.1a): staff cancel needs `reason` (checked by the state machine, D-08). */
export const appointmentTransitionBodySchema = z.strictObject({
  to: z.enum(['daXacNhan', 'hoanTat', 'huy']),
  reason: z.string().trim().min(1).max(500).optional(),
  version: z.number().int().min(1),
})
export type AppointmentTransitionBody = z.input<typeof appointmentTransitionBodySchema>

/**
 * `details[].code` of 403 VIDEO_WINDOW_CLOSED (`early`/`late`/`notConfirmed`/`notVideo`) and of 403 SCOPE_DENIED for a
 * second device (`otherDevice`, D-20). Encoded as `details: [{path: 'reason', code, message}]` (D-05).
 */
export const videoDeniedReasonSchema = z.enum(['early', 'late', 'notConfirmed', 'notVideo', 'otherDevice'])
export type VideoDeniedReason = z.infer<typeof videoDeniedReasonSchema>

/** `POST /appointments/{id}/video-token` (D-04): one id per installed app, so two devices do not kick each other. */
export const videoTokenBodySchema = z.strictObject({ deviceId: idSchema })
export type VideoTokenBody = z.input<typeof videoTokenBodySchema>

export const videoTokenSchema = z.object({
  /** LiveKit JWT; never logged. */
  token: z.string().min(1),
  /** LIVEKIT_PUBLIC_URL. */
  url: z.string().min(1),
  /** `appt-{id}`. */
  roomName: z.string().regex(/^appt-[0-9a-f-]{36}$/),
  expiresAt: isoDateTimeSchema,
  /** Only when VIDEO_E2EE_ENABLED (D-15, off by default); shared room key per D-18 — proposal, waiting OQ-029. Never logged. */
  e2ee: z.object({ key: z.string().min(1) }).optional(),
})
export type VideoToken = z.infer<typeof videoTokenSchema>

/**
 * Documentation shape of LiveKit's `WebhookEvent` (M4-L7b, D-36), the fields the API reads. The API parses the raw body
 * with `WebhookReceiver` of livekit-server-sdk after checking the signature, not with this schema.
 */
export const livekitWebhookEventSchema = z.looseObject({
  id: z.string(),
  event: z.string(),
  room: z.looseObject({ name: z.string() }).optional(),
  participant: z
    .looseObject({ identity: z.string(), attributes: z.record(z.string(), z.string()).optional() })
    .optional(),
})
