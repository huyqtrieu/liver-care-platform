import { z } from 'zod'

/** Timestamp: ISO 8601 with offset — matches `new Date().toISOString()` (ends in 'Z'). */
export const isoDateTimeSchema = z.iso.datetime({ offset: true })
export type IsoDateTime = z.infer<typeof isoDateTimeSchema>

/** Plain date YYYY-MM-DD (dob, dose days…). */
export const isoDateSchema = z.iso.date()
export type IsoDate = z.infer<typeof isoDateSchema>
