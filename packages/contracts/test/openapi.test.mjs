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
