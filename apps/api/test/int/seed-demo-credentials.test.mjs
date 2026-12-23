// Local test stack (docker-compose.stack.yml): the opt-in demo credentials on top of the synthetic seed.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { verify } from '@node-rs/argon2'
import { afterAll, beforeAll, inject, test } from 'vitest'
import { TEST_ENV } from '../env.mjs'

const require = createRequire(import.meta.url)
const { createDb } = require('../../dist/platform/db.js')
const { fieldCrypto } = require('../../dist/platform/crypto.js')
const { parseEnv } = require('../../dist/platform/env.js')
const { seed, setDemoCredentials } = require('../../dist/db/seed.js')

const crypto = fieldCrypto(parseEnv(TEST_ENV))
const PASSWORD = 'Stack-test-2026'
const SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP'
let db
const q = async (text, params) => (await db.$client.query(text, params)).rows

beforeAll(async () => {
  db = createDb(inject('databaseUrl'))
  await seed(db, crypto)
})
afterAll(() => db.$client.end())

test('every seeded staff account with MFA gets the password and TOTP secret; invited accounts stay without', async () => {
  await setDemoCredentials(db, crypto, PASSWORD, SECRET)
  await setDemoCredentials(db, crypto, PASSWORD, SECRET) // rerun on an existing stack is harmless
  const staff = await q(
    // Seed rows only: other test files invite staff with dotted usernames into the same database (M2-L14).
    "SELECT id, username, status, password_hash, totp_secret_enc FROM staff_users WHERE id::text LIKE '00000000-0000-4000-8000-%' ORDER BY username",
  )
  assert.equal(staff.length, 9)
  for (const s of staff) {
    if (s.status === 'invited') {
      assert.equal(s.password_hash, null, s.username)
      continue
    }
    assert.ok(await verify(s.password_hash, PASSWORD), s.username)
    assert.equal(crypto.decrypt(s.totp_secret_enc, `staff_users.totp_secret_enc:${s.id}`), SECRET, s.username)
  }
})
