import type {
  DocKind,
  DocumentExtraction,
  DocumentList,
  DocumentView,
  MedicalDocument,
  ReviewDecisionBody,
  UploadMime,
  UploadUrlResponse,
} from '@liver-care/contracts'
import { uploadFormParts } from '@liver-care/core'
import { bff } from './fetch'

/** FR-401, FR-1101..1104 (M3.12) through the BFF. */
export const patientDocuments = (patientId: string, kind?: 'polling') =>
  bff<DocumentList>(`/api/v1/patients/${patientId}/documents?pageSize=50`, { kind })
export const documentViewUrl = (id: string) => bff<DocumentView>(`/api/v1/documents/${id}/view-url`)
export const rescanDocument = (id: string) => bff<MedicalDocument>(`/api/v1/documents/${id}/rescan`, { body: {} })
/** FR-402/FR-407 (M3.12b): the only way the web reads a sheet; the api worker calls ai-extractor (GAP-20). */
export const requestExtraction = (id: string) => bff<MedicalDocument>(`/api/v1/documents/${id}/extract`, { body: {} })
export const documentExtraction = (id: string) => bff<DocumentExtraction>(`/api/v1/documents/${id}/extraction`)
/** FR-404 per-value review (M3.13); the api re-checks identity, units, dialysis and the version (M3.11). */
export const decideDocument = (id: string, body: ReviewDecisionBody) =>
  bff<MedicalDocument>(`/api/v1/documents/${id}/decisions`, { body })

/** The browser posts straight to storage; this failure never reaches the API. */
export class StorageUploadError extends Error {}

/**
 * FR-1102 three steps: presigned POST from the API, the file straight to storage (policy fields before the file, or
 * S3 rejects the form), then `complete` with one Idempotency-Key so a repeated click cannot make two documents.
 */
export async function uploadDocument(patientId: string, kind: DocKind, file: File) {
  const slot = await bff<UploadUrlResponse>('/api/v1/documents/upload-url', {
    body: { patientId, kind, mime: file.type as UploadMime, size: file.size },
  })
  const form = new FormData()
  for (const [k, v] of uploadFormParts(slot.fields, file)) form.append(k, v)
  const put = await fetch(slot.uploadUrl, { method: 'POST', body: form }).catch(() => null)
  if (!put?.ok) throw new StorageUploadError('STORAGE_REJECTED')
  return bff<MedicalDocument>(`/api/v1/documents/${slot.documentId}/complete`, {
    body: {},
    headers: { 'idempotency-key': crypto.randomUUID() },
  })
}
