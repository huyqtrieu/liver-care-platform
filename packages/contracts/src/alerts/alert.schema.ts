import { z } from 'zod'
import { isoDateTimeSchema } from '../common/datetime'
import { idSchema, patientIdSchema } from '../common/ids'
import { pageQuerySchema, paginatedSchema } from '../common/pagination'
import { symptomReportDetailSchema } from '../patients/symptom-report.schema'

/** SRS 4.1e. */
export const alertStatusSchema = z.enum(['open', 'acknowledged', 'resolved'])
export type AlertStatus = z.infer<typeof alertStatusSchema>

/** Danger alert of one symptom report (FR-1207, SRS 4 `DangerAlert`). */
export const alertSchema = z.object({
  id: idSchema,
  reportId: idSchema,
  patientId: patientIdSchema,
  status: alertStatusSchema,
  /** 1-based step of the escalation chain. */
  level: z.number().int().min(1),
  /** When the server stored the report; waiting time counts from here. */
  receivedAt: isoDateTimeSchema,
  /** Device time of the report; hours before `receivedAt` = it waited on the phone. Null when not sent. */
  reportedAt: isoDateTimeSchema.nullable(),
  /** Next escalation; `null` while `open` = no policy loaded, so nothing will escalate (D-09). */
  escalateAt: isoDateTimeSchema.nullable(),
  /** `open` and either waiting for T or longer or already past level 1; always false without a policy. */
  overdue: z.boolean(),
  /** The chain ran out with no acknowledgement: phone the ward ("cần gọi điện", D-13). */
  exhausted: z.boolean(),
  acknowledgement: z
    .object({
      by: z.string().min(1),
      at: isoDateTimeSchema,
      /** False when that person is locked, no longer active or lost access to the record (HZ-68). */
      stillResponsible: z.boolean(),
    })
    .nullable(),
  version: z.number().int().min(1),
})
export type AlertResult = z.infer<typeof alertSchema>

export const alertListItemSchema = alertSchema.extend({
  patient: z.object({ id: patientIdSchema, code: z.string().min(1), displayName: z.string().min(1) }),
})
export type AlertListItem = z.infer<typeof alertListItemSchema>

export const alertParamsSchema = z.object({ id: idSchema }).strict()

/** `GET /alerts`; unknown params → 400. */
export const alertListQuerySchema = pageQuerySchema.extend({ status: alertStatusSchema.optional() }).strict()
export type AlertListQuery = z.input<typeof alertListQuerySchema>
export const alertListSchema = paginatedSchema(alertListItemSchema)
export type AlertList = z.infer<typeof alertListSchema>

/** Counts in the caller's scope, read straight from the tables, never from events (FR-205). */
export const alertSummarySchema = z.object({
  /** False = T and the rota are not loaded: alerts show but do not escalate (HZ-67). */
  policyConfigured: z.boolean(),
  /** False = the chain has an on-duty level and no shift covers this moment (HZ-67). */
  rotaCoversNow: z.boolean(),
  open: z.number().int().min(0),
  overdue: z.number().int().min(0),
  /** `open` without a deadline. */
  noDeadline: z.number().int().min(0),
  exhausted: z.number().int().min(0),
  /** `open` with a deadline that passed minutes ago: the escalation clock is not moving them (HZ-43, HZ-52). */
  stalled: z.number().int().min(0),
  /** Acknowledged but not handled yet. */
  acknowledged: z.number().int().min(0),
  /** Of those, the ones whose acknowledger can no longer act: nobody is looking after them (HZ-68). */
  unattended: z.number().int().min(0),
  /** Reports stored without a severity (HZ-70). */
  unclassifiedReports: z.number().int().min(0),
  /** Unhandled "caution" reports: nothing escalates them, somebody has to look (OQ-035). */
  cautionReports: z.number().int().min(0),
})
export type AlertSummary = z.infer<typeof alertSummarySchema>

/**
 * `timeout` = people were told and did not acknowledge in time; `passedOn` = the level before had nobody;
 * `noRecipient` = this level has nobody; `repeat` = the chain ran out, told again.
 */
export const escalationCauseSchema = z.enum(['timeout', 'passedOn', 'noRecipient', 'repeat'])
export type EscalationCause = z.infer<typeof escalationCauseSchema>

/** A step up the chain. It says the level was reached, never that anybody was told. */
export const alertEscalationSchema = z.object({
  level: z.number().int().min(1),
  /** Who the level was at that time; the chain may change later. */
  target: z.enum(['team', 'onDuty', 'head']),
  cause: escalationCauseSchema,
  recipientCount: z.number().int().min(0),
  at: isoDateTimeSchema,
})
export type AlertEscalation = z.infer<typeof alertEscalationSchema>

/**
 * One hand-over to push or SMS (D-15, FR-1206). `handed`: the provider took it, which is not the same as read. `failed`:
 * refused, no phone or no number; somebody may have to call.
 */
export const alertSendSchema = z.object({
  channel: z.enum(['push', 'sms']),
  level: z.number().int().min(1),
  handed: z.number().int().min(0),
  failed: z.number().int().min(0),
  at: isoDateTimeSchema,
})
export type AlertSend = z.infer<typeof alertSendSchema>

/** `GET /alerts/{id}` (D-17): everything staff need to act, so no screen has to open the full record. */
export const alertDetailSchema = alertSchema.extend({
  ...symptomReportDetailSchema.shape,
  escalations: z.array(alertEscalationSchema),
  sends: z.array(alertSendSchema),
})
export type AlertDetail = z.infer<typeof alertDetailSchema>
