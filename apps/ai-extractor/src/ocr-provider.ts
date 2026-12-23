import type { DocKind, ExtractionResult } from '@liver-care/contracts'

/** A document the worker hands over after the virus scan came back clean (scanStatus = clean). */
export type SourceFile = { bytes: Uint8Array; mimeType: string }

/**
 * ADR-015 port: changing the OCR server only changes the adapter. Adapters return data that parses with
 * `extractionResultSchema` — read, never inferred, no diagnosis (FR-403).
 */
export type OcrProvider = {
  extract(file: SourceFile, kind: DocKind): Promise<ExtractionResult>
}
