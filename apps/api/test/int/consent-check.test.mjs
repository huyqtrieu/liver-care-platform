// M3.7a: FR-407, FR-1604, HZ-51 — `hasValidConsent` reads every consent on the record, not only the caller's.
// Synthetic values only.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
const { createDb } = require('../../dist/platform/db.js')
const { hasValidConsent } = require('../../dist/modules/access/index.js')

let db
let team
let staff

const q = async (text, params) => (await db.$client.query(text, params)).rows
const patient = async () =>
  (
    await q(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2018-01-01', 'nu', 'Teo đường mật', $2) RETURNING id",
      [`C7-${randomUUID().slice(0, 8)}`, team],
    )
  )[0].id
const guardian = async () =>
  (
    await q(
      "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, 'active') RETURNING id",
      [`h_${randomUUID()}`],
    )
  )[0].id
let tick = Date.UTC(2026, 0, 1)
/** One consent row; `by` null = paper decision recorded by staff. Rows get increasing `at`. */
const consent = (pid, by, { kind = 'aiReading', granted = true, withdrawn = false } = {}) => {
  tick += 1000
  return q(
    `INSERT INTO consents (patient_id, kind, granted, notice_version, by_user_id, by_basis, channel, verified_by, at, withdrawn_at)
     VALUES ($1, $2, $3, 'TB-2026.1', $4, $5, $6, $7, $8, $9)`,
    [
      pid,
      kind,
      granted,
      by,
      by ? 'guardian' : 'staff',
      by ? 'app' : 'paper',
      by ? null : staff,
      new Date(tick),
      withdrawn ? new Date(tick + 500) : null,
    ],
  )
}
const ok = (pid, kind = 'aiReading') => hasValidConsent(db, pid, kind)

beforeAll(async () => {
  db = createDb(inject('databaseUrl'))
  team = (await q("INSERT INTO care_teams (name) VALUES ('Nhóm C7') RETURNING id"))[0].id
  staff = (
    await q("INSERT INTO staff_users (username, role, name) VALUES ($1, 'nurse', 'Điều dưỡng C7') RETURNING id", [
      `u_${randomUUID()}`,
    ])
  )[0].id
})
afterAll(() => db.$client.end())

test('no consent row → false', async () => {
  assert.equal(await ok(await patient()), false)
})

test('a granted aiReading consent → true, for any caller (not filtered by byUserId)', async () => {
  const p = await patient()
  await consent(p, await guardian())
  assert.equal(await ok(p), true)
})

test('a paper aiReading consent recorded by staff → true', async () => {
  const p = await patient()
  await consent(p, null)
  assert.equal(await ok(p), true)
})

test('withdrawnAt set → false', async () => {
  const p = await patient()
  await consent(p, await guardian(), { withdrawn: true })
  assert.equal(await ok(p), false)
})

test('aiReading refused (granted false) → false', async () => {
  const p = await patient()
  await consent(p, await guardian(), { granted: false })
  assert.equal(await ok(p), false)
})

test("a guardian's latest decision counts: withdrawn then granted again → true", async () => {
  const p = await patient()
  const g = await guardian()
  await consent(p, g, { withdrawn: true })
  await consent(p, g)
  assert.equal(await ok(p), true)
})

test('several guardians: one withdrawn, one valid → false (conservative, OQ-026d)', async () => {
  const p = await patient()
  await consent(p, await guardian())
  await consent(p, await guardian(), { withdrawn: true })
  assert.equal(await ok(p), false)
})

test('several guardians, all valid → true', async () => {
  const p = await patient()
  await consent(p, await guardian())
  await consent(p, await guardian())
  assert.equal(await ok(p), true)
})

test('only another purpose granted → false', async () => {
  const p = await patient()
  await consent(p, await guardian(), { kind: 'care' })
  assert.equal(await ok(p), false)
  assert.equal(await ok(p, 'care'), true)
})

test("another patient's consent → false", async () => {
  const p = await patient()
  await consent(await patient(), await guardian())
  assert.equal(await ok(p), false)
})
