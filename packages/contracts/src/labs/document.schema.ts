import { z } from 'zod'
import { isoDateSchema, isoDateTimeSchema } from '../common/datetime'
import { idSchema, patientIdSchema } from '../common/ids'
import { pageQuerySchema, paginatedSchema } from '../common/pagination'
import { docKindSchema, extractedLabSchema, pageQualitySchema, readIdentitySchema } from './extraction.schema'

/** FR-1101: GIF and every other type is refused — no clinical need for animated images. */
export const uploadMimeSchema = z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
export type UploadMime = z.infer<typeof uploadMimeSchema>

/** FR-1101 / SRS 6.8: 20 MB per file (same bytes as the prototype route). The storage policy enforces it too. */
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024
/** SRS 6.8: presigned POST and GET expire after 60 seconds. */
export const PRESIGNED_URL_TTL_SECONDS = 60

/** SRS 4.1c scan axis. `failed` = scan timed out or the scanner was down; only `failed` can be rescanned. */
export const scanStatusSchema = z.enum(['pending', 'clean', 'infected', 'failed'])
export type ScanStatus = z.infer<typeof scanStatusSchema>

/** SRS 4.1c AI axis; leaves `none` only when scanStatus = clean. `rejected` = staff discarded the AI result. */
export const aiStatusSchema = z.enum(['none', 'reading', 'extracted', 'approved', 'rejected', 'failed'])
export type AiStatus = z.infer<typeof aiStatusSchema>

export const documentParamsSchema = z.object({ id: idSchema }).strict()
export type DocumentParams = z.infer<typeof documentParamsSchema>

/** NFR-032: client-generated UUID; a repeat within 24 h returns the first result. */
export const idempotencyHeaderSchema = z.object({ 'idempotency-key': z.uuid() })

/* ---------------- Upload (FR-1101, FR-1102) ---------------- */

export const uploadUrlBodySchema = z
  .object({
    patientId: patientIdSchema,
    kind: docKindSchema,
    mime: uploadMimeSchema,
    /** Declared bytes; the storage policy (`content-length-range`) is what actually enforces the cap. */
    size: z.number().int().min(1).max(MAX_UPLOAD_BYTES),
  })
  .strict()
export type UploadUrlBody = z.infer<typeof uploadUrlBodySchema>

/** Presigned POST: the client posts `fields` (before the file) to `uploadUrl`. The object key is server-made (UUID). */
export const uploadUrlResponseSchema = z.object({
  documentId: idSchema,
  uploadUrl: z.url(),
  fields: z.record(z.string(), z.string()),
  expiresAt: isoDateTimeSchema,
})
export type UploadUrlResponse = z.infer<typeof uploadUrlResponseSchema>

/** `complete` takes no body: the server uses the key bound to `documentId` and ignores any client key (HZ-61). */
export const completeUploadBodySchema = z.object({}).strict()

/* ---------------- Document ---------------- */

export const medicalDocumentSchema = z.object({
  id: idSchema,
  patientId: patientIdSchema,
  kind: docKindSchema,
  mime: uploadMimeSchema,
  size: z.number().int().min(1).max(MAX_UPLOAD_BYTES),
  uploadedAt: isoDateTimeSchema,
  uploadedBy: z.enum(['caregiver', 'staff']),
  scanStatus: scanStatusSchema,
  ai: aiStatusSchema,
  /** Optimistic concurrency for review decisions (HZ-37). */
  version: z.number().int().min(1),
})
export type MedicalDocument = z.infer<typeof medicalDocumentSchema>

export const documentListQuerySchema = pageQuerySchema
export type DocumentListQuery = z.input<typeof documentListQuerySchema>
export const patientDocumentsParamsSchema = z.object({ id: patientIdSchema }).strict()
export const documentListSchema = paginatedSchema(medicalDocumentSchema)
export type DocumentList = z.infer<typeof documentListSchema>

/** FR-1104: short presigned GET, only for clean documents. */
export const documentViewSchema = z.object({ url: z.url(), expiresAt: isoDateTimeSchema })
export type DocumentView = z.infer<typeof documentViewSchema>

/* ---------------- Extraction read (FR-402, FR-404, FR-405) ---------------- */

/** Why a value must be checked against the source: confidence < 0.8 (FR-405), or a PELD/MELD input (D6). */
export const reviewFlagSchema = z.enum(['lowConfidence', 'scoreInput'])

export const extractedValueSchema = extractedLabSchema.extend({
  id: idSchema,
  flags: z.array(reviewFlagSchema),
  /** Undecided values stay `extracted` on the document (partial review allowed). */
  decision: z.enum(['pending', 'approved', 'rejected']),
})
export type ExtractedValue = z.infer<typeof extractedValueSchema>

export const documentExtractionSchema = z.object({
  documentId: idSchema,
  ai: aiStatusSchema,
  version: z.number().int().min(1),
  values: z.array(extractedValueSchema),
  findings: z.string().nullable(),
  identity: readIdentitySchema.nullable(),
  sheetDate: isoDateSchema.nullable(),
  quality: pageQualitySchema.nullable(),
  adapterVersion: z.string().nullable(),
})
export type DocumentExtraction = z.infer<typeof documentExtractionSchema>
