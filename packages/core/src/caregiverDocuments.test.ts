// M3.15 (FR-1101, FR-1102, HZ-61): caregiver upload decisions on mobile.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  caregiverDocumentActions,
  caregiverDocumentError,
  documentsDenied,
  uploadFileProblem,
  uploadFormParts,
} from './caregiverDocuments.ts'

test('only a full link with consent uploads; a view link reads with an explanation', () => {
  assert.deepEqual(caregiverDocumentActions({ level: 'full', consentNeeded: false }), { canUpload: true })
  const view = caregiverDocumentActions({ level: 'view', consentNeeded: false })
  assert.equal(view.canUpload, false)
  assert.match(view.note ?? '', /chỉ xem/)
  assert.equal(caregiverDocumentActions({ level: 'full', consentNeeded: true }).canUpload, false)
})

test('policy fields go before the file, in the order the API gave them', () => {
  const file = { uri: 'file:///a.pdf' }
  const parts = uploadFormParts({ key: 'k', policy: 'p', 'x-amz-signature': 's' }, file)
  assert.deepEqual(
    parts.map(([k]) => k),
    ['key', 'policy', 'x-amz-signature', 'file'],
  )
  assert.equal(parts.at(-1)?.[1], file)
})

test('file checks: allowed types, known size, 20 MB cap', () => {
  assert.equal(uploadFileProblem({ mime: 'application/pdf', size: 1000 }), undefined)
  assert.equal(uploadFileProblem({ mime: 'image/jpeg', size: 20 * 1024 * 1024 }), undefined)
  assert.ok(uploadFileProblem({ mime: 'image/gif', size: 10 }))
  assert.ok(uploadFileProblem({ mime: undefined, size: 10 }))
  assert.ok(uploadFileProblem({ mime: 'image/png', size: 0 }))
  assert.ok(uploadFileProblem({ mime: 'image/png', size: 20 * 1024 * 1024 + 1 }))
})

test('403 on upload explains the view link; 403 and 404 on read say the same and are denied', () => {
  assert.match(caregiverDocumentError({ status: 403, code: 'SCOPE_DENIED' }, 'upload'), /chỉ xem/)
  const forbidden = caregiverDocumentError({ status: 403, code: 'SCOPE_DENIED' }, 'read')
  assert.equal(caregiverDocumentError({ status: 404, code: 'NOT_FOUND' }, 'read'), forbidden)
  assert.equal(caregiverDocumentError({ status: 404, code: 'NOT_FOUND' }, 'view'), forbidden)
  assert.ok(documentsDenied({ status: 403 }) && documentsDenied({ status: 404 }))
  assert.equal(documentsDenied({ status: 503 }), false)
  assert.match(caregiverDocumentError({ status: 409, code: 'DOCUMENT_NOT_CLEAN' }, 'view'), /chưa xem được/)
  assert.match(caregiverDocumentError({ status: 0, code: 'STORAGE_REJECTED' }, 'upload'), /Kho lưu trữ/)
})
