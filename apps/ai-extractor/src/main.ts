import { type Env, loadEnv } from './env.ts'
import { mockOcrAdapter } from './mock-ocr.adapter.ts'
import type { OcrProvider } from './ocr-provider.ts'
import { createExtractorServer } from './server.ts'

// One line per adapter; the hospital's waits for its API spec (D17, OQ-009/OQ-023).
const PROVIDERS: Record<NonNullable<Env['OCR_PROVIDER']>, OcrProvider> = { mock: mockOcrAdapter }

const env = loadEnv()
const server = createExtractorServer(env, env.OCR_PROVIDER ? PROVIDERS[env.OCR_PROVIDER] : null)
server.listen(env.PORT, () =>
  console.log(
    `ai-extractor listening on :${env.PORT} (OCR provider: ${env.OCR_PROVIDER ?? 'none'}, extraction ${env.AI_EXTRACTOR_ENABLED ? 'on' : 'off'})`,
  ),
)
process.on('SIGTERM', () => server.close())
