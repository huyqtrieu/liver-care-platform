import { loadEnv } from './env.ts'
import { mockOcrAdapter } from './mock-ocr.adapter.ts'
import { createExtractorServer } from './server.ts'

// D17: M3 ships with MockOcrAdapter only; BvOcrAdapter waits for OQ-009/OQ-023.
const env = loadEnv()
const server = createExtractorServer(env, mockOcrAdapter)
server.listen(env.PORT, () =>
  console.log(
    `ai-extractor listening on :${env.PORT} (MockOcrAdapter, extraction ${env.AI_EXTRACTOR_ENABLED ? 'on' : 'off'})`,
  ),
)
process.on('SIGTERM', () => server.close())
