import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto'
import type { Env } from './env'

// Field encryption (NFR-016, NFR-013), phone blind index (NFR-016) and refresh-token hash (NFR-013, FR-1002).
// Cipher text format `v1.<keyId>.<iv>.<tag>.<ct>` (base64url, no padding); AAD binds it to `<table>.<column>:<rowId>`.

export type CryptoErrorCode = 'INVALID_CONTEXT' | 'MALFORMED_CIPHERTEXT' | 'UNKNOWN_KEY' | 'DECRYPT_FAILED'

// Fixed messages: never the plain text, cipher text, context or key.
const MESSAGES: Record<CryptoErrorCode, string> = {
  INVALID_CONTEXT: 'Invalid encryption context',
  MALFORMED_CIPHERTEXT: 'Malformed cipher text',
  UNKNOWN_KEY: 'Cipher text was encrypted with another key',
  DECRYPT_FAILED: 'Decryption failed',
}

const fail = (code: CryptoErrorCode): never => {
  throw Object.assign(new Error(MESSAGES[code]), { code })
}

// SQL names (snake_case) and an app-generated UUID row id.
const CONTEXT = /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const KEY_ID = /^[0-9a-f]{16}$/
const B64URL = /^[A-Za-z0-9_-]*$/
const VERSION = 'v1'
const IV_BYTES = 12
const TAG_BYTES = 16

const checkContext = (context: string): void => {
  if (!CONTEXT.test(context)) fail('INVALID_CONTEXT')
}

const aad = (keyId: string, context: string): Buffer => Buffer.from(`${VERSION}.${keyId}|${context}`, 'utf8')

// Buffer.from(…, 'base64url') is lenient; only the canonical encoding round-trips.
const decodeB64url = (part: string): Buffer => {
  const bytes = Buffer.from(part, 'base64url')
  if (!B64URL.test(part) || bytes.toString('base64url') !== part) fail('MALFORMED_CIPHERTEXT')
  return bytes
}

/** keyId: first 8 bytes of SHA-256 over the 32 key bytes, as 16 lower-case hex characters. */
export function keyFingerprint(key: Buffer): string {
  return createHash('sha256').update(key).digest().subarray(0, 8).toString('hex')
}

export function encryptField(plain: string, key: Buffer, context: string): string {
  checkContext(context)
  const keyId = keyFingerprint(key)
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv('aes-256-gcm', key, iv, { authTagLength: TAG_BYTES })
  cipher.setAAD(aad(keyId, context))
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  return [VERSION, keyId, iv, cipher.getAuthTag(), ct]
    .map((p) => (typeof p === 'string' ? p : p.toString('base64url')))
    .join('.')
}

export function decryptField(cipherText: string, key: Buffer, context: string): string {
  checkContext(context)
  const parts = cipherText.split('.')
  if (parts.length !== 5) return fail('MALFORMED_CIPHERTEXT')
  const [version, keyId, ivPart, tagPart, ctPart] = parts as [string, string, string, string, string]
  if (version !== VERSION || !KEY_ID.test(keyId)) fail('MALFORMED_CIPHERTEXT')
  const iv = decodeB64url(ivPart)
  const tag = decodeB64url(tagPart)
  const ct = decodeB64url(ctPart)
  // Check lengths before GCM: Node accepts short tags unless told otherwise.
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) fail('MALFORMED_CIPHERTEXT')
  if (keyId !== keyFingerprint(key)) fail('UNKNOWN_KEY')
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, iv, { authTagLength: TAG_BYTES })
    decipher.setAAD(aad(keyId, context))
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8')
  } catch {
    return fail('DECRYPT_FAILED')
  }
}

/** Blind index for an already-normalised phone number: HMAC-SHA256, 64 lower-case hex. */
export function blindIndex(value: string, hmacKey: Buffer): string {
  return createHmac('sha256', hmacKey).update(value, 'utf8').digest('hex')
}

/** Refresh-token hash, "SHA-256 + pepper" (NFR-013) as HMAC-SHA256(pepper, token), 64 lower-case hex. */
export function hashToken(token: string, pepper: Buffer): string {
  return createHmac('sha256', pepper).update(token, 'utf8').digest('hex')
}

export type FieldCrypto = {
  encrypt(plain: string, context: string): string
  decrypt(cipherText: string, context: string): string
  phoneHmac(normalisedPhone: string): string
  hashToken(token: string): string
}

/** Binds the env keys to the pure functions; each key is used for one purpose only. */
export function fieldCrypto(env: Pick<Env, 'AES_KEY_CURRENT' | 'PHONE_HMAC_KEY' | 'TOKEN_HASH_PEPPER'>): FieldCrypto {
  return {
    encrypt: (plain, context) => encryptField(plain, env.AES_KEY_CURRENT, context),
    decrypt: (cipherText, context) => decryptField(cipherText, env.AES_KEY_CURRENT, context),
    phoneHmac: (phone) => blindIndex(phone, env.PHONE_HMAC_KEY),
    hashToken: (token) => hashToken(token, env.TOKEN_HASH_PEPPER),
  }
}

export const FIELD_CRYPTO = Symbol('FIELD_CRYPTO')
