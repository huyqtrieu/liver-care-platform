// M4-L4: LiveKit env (FR-1301, FR-1304 — D-15, D-16, D-32; HZ-65). Dev-only placeholder values.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'vitest'
import { TEST_ENV } from './env.mjs'

const require = createRequire(import.meta.url)
const { livekitConfig, parseEnv } = require('../dist/platform/env.js')

const LIVEKIT = {
  LIVEKIT_URL: 'http://livekit:7880',
  LIVEKIT_PUBLIC_URL: 'ws://192.168.1.10:7880',
  LIVEKIT_API_KEY: 'devkey',
  LIVEKIT_API_SECRET: 'test-only-livekit-secret-0123456789',
}
// Production also needs real S3 values since M3.3a; they are not under test here.
const PROD_S3 = { S3_SECRET_KEY: 'prod-secret-from-vault', S3_PUBLIC_ENDPOINT: 'https://s3.example.invalid' }
const PROD_LIVEKIT = { ...LIVEKIT, LIVEKIT_PUBLIC_URL: 'wss://video.example.invalid' }
const PROD = { ...TEST_ENV, ...PROD_S3, NODE_ENV: 'production', REDIS_URL: 'rediss://:pw@valkey:6380' }

test('D-16 rejects LiveKit Cloud hosts in both URLs, accepts look-alike domains', () => {
  for (const name of ['LIVEKIT_URL', 'LIVEKIT_PUBLIC_URL']) {
    for (const bad of ['livekit.cloud', 'wss://livekit.cloud', 'wss://x.livekit.cloud', 'https://A.LiveKit.Cloud./rtc'])
      assert.throws(() => parseEnv({ ...TEST_ENV, ...LIVEKIT, [name]: bad }), new RegExp(name))
    for (const ok of ['wss://notlivekit.cloud.vn', 'wss://livekit.cloud.vn', 'ws://localhost:7880'])
      assert.equal(parseEnv({ ...TEST_ENV, ...LIVEKIT, [name]: ok })[name], ok)
  }
  assert.throws(() => parseEnv({ ...TEST_ENV, LIVEKIT_URL: 'ftp://livekit:7880' }), /LIVEKIT_URL/)
})

test('LiveKit secret needs 32 characters; the error never echoes it', () => {
  const short = 'x'.repeat(31)
  assert.throws(
    () => parseEnv({ ...TEST_ENV, ...LIVEKIT, LIVEKIT_API_SECRET: short }),
    (err) => /LIVEKIT_API_SECRET/.test(err.message) && !err.message.includes(short),
  )
  assert.doesNotThrow(() => parseEnv({ ...TEST_ENV, ...LIVEKIT, LIVEKIT_API_SECRET: 'x'.repeat(32) }))
})

test('D-32 LiveKit vars are optional outside production, required in production', () => {
  const env = parseEnv(TEST_ENV)
  assert.equal(env.LIVEKIT_URL, undefined)
  assert.equal(env.VIDEO_E2EE_ENABLED, false)
  assert.doesNotThrow(() => parseEnv({ ...TEST_ENV, NODE_ENV: 'development' }))
  assert.doesNotThrow(() => parseEnv({ ...PROD, ...PROD_LIVEKIT }))
  for (const name of Object.keys(LIVEKIT)) {
    const { [name]: _, ...missing } = PROD_LIVEKIT
    assert.throws(() => parseEnv({ ...PROD, ...missing }), new RegExp(`${name}: required in production`))
  }
})

test('production refuses the repo dev secret and a public URL without TLS (NFR-016)', () => {
  const dev = 'dev-only-livekit-secret-not-for-prod'
  assert.throws(() => parseEnv({ ...PROD, ...PROD_LIVEKIT, LIVEKIT_API_SECRET: dev }), /LIVEKIT_API_SECRET/)
  assert.throws(() => parseEnv({ ...PROD, ...LIVEKIT }), /LIVEKIT_PUBLIC_URL/)
  assert.doesNotThrow(() => parseEnv({ ...TEST_ENV, ...LIVEKIT, LIVEKIT_API_SECRET: dev }))
})

test('D-15 VIDEO_E2EE_ENABLED=true only in development/test until OQ-029 closes (HZ-65)', () => {
  for (const NODE_ENV of ['development', 'test'])
    assert.equal(parseEnv({ ...TEST_ENV, NODE_ENV, VIDEO_E2EE_ENABLED: 'true' }).VIDEO_E2EE_ENABLED, true)
  assert.throws(() => parseEnv({ ...PROD, ...LIVEKIT, VIDEO_E2EE_ENABLED: 'true' }), /VIDEO_E2EE_ENABLED/)
  assert.equal(parseEnv({ ...PROD, ...PROD_LIVEKIT, VIDEO_E2EE_ENABLED: 'false' }).VIDEO_E2EE_ENABLED, false)
})

test('livekitConfig: 503 SERVICE_UNAVAILABLE when any LiveKit var is missing, else the config', () => {
  for (const name of Object.keys(LIVEKIT)) {
    const { [name]: _, ...missing } = LIVEKIT
    assert.throws(
      () => livekitConfig(parseEnv({ ...TEST_ENV, ...missing })),
      (err) => err.getStatus() === 503 && err.getResponse().code === 'SERVICE_UNAVAILABLE',
    )
  }
  assert.deepEqual(livekitConfig(parseEnv({ ...TEST_ENV, ...LIVEKIT })), {
    url: LIVEKIT.LIVEKIT_URL,
    publicUrl: LIVEKIT.LIVEKIT_PUBLIC_URL,
    apiKey: LIVEKIT.LIVEKIT_API_KEY,
    apiSecret: LIVEKIT.LIVEKIT_API_SECRET,
    e2ee: false,
  })
})

test('D-06 token TTL env (M4-L7a, OQ-090 interim — chưa duyệt): defaults 120/60 min, configurable, validated', () => {
  const env = parseEnv(TEST_ENV)
  assert.equal(env.VIDEO_TOKEN_MAX_MIN, 120)
  assert.equal(env.VIDEO_TOKEN_AFTER_WINDOW_MIN, 60)
  const set = parseEnv({ ...TEST_ENV, VIDEO_TOKEN_MAX_MIN: '90', VIDEO_TOKEN_AFTER_WINDOW_MIN: '0' })
  assert.equal(set.VIDEO_TOKEN_MAX_MIN, 90)
  assert.equal(set.VIDEO_TOKEN_AFTER_WINDOW_MIN, 0)
  for (const [name, bad] of [
    ['VIDEO_TOKEN_MAX_MIN', '0'],
    ['VIDEO_TOKEN_MAX_MIN', '1.5'],
    ['VIDEO_TOKEN_AFTER_WINDOW_MIN', '-1'],
  ])
    assert.throws(() => parseEnv({ ...TEST_ENV, [name]: bad }), new RegExp(name))
})
