// M1 F1: env fail-fast (ARC-09), validation envelope (SEC-11), /v1 prefix — all through configureApp, as main.ts (TL-12).

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'vitest'
import { TEST_ENV } from './env.mjs'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { Body, Controller, Post } = require('@nestjs/common')
const { Test } = require('@nestjs/testing')
const { createZodDto } = require('nestjs-zod')
const { z } = require('zod')
const { AppModule } = require('../dist/app.module.js')
const { configureApp } = require('../dist/app.setup.js')
const { parseEnv } = require('../dist/platform/env.js')
const { Public } = require('../dist/common/public.decorator.js')

test('parseEnv accepts the test env and decodes the AES key', () => {
  const env = parseEnv(TEST_ENV)
  assert.equal(env.AES_KEY_CURRENT.length, 32)
  assert.equal(env.PORT, 3200)
})

test('missing or invalid env names every bad variable and never its value', () => {
  const bad = { ...TEST_ENV, JWT_ACCESS_SECRET: 'hunter2-short', AES_KEY_CURRENT: 'c2hvcnQ=' }
  delete bad.DATABASE_URL
  assert.throws(
    () => parseEnv(bad),
    (err) => {
      for (const name of ['DATABASE_URL', 'JWT_ACCESS_SECRET', 'AES_KEY_CURRENT'])
        assert.match(err.message, new RegExp(name))
      assert.doesNotMatch(err.message, /hunter2|c2hvcnQ/)
      return true
    },
  )
})

test('BR-4 parseEnv decodes the HMAC key and token pepper to 32 bytes', () => {
  const env = parseEnv(TEST_ENV)
  assert.equal(env.PHONE_HMAC_KEY.length, 32)
  assert.equal(env.TOKEN_HASH_PEPPER.length, 32)
})

test('BR-4 missing or invalid key → error names the variable, never the value', () => {
  for (const name of ['PHONE_HMAC_KEY', 'TOKEN_HASH_PEPPER']) {
    const missing = { ...TEST_ENV }
    delete missing[name]
    assert.throws(() => parseEnv(missing), new RegExp(name))
    for (const value of ['change-me', 'c2hvcnQ=']) {
      // One bad key next to two valid ones must not reach the pairwise check (it would see a string, not bytes).
      assert.throws(
        () => parseEnv({ ...TEST_ENV, [name]: value }),
        (err) => {
          assert.ok(err.message.startsWith('Invalid environment'))
          assert.match(err.message, new RegExp(name))
          assert.ok(!err.message.includes(value))
          return true
        },
      )
    }
  }
})

test('BR-4 any two equal keys → error names both variables, never the value', () => {
  const pairs = [
    ['AES_KEY_CURRENT', 'PHONE_HMAC_KEY'],
    ['AES_KEY_CURRENT', 'TOKEN_HASH_PEPPER'],
    ['PHONE_HMAC_KEY', 'TOKEN_HASH_PEPPER'],
  ]
  for (const [a, b] of pairs) {
    const value = TEST_ENV[a]
    assert.throws(
      () => parseEnv({ ...TEST_ENV, [b]: value }),
      (err) => {
        assert.match(err.message, new RegExp(a))
        assert.match(err.message, new RegExp(b))
        assert.ok(!err.message.includes(value))
        return true
      },
    )
  }
})

// Production needs real S3 values (M3.3a); the dev defaults are refused there.
const PROD_S3 = { S3_SECRET_KEY: 'prod-secret-from-vault', S3_PUBLIC_ENDPOINT: 'https://s3.example.invalid' }
// LiveKit vars are required in production (M4-L4, D-32).
const PROD_LIVEKIT = {
  LIVEKIT_URL: 'http://livekit:7880',
  LIVEKIT_PUBLIC_URL: 'wss://video.example.invalid',
  LIVEKIT_API_KEY: 'k',
  LIVEKIT_API_SECRET: 'test-only-livekit-secret-0123456789',
}

test('Valkey URL must carry a password (AUTH), and rediss:// in production', () => {
  assert.throws(() => parseEnv({ ...TEST_ENV, REDIS_URL: 'redis://127.0.0.1:6379' }), /REDIS_URL/)
  assert.throws(() => parseEnv({ ...TEST_ENV, NODE_ENV: 'production' }), /REDIS_URL/)
  assert.doesNotThrow(() =>
    parseEnv({
      ...TEST_ENV,
      ...PROD_S3,
      ...PROD_LIVEKIT,
      NODE_ENV: 'production',
      REDIS_URL: 'rediss://:pw@valkey:6380',
    }),
  )
})

test('ADR-019 key store: valkey by default; the in-memory one is refused in production', () => {
  assert.equal(parseEnv(TEST_ENV).KEY_STORE_BACKEND, 'valkey')
  assert.equal(parseEnv({ ...TEST_ENV, KEY_STORE_BACKEND: 'memory' }).KEY_STORE_BACKEND, 'memory')
  assert.throws(
    () => parseEnv({ ...TEST_ENV, NODE_ENV: 'production', KEY_STORE_BACKEND: 'memory' }),
    /KEY_STORE_BACKEND: must not be memory/,
  )
})

test('M3.5a clamd env: dev defaults match docker-compose clamav; provisional 60 s scan timeout', () => {
  const env = parseEnv(TEST_ENV)
  assert.deepEqual([env.CLAMAV_HOST, env.CLAMAV_PORT, env.CLAMAV_SCAN_TIMEOUT_MS], ['localhost', 3310, 60_000])
  assert.throws(() => parseEnv({ ...TEST_ENV, CLAMAV_PORT: '70000' }), /CLAMAV_PORT/)
})

test('M3.3a S3 env: dev defaults match MinIO; production rejects the dev secret and a non-https public endpoint', () => {
  const { S3_ENDPOINT, S3_PUBLIC_ENDPOINT, ...noS3 } = TEST_ENV
  const dev = parseEnv(noS3)
  assert.equal(dev.S3_BUCKET, 'liver-care')
  assert.equal(dev.S3_PUBLIC_ENDPOINT, 'http://localhost:9000')
  const prod = { ...TEST_ENV, ...PROD_LIVEKIT, NODE_ENV: 'production', REDIS_URL: 'rediss://:pw@valkey:6380' }
  assert.throws(
    () => parseEnv({ ...prod, S3_PUBLIC_ENDPOINT: 'http://s3.example.invalid' }),
    (err) => {
      assert.match(err.message, /S3_SECRET_KEY/)
      assert.match(err.message, /S3_PUBLIC_ENDPOINT/)
      assert.doesNotMatch(err.message, /liver-care-dev-secret/)
      return true
    },
  )
  assert.doesNotThrow(() => parseEnv({ ...prod, ...PROD_S3 }))
  assert.throws(() => parseEnv({ ...TEST_ENV, S3_ENDPOINT: 'ftp://minio:9000' }), /S3_ENDPOINT/)
})

test('M3.8a AI env: URL optional (empty = unset); production rejects the dev token only when the URL is set', () => {
  const dev = parseEnv(TEST_ENV)
  assert.equal(dev.AI_EXTRACTOR_URL, undefined)
  assert.equal(dev.AI_EXTRACT_TIMEOUT_MS, 30_000)
  assert.equal(parseEnv({ ...TEST_ENV, AI_EXTRACTOR_URL: '' }).AI_EXTRACTOR_URL, undefined)
  assert.throws(() => parseEnv({ ...TEST_ENV, AI_EXTRACTOR_URL: 'ftp://ai:3300' }), /AI_EXTRACTOR_URL/)
  assert.throws(() => parseEnv({ ...TEST_ENV, AI_EXTRACTOR_TOKEN: 'short' }), /AI_EXTRACTOR_TOKEN/)
  const prod = {
    ...TEST_ENV,
    ...PROD_S3,
    ...PROD_LIVEKIT,
    NODE_ENV: 'production',
    REDIS_URL: 'rediss://:pw@valkey:6380',
  }
  assert.doesNotThrow(() => parseEnv(prod))
  const withUrl = { ...prod, AI_EXTRACTOR_URL: 'http://ai-extractor:3300' }
  assert.throws(
    () => parseEnv(withUrl),
    (err) => {
      assert.match(err.message, /AI_EXTRACTOR_TOKEN/)
      assert.doesNotMatch(err.message, /dev-only-ai-extractor-token/)
      return true
    },
  )
  assert.doesNotThrow(() => parseEnv({ ...withUrl, AI_EXTRACTOR_TOKEN: 'p'.repeat(40) }))
})

// Test-only controller, decorated by hand (.mjs has no decorator syntax): POST /v1/echo validates a zod DTO.
class EchoDto extends createZodDto(z.object({ name: z.string().min(2), age: z.number().int() }).strict()) {}
class EchoController {
  echo(body) {
    return body
  }
}
Reflect.defineMetadata('design:paramtypes', [EchoDto], EchoController.prototype, 'echo')
Body()(EchoController.prototype, 'echo', 0)
Post()(EchoController.prototype, 'echo', Object.getOwnPropertyDescriptor(EchoController.prototype, 'echo'))
Controller('echo')(EchoController)
Public()(EchoController)

async function withApp(fn) {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule], controllers: [EchoController] }).compile()
  const app = configureApp(moduleRef.createNestApplication({ logger: false }))
  await app.listen(0, '127.0.0.1')
  try {
    await fn(await app.getUrl())
  } finally {
    await app.close()
  }
}

const post = (url, body) =>
  fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

test('invalid body → 400 VALIDATION_FAILED with field names, no echoed values', () =>
  withApp(async (url) => {
    const res = await post(`${url}/v1/echo`, { name: 'x', age: 'hunter2-PHI', extra: 'secret-PHI' })
    assert.equal(res.status, 400)
    const text = await res.text()
    assert.doesNotMatch(text, /hunter2|secret-PHI/)
    const body = JSON.parse(text)
    assert.equal(body.code, 'VALIDATION_FAILED')
    assert.deepEqual(body.details.map((d) => d.path).sort(), ['', 'age', 'name'])
    for (const d of body.details) assert.equal(typeof d.code, 'string')
  }))

test('valid body passes the global pipe', () =>
  withApp(async (url) => {
    const res = await post(`${url}/v1/echo`, { name: 'An', age: 3 })
    assert.equal(res.status, 201)
    assert.deepEqual(await res.json(), { name: 'An', age: 3 })
  }))

test('/health stays outside /v1; business routes live under /v1', () =>
  withApp(async (url) => {
    assert.equal((await fetch(`${url}/health`)).status, 200)
    assert.equal((await fetch(`${url}/v1/health`)).status, 404)
    // M5-R4: no database here, so not ok; and it says nothing more.
    const alerts = await fetch(`${url}/health/alerts`)
    assert.equal(alerts.status, 503)
    assert.deepEqual(await alerts.json(), { ok: false })
    assert.equal((await fetch(`${url}/v1/health/alerts`)).status, 404)
    assert.equal((await fetch(`${url}/v1/patients`)).status, 401)
    assert.equal((await fetch(`${url}/patients`)).status, 404)
  }))

// Review fixes: framework/library error messages can echo request content (PHI) → never passed through (SEC-11).
test('malformed JSON → 400 without echoing the body', () =>
  withApp(async (url) => {
    const res = await fetch(`${url}/v1/echo`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"name": NguyenVanA-PHI}',
    })
    assert.equal(res.status, 400)
    const text = await res.text()
    assert.doesNotMatch(text, /NguyenVanA/)
    assert.equal(JSON.parse(text).code, 'VALIDATION_FAILED')
  }))

test('unknown route → 404 without echoing path or query', () =>
  withApp(async (url) => {
    const res = await fetch(`${url}/v1/x-PHI?name=NguyenVanA`)
    assert.equal(res.status, 404)
    const text = await res.text()
    assert.doesNotMatch(text, /NguyenVanA|x-PHI/)
    assert.equal(JSON.parse(text).code, 'NOT_FOUND')
  }))

test('oversized body → 413 BAD_REQUEST, not VALIDATION_FAILED', () =>
  withApp(async (url) => {
    const res = await post(`${url}/v1/echo`, { name: 'x'.repeat(200_000), age: 1 })
    assert.equal(res.status, 413)
    assert.equal((await res.json()).code, 'BAD_REQUEST')
  }))

test('a code outside the contract enum is replaced, its message dropped', () => {
  const { HttpException } = require('@nestjs/common')
  const { HttpExceptionFilter } = require('../dist/common/http-exception.filter.js')
  const { errorEnvelopeSchema } = require('@liver-care/contracts')
  let body
  const res = {
    status() {
      return this
    },
    json(b) {
      body = b
    },
  }
  new HttpExceptionFilter().catch(new HttpException({ code: 'ECONNRESET', message: 'socket 10.0.0.5 hung up' }, 400), {
    switchToHttp: () => ({ getResponse: () => res }),
  })
  assert.equal(body.code, 'VALIDATION_FAILED')
  assert.doesNotMatch(body.message, /10\.0\.0\.5/)
  assert.ok(errorEnvelopeSchema.safeParse(body).success)
})
