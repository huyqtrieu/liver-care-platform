import { z } from 'zod'
import { idSchema } from '../common/ids'
import { defineEvent } from './envelope'

/** FR-1208 (M5-L1): staff handled a report, so the family can be told "khoa đã xem". Id only. */
export const symptomReviewedEvent = defineEvent('symptom.reviewed', 1, z.strictObject({ reportId: idSchema }))
