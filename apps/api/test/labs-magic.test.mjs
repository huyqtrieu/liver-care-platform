// M3.3b / D9: magic bytes of the four allowed upload types (ADR-006); a file that is not what it claims is refused.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'vitest'

const require = createRequire(import.meta.url)
const { matchesMime } = require('../dist/modules/labs/magic.js')

const bytes = (...parts) =>
  Uint8Array.from(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)))
const SAMPLES = {
  'image/jpeg': bytes([0xff, 0xd8, 0xff, 0xe0, 0, 0x10], 'JFIF'),
  'image/png': bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d], 'IHDR'),
  'image/webp': bytes('RIFF', [0x24, 0, 0, 0], 'WEBPVP8 '),
  'application/pdf': bytes('%PDF-1.7\n%âãÏÓ'),
}

test('each allowed MIME accepts its own signature and no other type', () => {
  for (const mime of Object.keys(SAMPLES))
    for (const [other, head] of Object.entries(SAMPLES))
      assert.equal(matchesMime(mime, head), mime === other, `${mime} vs ${other} bytes`)
})

test('GIF, RIFF that is not WEBP, empty and short files are refused', () => {
  assert.equal(matchesMime('image/png', bytes('GIF89a')), false)
  assert.equal(matchesMime('image/webp', bytes('RIFF', [0, 0, 0, 0], 'WAVEfmt ')), false)
  for (const mime of Object.keys(SAMPLES)) assert.equal(matchesMime(mime, new Uint8Array()), false)
  assert.equal(matchesMime('image/png', SAMPLES['image/png'].slice(0, 7)), false)
})
