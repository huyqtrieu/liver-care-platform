import { z } from 'zod'
import { idSchema } from '../common/ids'
import { defineEvent } from './envelope'

// M3 document/AI flow (ADR-017 §4): payloads carry ids and states only, never values; `labs` owns both tables (D2).
// Names are camelCase like the existing events: the envelope regex has no '-', so M3-BRD's `lab.extract-requested`
// is `lab.extractRequested`.

/** FR-1102: `complete` created the document (`scanStatus: pending`); the scan consumer picks it up. */
export const documentUploadedEvent = defineEvent('document.uploaded', 1, z.object({ documentId: idSchema }))

/** FR-1103: scan result. `clean` + valid `aiReading` → extraction job (D27). */
export const documentScannedEvent = defineEvent(
  'document.scanned',
  1,
  z.object({ documentId: idSchema, scanStatus: z.enum(['clean', 'infected', 'failed']) }),
)

/** FR-407: staff asked for a (re)read after all gates passed; same handler as `document.scanned.v1` (D27). */
export const labExtractRequestedEvent = defineEvent('lab.extractRequested', 1, z.object({ documentId: idSchema }))

/** FR-402: values stored as `extracted`, waiting for review; nothing entered the record yet. */
export const labExtractedEvent = defineEvent('lab.extracted', 1, z.object({ documentId: idSchema }))

/** FR-404 / FR-408: values entered the record as approved `lab_results`. `documentId` null for manual entry. */
export const labApprovedEvent = defineEvent(
  'lab.approved',
  1,
  z.object({ labResultIds: z.array(idSchema).min(1).max(200), documentId: idSchema.nullable() }),
)
