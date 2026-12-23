import { type ExtractedLabInput, extractionResultSchema } from '@liver-care/contracts'
import type { OcrProvider } from './ocr-provider.ts'

// Synthetic sheet for dev/CI (ADR-015): invented values, never from client-docs/. Includes the cases the review
// flow must handle — a unit as printed, no unit, an unreadable number (null, not guessed), a qualitative result.
const LAB_SHEET: ExtractedLabInput[] = [
  {
    key: 'bilirubin',
    value: 85.2,
    text: null,
    unit: 'µmol/L',
    sourceText: 'Bilirubin toàn phần   85.2   µmol/L   (3.4 - 20.5)',
    confidence: 0.97,
  },
  {
    key: 'albumin',
    value: 32,
    text: null,
    unit: 'g/L',
    sourceText: 'Albumin   32   g/L   (35 - 52)',
    confidence: 0.95,
  },
  { key: 'inr', value: 1.4, text: null, unit: null, sourceText: 'INR   1.4', confidence: 0.9 },
  { key: 'alt', value: null, text: null, unit: 'U/L', sourceText: 'ALT (GPT)   ▒▒   U/L', confidence: 0.3 },
  { key: 'hbsag', value: null, text: 'Âm tính', unit: null, sourceText: 'HBsAg   Âm tính', confidence: 0.92 },
]

/** No network, no thresholds: returns the synthetic sheet for lab kinds, nothing for other kinds. */
export const mockOcrAdapter: OcrProvider = {
  async extract(_file, kind) {
    return extractionResultSchema.parse({ labs: kind === 'xetNghiem' ? structuredClone(LAB_SHEET) : [] })
  },
}
