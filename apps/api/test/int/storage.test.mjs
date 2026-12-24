// M3.3a: S3 storage adapter on the compose MinIO (ADR-006, SRS 6.8: 20 MB, 60 s). Per-run private bucket; synthetic bytes.

import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, describe, test } from 'vitest'
import { TEST_ENV } from '../env.mjs'

const require = createRequire(import.meta.url)
const { CreateBucketCommand, DeleteBucketCommand, DeleteObjectsCommand, ListObjectsV2Command, S3Client } =
  require('@aws-sdk/client-s3')
const { MAX_UPLOAD_BYTES } = require('@liver-care/contracts')
const { parseEnv } = require('../../dist/platform/env.js')
const { createStorage } = require('../../dist/platform/storage.js')

const env = { ...parseEnv(TEST_ENV), S3_BUCKET: `liver-care-it-${randomBytes(4).toString('hex')}` }
const admin = new S3Client({
  endpoint: env.S3_ENDPOINT,
  region: env.S3_REGION,
  credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
  forcePathStyle: true,
})
const storage = createStorage(env)
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/** Browser-style multipart POST: policy fields first, file last. */
const postFile = async ({ url, fields }, bytes, override = {}) => {
  const form = new FormData()
  for (const [k, v] of Object.entries({ ...fields, ...override })) form.append(k, v)
  form.append('file', new Blob([bytes]))
  const res = await fetch(url, { method: 'POST', body: form })
  await res.arrayBuffer()
  return res.status
}

const filled = (size) => {
  const b = new Uint8Array(size)
  b.set(PNG)
  return b
}

beforeAll(async () => {
  await admin.send(new CreateBucketCommand({ Bucket: env.S3_BUCKET }))
})

afterAll(async () => {
  const { Contents = [] } = await admin.send(new ListObjectsV2Command({ Bucket: env.S3_BUCKET }))
  if (Contents.length)
    await admin.send(
      new DeleteObjectsCommand({ Bucket: env.S3_BUCKET, Delete: { Objects: Contents.map(({ Key }) => ({ Key })) } }),
    )
  await admin.send(new DeleteBucketCommand({ Bucket: env.S3_BUCKET }))
  admin.destroy()
  storage.destroy()
})

describe('presigned POST (FR-1101, SRS 6.8)', () => {
  test('URL uses the public endpoint; policy pins key, Content-Type, size range and 60 s', async () => {
    const key = `documents/${randomUUID()}`
    const post = await storage.presignPost(key, 'image/png')
    assert.equal(new URL(post.url).origin, new URL(env.S3_PUBLIC_ENDPOINT).origin)
    assert.equal(post.fields.key, key)
    assert.equal(post.fields['Content-Type'], 'image/png')
    const policy = JSON.parse(Buffer.from(post.fields.Policy, 'base64').toString('utf8'))
    assert.deepEqual(
      policy.conditions.find((c) => Array.isArray(c) && c[0] === 'content-length-range'),
      ['content-length-range', 1, MAX_UPLOAD_BYTES],
    )
    const ttl = (Date.parse(policy.expiration) - Date.now()) / 1000
    assert.ok(ttl > 55 && ttl <= 60, `expiration ${ttl}s`)
  })

  test('accepts exactly 20 MB and rejects 20 MB + 1 byte', async () => {
    const atLimit = `documents/${randomUUID()}`
    assert.equal(await postFile(await storage.presignPost(atLimit, 'image/png'), filled(MAX_UPLOAD_BYTES)), 204)
    assert.deepEqual(await storage.head(atLimit), { size: MAX_UPLOAD_BYTES, contentType: 'image/png' })

    const over = `documents/${randomUUID()}`
    assert.equal(await postFile(await storage.presignPost(over, 'image/png'), filled(MAX_UPLOAD_BYTES + 1)), 400)
    assert.equal(await storage.head(over), null)
  })

  test('rejects a Content-Type or key other than the signed one', async () => {
    const key = `documents/${randomUUID()}`
    const post = await storage.presignPost(key, 'image/png')
    assert.equal(await postFile(post, PNG, { 'Content-Type': 'image/gif' }), 403)
    assert.equal(await postFile(post, PNG, { key: `documents/${randomUUID()}` }), 403)
    assert.equal(await storage.head(key), null)
  })
})

describe('reads, GET and delete', () => {
  const key = `documents/${randomUUID()}`

  beforeAll(async () => {
    assert.equal(await postFile(await storage.presignPost(key, 'image/png'), filled(1000)), 204)
  })

  test('presigned GET uses the public endpoint, expires in 60 s and returns the bytes; bucket stays private', async () => {
    const url = await storage.presignGet(key)
    const u = new URL(url)
    assert.equal(u.origin, new URL(env.S3_PUBLIC_ENDPOINT).origin)
    assert.equal(u.searchParams.get('X-Amz-Expires'), '60')
    const res = await fetch(url)
    assert.equal(res.status, 200)
    assert.equal((await res.arrayBuffer()).byteLength, 1000)

    const anonymous = await fetch(`${u.origin}${u.pathname}`)
    await anonymous.arrayBuffer()
    assert.equal(anonymous.status, 403)
  })

  test('readHead returns only the first N bytes; stream returns the whole object', async () => {
    assert.deepEqual(await storage.readHead(key, 8), PNG)
    let total = 0
    for await (const chunk of await storage.stream(key)) total += chunk.length
    assert.equal(total, 1000)
  })

  test('copy keeps bytes and Content-Type; a missing source answers false and creates nothing', async () => {
    const to = `documents/${randomUUID()}`
    assert.equal(await storage.copy(key, to), true)
    assert.deepEqual(await storage.head(to), { size: 1000, contentType: 'image/png' })
    assert.deepEqual(await storage.readHead(to, 8), PNG)
    const none = `documents/${randomUUID()}`
    assert.equal(await storage.copy(`uploads/${randomUUID()}`, none), false)
    assert.equal(await storage.head(none), null)
  })

  test('remove deletes the object', async () => {
    await storage.remove(key)
    assert.equal(await storage.head(key), null)
  })
})

test('MinIO CORS lets the dev web origin post from a browser, and no other origin', async () => {
  const preflight = (origin) =>
    fetch(`${env.S3_PUBLIC_ENDPOINT}/${env.S3_BUCKET}/`, {
      method: 'OPTIONS',
      headers: { Origin: origin, 'Access-Control-Request-Method': 'POST' },
    })
  const web = await preflight('http://localhost:3100')
  assert.equal(web.headers.get('access-control-allow-origin'), 'http://localhost:3100')
  const other = await preflight('https://evil.example')
  assert.equal(other.headers.get('access-control-allow-origin'), null)
})
