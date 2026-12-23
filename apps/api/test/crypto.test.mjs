// M1-L2: field encryption (NFR-016, NFR-013), phoneHmac blind index (NFR-016), refresh-token hash (NFR-013, FR-1002).
// Synthetic keys and values only.

import assert from 'node:assert/strict'
import { createCipheriv, createHash, createHmac } from 'node:crypto'
import { createRequire } from 'node:module'
import { test } from 'vitest'
import { TEST_ENV } from './env.mjs'

const require = createRequire(import.meta.url)
const {
  blindIndex,
  decryptField,
  encryptField,
  fieldCrypto,
  hashToken,
  keyFingerprint,
} = require('../dist/platform/crypto.js')
const { parseEnv } = require('../dist/platform/env.js')

const KEY = Buffer.alloc(32, 7)
const ROW = '00000000-0000-4000-8000-000000000001'
const CTX = `patients.address:${ROW}`
const PLAIN = 'Số 1 Đường Tổng Hợp, Q.10'
// Frozen v1 vector: KEY, IV = 12 × 0x01, CTX, PLAIN (built with raw node:crypto below).
const FROZEN =
  'v1.4bb06f8e4e3a7715.AQEBAQEBAQEBAQEB.9cO7bYRw10KUx5HxuJaSOQ.JQAyJrCOzMpBEmzAy6oeVoiv9U-N-VwzEND4wRaYFursgzg'

const b64u = (b) => Buffer.from(b).toString('base64url')
const parts = (c) => c.split('.')
// Flip one byte inside a decoded part, then re-encode, so the string stays canonical base64url.
const flipByte = (cipher, index) => {
  const p = parts(cipher)
  const bytes = Buffer.from(p[index], 'base64url')
  bytes[0] ^= 0x01
  p[index] = b64u(bytes)
  return p.join('.')
}
const withPart = (cipher, index, value) => {
  const p = parts(cipher)
  p[index] = value
  return p.join('.')
}

/** Every crypto error carries `code` and never leaks plain text, cipher text, context or key. */
const throwsCode = (fn, code, secrets = []) =>
  assert.throws(fn, (err) => {
    assert.equal(err.code, code)
    for (const s of [PLAIN, CTX, ROW, KEY.toString('base64'), KEY.toString('hex'), ...secrets])
      assert.ok(!err.message.includes(s), `error message leaks "${s}"`)
    return true
  })

// BR-1

test('BR-1 round trip: empty string and Vietnamese text', () => {
  for (const plain of ['', PLAIN]) assert.equal(decryptField(encryptField(plain, KEY, CTX), KEY, CTX), plain)
})

test('BR-1 same input encrypts differently each time (random IV); empty plain text gives empty ct', () => {
  const a = encryptField(PLAIN, KEY, CTX)
  assert.notEqual(a, encryptField(PLAIN, KEY, CTX))
  assert.equal(parts(encryptField('', KEY, CTX))[4], '')
})

test('BR-1 header is v1 + keyId = first 8 bytes of SHA-256(key); plain text not visible', () => {
  const kid = createHash('sha256').update(KEY).digest().subarray(0, 8).toString('hex')
  assert.equal(keyFingerprint(KEY), kid)
  const c = encryptField(PLAIN, KEY, CTX)
  const p = parts(c)
  assert.equal(p.length, 5)
  assert.deepEqual(p.slice(0, 2), ['v1', kid])
  assert.equal(Buffer.from(p[2], 'base64url').length, 12)
  assert.equal(Buffer.from(p[3], 'base64url').length, 16)
  assert.match(c, /^[A-Za-z0-9_.-]+$/)
  assert.ok(!c.includes(PLAIN))
})

test('BR-1 known answer: raw node:crypto output matches the frozen v1 string and decrypts', () => {
  const iv = Buffer.alloc(12, 1)
  const kid = createHash('sha256').update(KEY).digest().subarray(0, 8).toString('hex')
  const cipher = createCipheriv('aes-256-gcm', KEY, iv, { authTagLength: 16 })
  cipher.setAAD(Buffer.from(`v1.${kid}|${CTX}`, 'utf8'))
  const ct = Buffer.concat([cipher.update(PLAIN, 'utf8'), cipher.final()])
  const raw = ['v1', kid, b64u(iv), b64u(cipher.getAuthTag()), b64u(ct)].join('.')
  assert.equal(raw, FROZEN)
  assert.equal(decryptField(FROZEN, KEY, CTX), PLAIN)
})

test('BR-1 encryptField takes no IV parameter', () => {
  assert.equal(encryptField.length, 3)
})

test('BR-1 bad context → INVALID_CONTEXT on encrypt and decrypt', () => {
  const good = encryptField(PLAIN, KEY, CTX)
  for (const ctx of ['', `patients.insuranceNo:${ROW}`, `patients.address${ROW}`, 'patients.address:42', 'address:x']) {
    throwsCode(() => encryptField(PLAIN, KEY, ctx), 'INVALID_CONTEXT')
    throwsCode(() => decryptField(good, KEY, ctx), 'INVALID_CONTEXT')
  }
})

test('BR-1 another valid context (other row or column) → DECRYPT_FAILED', () => {
  const c = encryptField(PLAIN, KEY, CTX)
  throwsCode(() => decryptField(c, KEY, 'patients.address:00000000-0000-4000-8000-000000000002'), 'DECRYPT_FAILED')
  throwsCode(() => decryptField(c, KEY, `patients.phone:${ROW}`), 'DECRYPT_FAILED')
})

test('BR-1 one changed byte in iv, tag or ct → DECRYPT_FAILED', () => {
  const c = encryptField(PLAIN, KEY, CTX)
  for (const i of [2, 3, 4]) throwsCode(() => decryptField(flipByte(c, i), KEY, CTX), 'DECRYPT_FAILED', [c])
})

test('BR-1 version other than v1 → MALFORMED_CIPHERTEXT; other keyId → UNKNOWN_KEY', () => {
  const c = encryptField(PLAIN, KEY, CTX)
  throwsCode(() => decryptField(withPart(c, 0, 'v2'), KEY, CTX), 'MALFORMED_CIPHERTEXT', [c])
  throwsCode(() => decryptField(withPart(c, 1, '0123456789abcdef'), KEY, CTX), 'UNKNOWN_KEY', [c])
  throwsCode(() => decryptField(c, Buffer.alloc(32, 6), CTX), 'UNKNOWN_KEY', [c])
})

test('BR-1 malformed keyId, short tag, wrong IV length → MALFORMED_CIPHERTEXT', () => {
  const c = encryptField(PLAIN, KEY, CTX)
  const p = parts(c)
  for (const kid of ['0123456789ABCDEF', '0123456789abcde', 'zz23456789abcdef'])
    throwsCode(() => decryptField(withPart(c, 1, kid), KEY, CTX), 'MALFORMED_CIPHERTEXT', [c])
  const shortTag = b64u(Buffer.from(p[3], 'base64url').subarray(0, 15))
  throwsCode(() => decryptField(withPart(c, 3, shortTag), KEY, CTX), 'MALFORMED_CIPHERTEXT', [c])
  throwsCode(() => decryptField(withPart(c, 2, b64u(Buffer.alloc(11, 1))), KEY, CTX), 'MALFORMED_CIPHERTEXT', [c])
})

test('BR-1 wrong part count, non-base64url characters, non-canonical base64url → MALFORMED_CIPHERTEXT', () => {
  const c = encryptField(PLAIN, KEY, CTX)
  const p = parts(c)
  // A 16-byte tag is 22 chars; the last char carries 4 unused bits. Setting one gives the same bytes, other text.
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
  const nonCanonical = p[3].slice(0, -1) + alphabet[alphabet.indexOf(p[3].at(-1)) | 1]
  assert.deepEqual(Buffer.from(nonCanonical, 'base64url'), Buffer.from(p[3], 'base64url'))
  for (const bad of [
    '',
    p.slice(0, 4).join('.'),
    `${c}.AA`,
    withPart(c, 4, `${p[4]}=`),
    withPart(c, 4, `${p[4]}+`),
    withPart(c, 2, `${p[2].slice(0, -2)}/A`),
    withPart(c, 3, nonCanonical),
  ])
    throwsCode(() => decryptField(bad, KEY, CTX), 'MALFORMED_CIPHERTEXT', [c])
})

// BR-2

const HMAC_KEY = Buffer.alloc(32, 8)
const PHONE = '+84900000001'

test('BR-2 blindIndex is stable, distinct per phone, 64 lower-case hex, without the phone', () => {
  const h = blindIndex(PHONE, HMAC_KEY)
  assert.equal(h, blindIndex(PHONE, HMAC_KEY))
  assert.notEqual(h, blindIndex('+84900000002', HMAC_KEY))
  assert.match(h, /^[0-9a-f]{64}$/)
  assert.ok(!h.includes('900000001'))
})

test('BR-2 another HMAC key changes the index; known answer', () => {
  assert.notEqual(blindIndex(PHONE, HMAC_KEY), blindIndex(PHONE, Buffer.alloc(32, 10)))
  const expected = 'a94e3100ee210ba68dc20a1f325b40255bb0034e1a5230c116f416dafa003f59'
  assert.equal(createHmac('sha256', HMAC_KEY).update(PHONE).digest('hex'), expected)
  assert.equal(blindIndex(PHONE, HMAC_KEY), expected)
})

test('BR-2 provider phoneHmac ignores the AES key', () => {
  const env = parseEnv(TEST_ENV)
  const other = { ...env, AES_KEY_CURRENT: Buffer.alloc(32, 11) }
  assert.equal(fieldCrypto(env).phoneHmac(PHONE), fieldCrypto(other).phoneHmac(PHONE))
  assert.equal(fieldCrypto(env).phoneHmac(PHONE), blindIndex(PHONE, env.PHONE_HMAC_KEY))
})

test('provider encrypt/decrypt use the env AES key and keep the context binding', () => {
  const env = parseEnv(TEST_ENV)
  const fc = fieldCrypto(env)
  const c = fc.encrypt(PLAIN, CTX)
  assert.equal(parts(c)[1], keyFingerprint(env.AES_KEY_CURRENT))
  assert.equal(fc.decrypt(c, CTX), PLAIN)
  assert.equal(decryptField(c, env.AES_KEY_CURRENT, CTX), PLAIN)
})

// BR-3

const PEPPER = Buffer.alloc(32, 9)
const TOKEN = 'test-refresh-token-0001'

test('BR-3 hashToken is stable, distinct per token, without the token; pepper matters', () => {
  const h = hashToken(TOKEN, PEPPER)
  assert.equal(h, hashToken(TOKEN, PEPPER))
  assert.notEqual(h, hashToken('test-refresh-token-0002', PEPPER))
  assert.match(h, /^[0-9a-f]{64}$/)
  assert.ok(!h.includes(TOKEN))
  assert.notEqual(h, hashToken(TOKEN, Buffer.alloc(32, 10)))
})

test('BR-3 known answer = HMAC-SHA256(pepper, token)', () => {
  const expected = '6455f45eaa52381e081bf675938860c21d49a9121062c44a77e2662002c9bce1'
  assert.equal(createHmac('sha256', PEPPER).update(TOKEN).digest('hex'), expected)
  assert.equal(hashToken(TOKEN, PEPPER), expected)
  const env = parseEnv(TEST_ENV)
  assert.equal(fieldCrypto(env).hashToken(TOKEN), hashToken(TOKEN, env.TOKEN_HASH_PEPPER))
})
