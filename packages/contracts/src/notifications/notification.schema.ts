import { z } from 'zod'
import { isoDateTimeSchema } from '../common/datetime'
import { idSchema, patientIdSchema } from '../common/ids'
import { cursorPageSchema, cursorQuerySchema } from '../common/pagination'

/** Kinds a family can receive (FR-1208, D-26); staff read danger alerts from `GET /alerts`. */
export const notificationKindSchema = z.enum(['reportSeen', 'appointmentChanged', 'resultsReady', 'documentRejected'])
export type NotificationKindValue = z.infer<typeof notificationKindSchema>

/** `GET /me/notifications` (M5-L16b), newest first: that something happened, not what or about whom. */
export const notificationSchema = z.object({
  id: idSchema,
  kind: notificationKindSchema,
  createdAt: isoDateTimeSchema,
  readAt: isoDateTimeSchema.nullable(),
})
export type Notification = z.infer<typeof notificationSchema>
export const notificationListSchema = cursorPageSchema(notificationSchema).extend({ unread: z.number().int().min(0) })
export type NotificationList = z.infer<typeof notificationListSchema>
export const notificationListQuerySchema = cursorQuerySchema

/**
 * `POST /me/notifications/{id}/open`: which record and thing it is about, only while the caller may read that record.
 * Marks it read. Staff reach it by tapping a push (M5-L18), so their danger alerts open here too.
 */
export const notificationParamsSchema = z.object({ id: idSchema }).strict()
export const notificationDetailSchema = notificationSchema.extend({
  kind: z.enum([...notificationKindSchema.options, 'dangerAlert']),
  patientId: patientIdSchema,
  patientName: z.string().min(1),
  targetId: idSchema,
})
export type NotificationDetail = z.infer<typeof notificationDetailSchema>
