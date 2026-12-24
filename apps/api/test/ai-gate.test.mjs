// M3.8a: @AiGate() answers 503 SERVICE_UNAVAILABLE before auth when ai-extractor is unset, off or unreachable
// (FR-406/FR-407, D3). A fake ai-extractor on node:http; no DB (the requests stop at the gate or at AuthGuard).
import './env.mjs'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { Controller, Post } = require('@nestjs/common')
const { Test } = require('@nestjs/testing')
const { errorEnvelopeSchema } = require('@liver-care/contracts')
const { AppModule } = require('../dist/app.module.js')
const { configureApp } = require('../dist/app.setup.js')
const { AiGate } = require('../dist/common/ai-gate.decorator.js')
const { RequirePerm } = require('../dist/common/require-perm.decorator.js')

/** Test-only gated route; no real route uses @AiGate() before M3.8. */
class GatedController {
  extract() {
    return { ran: true }
  }
}
Controller('gated')(GatedController)
const desc = Object.getOwnPropertyDescriptor(GatedController.prototype, 'extract')
for (const d of [Post(), AiGate(), RequirePerm('document:approve')]) d(GatedController.prototype, 'extract', desc)

// Fake ai-extractor: `mode` drives GET /health; `hits` counts the calls.
const fake = { mode: 'enabled', hits: 0 }
const extractor = createServer((req, res) => {
  if (req.url !== '/health') return res.writeHead(404).end()
  fake.hits++
  if (fake.mode === 'hang') return
  res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ enabled: fake.mode === 'enabled' }))
})
let extractorUrl

beforeAll(async () => {
  await new Promise((resolve) => extractor.listen(0, '127.0.0.1', resolve))
  extractorUrl = `http://127.0.0.1:${extractor.address().port}`
})
afterAll(() => {
  extractor.closeAllConnections()
  extractor.close()
})

/** Boots the app with AI_EXTRACTOR_URL = `aiUrl` (undefined = unset); fresh guard cache per app. */
async function withApp(aiUrl, fn) {
  if (aiUrl === undefined) delete process.env.AI_EXTRACTOR_URL
  else process.env.AI_EXTRACTOR_URL = aiUrl
  fake.hits = 0
  const moduleRef = await Test.createTestingModule({ imports: [AppModule], controllers: [GatedController] }).compile()
  const app = configureApp(moduleRef.createNestApplication({ logger: false }))
  await app.listen(0, '127.0.0.1')
  try {
    await fn(await app.getUrl())
  } finally {
    await app.close()
    delete process.env.AI_EXTRACTOR_URL
  }
}

const post = async (url) => {
  const res = await fetch(`${url}/v1/gated`, { method: 'POST' })
  return { status: res.status, body: errorEnvelopeSchema.parse(await res.json()) }
}
const assertUnavailable = ({ status, body }) => {
  assert.equal(status, 503)
  assert.equal(body.code, 'SERVICE_UNAVAILABLE')
  assert.equal(body.message, 'Dịch vụ đọc tài liệu tạm ngừng')
}

test('AI_EXTRACTOR_URL unset → 503 before auth (no token sent), no health call', () =>
  withApp(undefined, async (url) => {
    assertUnavailable(await post(url))
    assert.equal(fake.hits, 0)
  }))

test('health reports disabled → 503', () => {
  fake.mode = 'disabled'
  return withApp(extractorUrl, async (url) => assertUnavailable(await post(url)))
})

test('health unreachable → 503', () =>
  // Port 9 (discard) on loopback: nothing listens, the connection is refused.
  withApp('http://127.0.0.1:9', async (url) => assertUnavailable(await post(url))))

test('health times out → 503', () => {
  fake.mode = 'hang'
  return withApp(extractorUrl, async (url) => assertUnavailable(await post(url)))
}, 10_000)

test('health enabled → the gate passes and AuthGuard answers 401; one health call within the TTL', () => {
  fake.mode = 'enabled'
  return withApp(extractorUrl, async (url) => {
    for (let i = 0; i < 3; i++) {
      const res = await post(url)
      assert.equal(res.status, 401)
      assert.equal(res.body.code, 'AUTH_REQUIRED')
    }
    assert.equal(fake.hits, 1)
  })
})

test('routes without @AiGate() never call the health endpoint', () => {
  fake.mode = 'disabled'
  return withApp(extractorUrl, async (url) => {
    assert.equal((await fetch(`${url}/health`)).status, 200)
    assert.equal((await fetch(`${url}/v1/patients`)).status, 401)
    assert.equal(fake.hits, 0)
  })
})
