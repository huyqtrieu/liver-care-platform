import { MAX_UPLOAD_BYTES, type MyRecords, uploadMimeSchema } from '@liver-care/contracts'

/**
 * M3.15 (FR-401, FR-1101, HZ-61): the caregiver's document decisions on the real API, shared logic for the mobile
 * Results screen. The API decides again on every call (`document:upload` needs an `active` `full` link). Wording: proposal.
 */
type LinkRecord = Pick<MyRecords['data'][number], 'level' | 'consentNeeded'>

export function caregiverDocumentActions(r: LinkRecord): { canUpload: boolean; note?: string } {
  if (r.consentNeeded) return { canUpload: false, note: 'Cần đồng ý sử dụng cho hồ sơ này trước khi tải tài liệu.' }
  if (r.level === 'view')
    return {
      canUpload: false,
      note: 'Liên kết của bạn chỉ xem: xem được tài liệu, không tải lên được. Người có liên kết đầy đủ sẽ tải lên.',
    }
  return { canUpload: true }
}

const MIMES: readonly string[] = uploadMimeSchema.options

/** Checked before asking for an upload slot; the storage policy enforces the size again. */
export function uploadFileProblem(f: { mime?: string; size?: number }): string | undefined {
  if (!f.mime || !MIMES.includes(f.mime)) return 'Chỉ nhận ảnh JPG, PNG, WEBP hoặc tệp PDF.'
  if (!f.size) return 'Không đọc được tệp. Chọn lại.'
  if (f.size > MAX_UPLOAD_BYTES) return 'Tệp quá 20 MB.'
  return undefined
}

/** FR-1102: storage reads the presigned policy fields before the file, so the file part always goes last. */
export const uploadFormParts = <F>(fields: Record<string, string>, file: F): [string, string | F][] => [
  ...Object.entries(fields),
  ['file', file],
]

/**
 * Text for a failed document call. 403 and 404 say the same thing, so a record or document outside the caregiver's
 * links is never confirmed to exist; server text is never shown.
 */
export function caregiverDocumentError(e: { status: number; code?: string }, during: 'read' | 'upload' | 'view') {
  if (e.code === 'STORAGE_REJECTED')
    return 'Kho lưu trữ không nhận tệp (đường tải hết hạn hoặc tệp quá 20 MB). Thử lại.'
  if (e.status === 0) return 'Không kết nối được máy chủ. Thử lại.'
  if (e.code === 'AUTH_REQUIRED') return 'Phiên đăng nhập đã hết. Đăng nhập lại.'
  if (e.code === 'CONSENT_REQUIRED') return 'Cần đồng ý sử dụng cho hồ sơ này trước.'
  if (e.status === 403 && during === 'upload') return 'Liên kết của bạn chỉ xem, không tải lên được tài liệu.'
  if (e.status === 403 || e.status === 404) return 'Bạn không có quyền xem tài liệu của hồ sơ này.'
  if (e.code === 'DOCUMENT_NOT_CLEAN') return 'Tệp chưa quét virus xong hoặc không sạch, chưa xem được.'
  if (e.status === 503) return 'Dịch vụ tạm ngừng. Thử lại sau ít phút.'
  if (e.status === 400) return 'Tệp không hợp lệ. Chỉ nhận JPG, PNG, WEBP, PDF, tối đa 20 MB.'
  return 'Có lỗi khi xử lý tài liệu. Thử lại.'
}

/** A read the caregiver may not make: the screen shows only the message, never a list kept from before. */
export const documentsDenied = (e: { status: number }) => e.status === 403 || e.status === 404
