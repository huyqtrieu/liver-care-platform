// M2-L1: patient_users (identity), patient_links + consents (access), synthetic seed and the read-only facade
// access.linksOf / access.consentsOf (FR-1005, FR-1501, FR-1601 groundwork, SRS 4 / 6.7). Synthetic only.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'
import { TEST_ENV } from '../env.mjs'

const require = createRequire(import.meta.url)
const { createDb } = require('../../dist/platform/db.js')
const { fieldCrypto } = require('../../dist/platform/crypto.js')
const { parseEnv } = require('../../dist/platform/env.js')
const { seed } = require('../../dist/db/seed.js')
const { consentsOf, linksOf } = require('../../dist/modules/access/index.js')

const crypto = fieldCrypto(parseEnv(TEST_ENV))
const id = (n) => `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`
let db
const q = async (text, params) => (await db.$client.query(text, params)).rows

beforeAll(async () => {
  db = createDb(inject('databaseUrl'))
  await seed(db, crypto)
})
afterAll(() => db.$client.end())

/** Runs `sql` and returns the CHECK/UNIQUE constraint that rejected it. */
const rejectedBy = async (sql, params) => {
  try {
    await q(sql, params)
  } catch (err) {
    return err.constraint
  }
  assert.fail('expected the insert to be rejected')
}

// Seed rows only: other test files add synthetic caregivers and links to the same database (M2-L8a).
const SEED = "id::text LIKE '00000000-0000-4000-8000-%'"

test('seed adds caregivers idempotently: phones encrypted, blind index matches, active accounts saw the notice', async () => {
  const counts = async () =>
    (
      await q(`SELECT (SELECT count(*) FROM patient_users WHERE ${SEED})::int AS users,
                      (SELECT count(*) FROM patient_links WHERE ${SEED})::int AS links,
                      (SELECT count(*) FROM consents WHERE ${SEED})::int AS consents`)
    )[0]
  const first = await counts()
  await seed(db, crypto)
  assert.deepEqual(await counts(), first)
  assert.deepEqual(first, { users: 8, links: 9, consents: 6 })

  for (const u of await q(`SELECT * FROM patient_users WHERE ${SEED}`)) {
    const phone = crypto.decrypt(u.phone_enc, `patient_users.phone_enc:${u.id}`)
    assert.match(phone, /^0900\d{6}$/)
    assert.ok(!u.phone_enc.includes(phone))
    assert.equal(u.phone_hmac, crypto.phoneHmac(phone))
    assert.equal(u.notice_accepted_at !== null, u.status === 'active', u.name)
  }
})

test('seed links: all six statuses, a guardian with two active records, a view link, patients of the M1 teams', async () => {
  const links = await q(
    `SELECT l.*, p.team_id FROM patient_links l JOIN patients p ON p.id = l.patient_id WHERE l.${SEED} ORDER BY l.created_at`,
  )
  assert.deepEqual(
    new Set(links.map((l) => l.status)),
    new Set(['invited', 'pending', 'active', 'reconfirm', 'revoked', 'expired']),
  )
  const guardianActive = links.filter((l) => l.user_id === id(401) && l.status === 'active' && l.basis === 'guardian')
  assert.equal(guardianActive.length, 2)
  assert.ok(links.some((l) => l.level === 'view' && l.status === 'active'))
  assert.deepEqual(new Set(links.map((l) => l.team_id)), new Set([id(101), id(102)]))
  // Verified links name the staff member who checked the papers; invited/pending ones are not verified yet.
  for (const l of links)
    assert.equal(l.verified_by !== null, !['invited', 'pending'].includes(l.status), `${l.status} verifiedBy`)
})

test('constraints: link basis/level/status and consent kind/basis/channel follow SRS 4; staff basis needs verifiedBy', async () => {
  const link = (col, value) =>
    rejectedBy(
      `INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, 'Mẹ', $3, $4, $5)`,
      [
        id(401),
        id(303),
        col === 'basis' ? value : 'guardian',
        col === 'level' ? value : 'full',
        col === 'status' ? value : 'active',
      ],
    )
  assert.equal(await link('basis', 'neighbour'), 'patient_links_basis_check')
  assert.equal(await link('level', 'edit'), 'patient_links_level_check')
  assert.equal(await link('status', 'approved'), 'patient_links_status_check')

  const consent = (kind, basis, channel, verifiedBy = null) =>
    rejectedBy(
      `INSERT INTO consents (patient_id, kind, granted, notice_version, by_basis, channel, verified_by)
       VALUES ($1, $2, true, 'TB-2026.1', $3, $4, $5)`,
      [id(303), kind, basis, channel, verifiedBy],
    )
  assert.equal(await consent('marketing', 'self', 'app'), 'consents_kind_check')
  assert.equal(await consent('care', 'neighbour', 'app'), 'consents_by_basis_check')
  assert.equal(await consent('care', 'self', 'email'), 'consents_channel_check')
  assert.equal(await consent('care', 'staff', 'paper'), 'consents_staff_verified_check')

  assert.equal(
    await rejectedBy(
      "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Tổng Hợp', 'x', $1, 'enabled')",
      [randomUUID()],
    ),
    'patient_users_status_check',
  )
  const [{ phone_hmac }] = await q('SELECT phone_hmac FROM patient_users WHERE id = $1', [id(401)])
  assert.equal(
    await rejectedBy("INSERT INTO patient_users (name, phone_enc, phone_hmac) VALUES ('Tổng Hợp', 'x', $1)", [
      phone_hmac,
    ]),
    'patient_users_phone_hmac_unique',
  )
})

test('access.linksOf returns every link of the account in core PatientLink shape, any status', async () => {
  const guardian = await linksOf(db, id(401))
  assert.deepEqual(
    guardian.map((l) => [l.patientId, l.basis, l.level, l.status]),
    [
      [id(301), 'guardian', 'full', 'active'],
      [id(302), 'guardian', 'full', 'active'],
    ],
  )
  assert.equal(guardian[0].verifiedBy, id(202))
  assert.equal(typeof guardian[0].createdAt, 'string')
  assert.deepEqual(
    (await linksOf(db, id(407))).map((l) => l.status),
    ['revoked'],
  )
  assert.deepEqual(await linksOf(db, randomUUID()), [])
})

test('access.consentsOf: one account on one record; a withdrawn consent reads as not granted', async () => {
  const adult = await consentsOf(db, id(403), id(304))
  assert.deepEqual(
    adult.map((c) => [c.kind, c.granted, c.byBasis, c.channel]),
    [
      ['care', true, 'self', 'app'],
      ['aiReading', false, 'self', 'app'],
    ],
  )
  assert.deepEqual(
    (await consentsOf(db, id(401), id(302))).map((c) => [c.kind, c.granted]),
    [
      ['care', true],
      ['aiReading', false],
    ],
  )
  // Another account's record, and the paper consent recorded by staff, never show up.
  assert.deepEqual(await consentsOf(db, id(401), id(304)), [])
  assert.deepEqual(await consentsOf(db, id(401), id(303)), [])
})
