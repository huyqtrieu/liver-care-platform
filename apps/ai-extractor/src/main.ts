import { extractionResultSchema } from '@liver-care/contracts'
import { mockOcrAdapter } from './mock-ocr.adapter.ts'

// shortcut: no transport until OQ-008 picks one (internal HTTP or a queue); the container only self-checks the adapter.
const result = await mockOcrAdapter.extract({ bytes: new Uint8Array(), mimeType: 'application/pdf' }, 'xetNghiem')
extractionResultSchema.parse(result)
console.log(`ai-extractor self-check ok: MockOcrAdapter, ${result.labs.length} labs`)
