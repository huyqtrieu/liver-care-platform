import type {
  DocKind,
  DocumentList,
  DocumentView,
  MedicalDocument,
  UploadMime,
  UploadUrlResponse,
} from '@liver-care/contracts'
import { uploadFormParts } from '@liver-care/core'
import { File } from 'expo-file-system'
import { api } from './client'

/** M3.15 (FR-401, FR-1101..1104): the caregiver's documents of one record, on the real API. */
export const patientDocuments = (patientId: string, kind?: 'polling') =>
  api<DocumentList>(`/v1/patients/${encodeURIComponent(patientId)}/documents?pageSize=50`, { kind })
export const documentViewUrl = (id: string) => api<DocumentView>(`/v1/documents/${encodeURIComponent(id)}/view-url`)

/** Storage refused the form (expired policy, too large); this failure never reaches the API. */
export class StorageUploadError extends Error {
  readonly status = 0
  readonly code = 'STORAGE_REJECTED'
}

/** A picked image or PDF. `blob` only on Expo web (the picker hands over a File); a phone posts the file at `uri`. */
export type PickedFile = { uri: string; name: string; mime: UploadMime; size: number; blob?: Blob }

// A large scan on a weak connection takes minutes; a dead one must still end.
const UPLOAD_TIMEOUT_MS = 180_000

// NFR-032 needs a fresh UUID per upload; Hermes may lack crypto.randomUUID, uniqueness is all the key needs.
export const idempotencyKey = () =>
  globalThis.crypto?.randomUUID?.() ??
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })

/**
 * FR-1102 three steps: presigned POST from the API, the file straight to storage (policy fields first), then
 * `complete` with one Idempotency-Key. The record comes only from `patientId`; the server binds the object key (HZ-61).
 */
export async function uploadDocument(patientId: string, kind: DocKind, f: PickedFile): Promise<MedicalDocument> {
  const slot = await api<UploadUrlResponse>('/v1/documents/upload-url', {
    body: { patientId, kind, mime: f.mime, size: f.size },
  })
  const form = new FormData()
  // expo/fetch refuses React Native's `{ uri, name, type }` parts; it reads the bytes of an expo-file-system File.
  const part = f.blob ?? new File(f.uri)
  for (const [k, v] of uploadFormParts(slot.fields, part)) form.append(k, v)
  const put = await fetch(slot.uploadUrl, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
  }).catch(() => null)
  if (!put?.ok) throw new StorageUploadError('STORAGE_REJECTED')
  return api<MedicalDocument>(`/v1/documents/${encodeURIComponent(slot.documentId)}/complete`, {
    method: 'POST',
    body: {},
    headers: { 'idempotency-key': idempotencyKey() },
  })
}
