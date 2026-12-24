import type { UploadMime } from '@liver-care/contracts'

const at = (b: Uint8Array, offset: number, sig: readonly number[]) => sig.every((x, i) => b[offset + i] === x)
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0))

/** Bytes `readHead` must fetch to tell every allowed type apart. */
export const MAGIC_BYTES = 16

/** D9 / ADR-006: does the file start with the signature of the MIME declared at `upload-url`? */
export const matchesMime = (mime: UploadMime, head: Uint8Array): boolean => {
  switch (mime) {
    case 'image/jpeg':
      return at(head, 0, [0xff, 0xd8, 0xff])
    case 'image/png':
      return at(head, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    case 'image/webp':
      return at(head, 0, ascii('RIFF')) && at(head, 8, ascii('WEBP'))
    case 'application/pdf':
      return at(head, 0, ascii('%PDF-'))
  }
}
