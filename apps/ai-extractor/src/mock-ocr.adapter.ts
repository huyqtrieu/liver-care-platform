import { type ExtractedLabInput, type ExtractionResultInput, extractionResultSchema } from '@liver-care/contracts'
import type { OcrProvider } from './ocr-provider.ts'

/** NFR-071: recorded with every read so a result can be traced to the adapter that produced it. */
export const MOCK_ADAPTER_VERSION = 'mock-ocr/1.0.0'

// Synthetic sheet for dev/CI (ADR-015): invented values, never from client-docs/. Includes the cases the review
// flow must handle — a unit as printed, no unit, an unreadable number (null, not guessed), a qualitative result.
// `ref` and `flag` are copied from the printed row (H/L/+), never computed from the value.
const LAB_SHEET: ExtractedLabInput[] = [
  {
    key: 'bilirubin',
    value: 85.2,
    text: null,
    unit: 'µmol/L',
    sourceText: 'Bilirubin toàn phần   85.2   µmol/L   (3.4 - 20.5)   H',
    confidence: 0.97,
    ref: '(3.4 - 20.5)',
    flag: 'high',
    page: 0,
  },
  {
    key: 'albumin',
    value: 32,
    text: null,
    unit: 'g/L',
    sourceText: 'Albumin   32   g/L   (35 - 52)   L',
    confidence: 0.95,
    ref: '(35 - 52)',
    flag: 'low',
    page: 0,
  },
  { key: 'inr', value: 1.4, text: null, unit: null, sourceText: 'INR   1.4', confidence: 0.9, page: 0 },
  { key: 'alt', value: null, text: null, unit: 'U/L', sourceText: 'ALT (GPT)   ▒▒   U/L', confidence: 0.3, page: 1 },
  {
    key: 'hbsag',
    value: null,
    text: 'Âm tính',
    unit: null,
    sourceText: 'HBsAg   Âm tính   (Âm tính)',
    confidence: 0.92,
    ref: '(Âm tính)',
    page: 1,
  },
]

// Synthetic header block: no real person; the api compares it with the record (HZ-18).
const HEADER: ExtractionResultInput = {
  labs: [],
  identity: {
    name: 'NGUYỄN VĂN MẪU',
    dob: '2020-01-15',
    birthYear: 2020,
    code: 'BN-000000',
    sourceText: 'Họ tên: NGUYỄN VĂN MẪU   Ngày sinh: 15/01/2020   Mã BN: BN-000000',
  },
  sheetDate: '2026-12-01',
  quality: 'ok',
  adapterVersion: MOCK_ADAPTER_VERSION,
}

/** No network, no thresholds: the synthetic lab sheet for lab kinds; a printed conclusion line for other kinds. */
export const mockOcrAdapter: OcrProvider = {
  async extract(_file, kind) {
    return extractionResultSchema.parse(
      kind === 'xetNghiem'
        ? { ...structuredClone(HEADER), labs: structuredClone(LAB_SHEET) }
        : { ...structuredClone(HEADER), findings: 'Kết luận: mẫu tổng hợp cho môi trường phát triển.' },
    )
  },
}
