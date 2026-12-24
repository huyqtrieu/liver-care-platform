// openapi.json must match the zod routes (FR-1402 local gate while CI is off, OQ-060). Reads the file, never writes it.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { buildOpenApiDocument } from '../src/openapiDocument.ts'

const file = new URL('../openapi/openapi.json', import.meta.url)
const before = readFileSync(file, 'utf8')
// Round-trip drops undefined properties the generator may leave in the object.
const built = JSON.parse(JSON.stringify(buildOpenApiDocument()))
const committed = JSON.parse(before)

test('building the document never writes openapi.json', () => {
  assert.equal(readFileSync(file, 'utf8'), before)
})

test('openapi.json matches the registered routes (run `pnpm contracts:openapi` after a schema change)', () => {
  assert.deepEqual(built, committed)
})

test('GET /patients/{id} declares 400 with the standard error envelope', () => {
  const responses = built.paths['/patients/{id}'].get.responses
  assert.ok(responses['400'])
  assert.deepEqual(responses['400'].content, responses['401'].content)
})

// M2-L4a BR-1, BR-3: self-service routes need a token.
test('GET /me and POST /auth/logout are behind bearerAuth with a 401 envelope', () => {
  const { paths } = built
  const me = paths['/me'].get
  const logout = paths['/auth/logout'].post
  for (const op of [me, logout]) {
    assert.deepEqual(op.security, [{ bearerAuth: [] }])
    assert.ok(op.responses['401'])
  }
  assert.ok(me.responses['200'])
  assert.ok(logout.responses['204'])
  assert.equal(logout.requestBody, undefined)
})

// Audit 2026-12-23: only the FR-1006 public auth routes may go without bearerAuth.
test('every operation outside the public auth routes requires bearerAuth', () => {
  // M2-L8b adds the caregiver OTP pair (FR-1005).
  const PUBLIC = new Set([
    '/auth/staff/login',
    '/auth/staff/mfa',
    '/auth/refresh',
    '/auth/patient/otp',
    '/auth/patient/otp/verify',
    // M2-L14: staff activation link (FR-1004).
    '/auth/activation/{token}',
    // M4-L7b: LiveKit webhook, signed by LiveKit instead of a token — SRS deviation FR-1006 (C-20).
    '/video/livekit-webhook',
    '/push-tokens/remove',
  ])
  for (const [path, item] of Object.entries(built.paths))
    for (const [method, op] of Object.entries(item)) {
      if (PUBLIC.has(path)) continue
      assert.deepEqual(op.security, [{ bearerAuth: [] }], `${method.toUpperCase()} ${path}`)
    }
})
