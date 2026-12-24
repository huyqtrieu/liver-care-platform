// M3.6: internal HTTP server — service token, operational flag, size/MIME limits, schema-valid output (D3, NFR-071).
import assert from 'node:assert/strict'
import { request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'
import { errorEnvelopeSchema, extractionResultSchema, MAX_UPLOAD_BYTES } from '@liver-care/contracts'
import { type Env, loadEnv } from '../src/env.ts'
import { MOCK_ADAPTER_VERSION, mockOcrAdapter } from '../src/mock-ocr.adapter.ts'
import type { OcrProvider } from '../src/ocr-provider.ts'
import { createExtractorServer } from '../src/server.ts'

const TOKEN = 'test-only-ai-extractor-token-0123456789'
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46])

const start = async (env: Env, provider: OcrProvider | null = mockOcrAdapter) => {
  const server = createExtractorServer(env, provider)
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  return { server, base: `http://127.0.0.1:${(server.address() as AddressInfo).port}` }
}

let on: Awaited<ReturnType<typeof start>>
let off: Awaited<ReturnType<typeof start>>
before(async () => {
  on = await start(loadEnv({ AI_EXTRACTOR_TOKEN: TOKEN, AI_EXTRACTOR_ENABLED: 'true' }))
  off = await start(loadEnv({ AI_EXTRACTOR_TOKEN: TOKEN }))
})
after(() => {
  on.server.close()
  off.server.close()
})

const post = (base: string, init: { token?: string; type?: string; kind?: string; body?: BodyInit } = {}) =>
  fetch(`${base}/extract?kind=${init.kind ?? 'xetNghiem'}`, {
    method: 'POST',
    headers: {
      'content-type': init.type ?? 'application/pdf',
      ...(init.token === undefined ? {} : { authorization: `Bearer ${init.token}` }),
    },
    body: init.body ?? PDF,
  })

const expectError = async (res: Response, status: number, code: string) => {
  assert.equal(res.status, status)
  const body = errorEnvelopeSchema.parse(await res.json())
  assert.equal(body.code, code)
}

test('correct token, flag on: 200 with a schema-valid result carrying adapterVersion', async () => {
  const res = await post(on.base, { token: TOKEN })
  assert.equal(res.status, 200)
  const result = extractionResultSchema.parse(await res.json())
  assert.equal(result.adapterVersion, MOCK_ADAPTER_VERSION)
  assert.ok(result.labs.length > 0)
  assert.ok(result.identity && result.sheetDate && result.quality)
})

test('missing or wrong token: 401 AUTH_REQUIRED', async () => {
  await expectError(await post(on.base), 401, 'AUTH_REQUIRED')
  await expectError(await post(on.base, { token: 'wrong' }), 401, 'AUTH_REQUIRED')
  await expectError(await post(on.base, { token: `${TOKEN}x` }), 401, 'AUTH_REQUIRED')
})

test('flag off: 503 SERVICE_UNAVAILABLE even with the right token', async () => {
  await expectError(await post(off.base, { token: TOKEN }), 503, 'SERVICE_UNAVAILABLE')
})

test('no OCR provider: 503 and health off even with the flag on (ADR-019)', async () => {
  const none = await start(loadEnv({ AI_EXTRACTOR_TOKEN: TOKEN, AI_EXTRACTOR_ENABLED: 'true' }), null)
  try {
    await expectError(await post(none.base, { token: TOKEN }), 503, 'SERVICE_UNAVAILABLE')
    assert.deepEqual(await (await fetch(`${none.base}/health`)).json(), { enabled: false })
  } finally {
    none.server.close()
  }
})

test('OCR_PROVIDER: unset or empty = none; mock refused in production; unknown refused', () => {
  const env = { AI_EXTRACTOR_TOKEN: TOKEN }
  assert.equal(loadEnv(env).OCR_PROVIDER, undefined)
  assert.equal(loadEnv({ ...env, OCR_PROVIDER: '' }).OCR_PROVIDER, undefined)
  assert.equal(loadEnv({ ...env, OCR_PROVIDER: 'mock' }).OCR_PROVIDER, 'mock')
  assert.throws(() => loadEnv({ ...env, OCR_PROVIDER: 'mock', NODE_ENV: 'production' }), /OCR_PROVIDER/)
  assert.doesNotThrow(() => loadEnv({ ...env, NODE_ENV: 'production' }))
  assert.throws(() => loadEnv({ ...env, OCR_PROVIDER: 'other' }), /OCR_PROVIDER/)
})

test('health needs no token and reports the flag', async () => {
  assert.deepEqual(await (await fetch(`${on.base}/health`)).json(), { enabled: true })
  assert.deepEqual(await (await fetch(`${off.base}/health`)).json(), { enabled: false })
})

// The server answers and closes without reading an oversized body, so a client still uploading may see a reset
// before the reply (status 0 here): read with node:http, which keeps the reply when it arrives first.
const postRaw = (base: string, headers: Record<string, string | number>, chunks: Uint8Array[]) =>
  new Promise<{ status: number; body: unknown }>((resolve, reject) => {
    const req = request(`${base}/extract?kind=xetNghiem`, { method: 'POST', headers }, (res) => {
      let text = ''
      res.on('data', (c: Buffer) => (text += c))
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body: JSON.parse(text) }))
    })
    req.on('error', (e: NodeJS.ErrnoException) =>
      e.code === 'ECONNRESET' || e.code === 'EPIPE' ? resolve({ status: 0, body: null }) : reject(e),
    )
    req.flushHeaders()
    for (const c of chunks) req.write(c)
    if (!headers['content-length']) req.end()
  })

test('body over 20 MB: 413, whether declared or streamed', async () => {
  const auth = { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/pdf' }
  const declared = await postRaw(on.base, { ...auth, 'content-length': MAX_UPLOAD_BYTES + 1 }, [])
  assert.equal(declared.status, 413)
  assert.equal(errorEnvelopeSchema.parse(declared.body).code, 'BAD_REQUEST')
  const streamed = await postRaw(on.base, auth, [new Uint8Array(MAX_UPLOAD_BYTES), new Uint8Array(1)])
  assert.ok([413, 0].includes(streamed.status), `streamed: ${streamed.status}`)
})

test('MIME outside the allowlist, unknown kind or empty body: 400', async () => {
  await expectError(await post(on.base, { token: TOKEN, type: 'image/gif' }), 400, 'VALIDATION_FAILED')
  await expectError(await post(on.base, { token: TOKEN, kind: 'diagnosis' }), 400, 'VALIDATION_FAILED')
  await expectError(await post(on.base, { token: TOKEN, body: new Uint8Array() }), 400, 'VALIDATION_FAILED')
})

test('unknown route: 404', async () => {
  await expectError(await fetch(`${on.base}/extract`), 404, 'NOT_FOUND')
})

test('env: short token refused, flag off by default, error names the variable only', () => {
  assert.throws(
    () => loadEnv({ AI_EXTRACTOR_TOKEN: 'short-secret' }),
    (e: Error) => {
      assert.match(e.message, /AI_EXTRACTOR_TOKEN/)
      assert.ok(!e.message.includes('short-secret'))
      return true
    },
  )
  assert.equal(loadEnv({ AI_EXTRACTOR_TOKEN: TOKEN }).AI_EXTRACTOR_ENABLED, false)
  assert.equal(loadEnv({ AI_EXTRACTOR_TOKEN: TOKEN }).PORT, 3300)
})
