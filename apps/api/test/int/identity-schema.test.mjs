// M1-L1b: identity tables (FR-1001, FR-1002, FR-1009, NFR-013, NFR-016). Synthetic values only.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import pg from 'pg'
import { afterAll, beforeAll, inject, test } from 'vitest'
import { TEST_ENV } from '../env.mjs'
import { migrateAsOwner } from './setup.mjs'

const require = createRequire(import.meta.url)
const { fieldCrypto } = require('../../dist/platform/crypto.js')
const { parseEnv } = require('../../dist/platform/env.js')

const crypto = fieldCrypto(parseEnv(TEST_ENV))
let app

beforeAll(async () => {
  app = new pg.Client({ connectionString: inject('databaseUrl') })
  await app.connect()
})
afterAll(() => app.end())

const columns = async (table) =>
  (
    await app.query('SELECT column_name FROM information_schema.columns WHERE table_name = $1 ORDER BY 1', [table])
  ).rows.map((r) => r.column_name)

const insertStaff = (fields = {}) => {
  const row = { id: randomUUID(), username: `u_${randomUUID()}`, role: 'nurse', name: 'Điều dưỡng Tổng Hợp', ...fields }
  const keys = Object.keys(row)
  return app.query(
    `INSERT INTO staff_users (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
    Object.values(row),
  )
}

test('migrating an already-migrated database again is a no-op', async () => {
  const journal = 'SELECT count(*)::int AS n FROM drizzle.__drizzle_migrations'
  const owner = new pg.Client({ connectionString: inject('migrationUrl') })
  await owner.connect()
  try {
    const before = (await owner.query(journal)).rows[0].n
    assert.ok(before > 0)
    await migrateAsOwner(inject('migrationUrl'))
    assert.equal((await owner.query(journal)).rows[0].n, before)
  } finally {
    await owner.end()
  }
})

test('identity tables exist with the columns L5–L8 need', async () => {
  assert.deepEqual(await columns('staff_users'), [
    'created_at',
    'id',
    'invited_at',
    'last_login_at',
    'lock_needs_admin',
    'locked_until',
    'mfa',
    'name',
    'password_hash',
    'phone_enc',
    'phone_hmac',
    'pledge_version',
    'role',
    'status',
    'title',
    'totp_secret_enc',
    'updated_at',
    'username',
  ])
  assert.deepEqual(await columns('staff_sessions'), ['id', 'last_activity_at', 'revoked_at', 'staff_id', 'started_at'])
  assert.deepEqual(await columns('refresh_tokens'), [
    'created_at',
    'expires_at',
    'family_id',
    'id',
    'revoked_at',
    'staff_id',
    'token_hash',
  ])
})

test('liver_care_app stores an encrypted phone with its blind index; the row holds no plaintext', async () => {
  const id = randomUUID()
  const phone = '0900000001'
  const { rows } = await insertStaff({
    id,
    phone_enc: crypto.encrypt(phone, `staff_users.phone_enc:${id}`),
    phone_hmac: crypto.phoneHmac(phone),
  })
  assert.equal(rows[0].status, 'invited')
  assert.equal(rows[0].mfa, false)
  assert.ok(!JSON.stringify(rows[0]).includes(phone))
  assert.equal(crypto.decrypt(rows[0].phone_enc, `staff_users.phone_enc:${id}`), phone)
})

test('CHECK constraints reject unknown role/status, a lone phone index and MFA without a secret', async () => {
  await assert.rejects(insertStaff({ role: 'caregiver' }), /staff_users_role_check/)
  await assert.rejects(insertStaff({ status: 'pending' }), /staff_users_status_check/)
  await assert.rejects(insertStaff({ phone_hmac: crypto.phoneHmac('0900000002') }), /staff_users_phone_pair_check/)
  await assert.rejects(insertStaff({ mfa: true }), /staff_users_mfa_secret_check/)
  await assert.rejects(
    insertStaff({ username: 'dup' }).then(() => insertStaff({ username: 'dup' })),
    /username_unique/,
  )
})

test('refresh tokens hang off a session family and are unique by hash', async () => {
  const staff = (await insertStaff()).rows[0]
  const session = (await app.query('INSERT INTO staff_sessions (staff_id) VALUES ($1) RETURNING id', [staff.id]))
    .rows[0]
  const token = {
    staff_id: staff.id,
    family_id: session.id,
    token_hash: crypto.hashToken(randomUUID()),
    expires_at: new Date(Date.now() + 3_600_000),
  }
  const insert = (t) =>
    app.query(
      'INSERT INTO refresh_tokens (staff_id, family_id, token_hash, expires_at) VALUES ($1, $2, $3, $4)',
      Object.values(t),
    )
  await insert(token)
  await assert.rejects(insert(token), /refresh_tokens_token_hash_unique/)
  await assert.rejects(insert({ ...token, family_id: randomUUID(), token_hash: 'x' }), /family_id.*fk/)
})
