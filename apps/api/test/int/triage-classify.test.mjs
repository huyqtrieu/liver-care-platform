// M5-L6a: which rule set classifies (D-19, D-20; HZ-13, HZ-70) and what the tables refuse (FR-209). Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
const { createDb } = require('../../dist/platform/db.js')
const { classify } = require('../../dist/modules/triage/classify.js')
const { createSymptomReportBodySchema } = require('@liver-care/contracts')

const DEV = { NODE_ENV: 'development' }
const PROD = { NODE_ENV: 'production' }
const NOBODY = { severity: null, reasons: [], callNow: false, rulesetVersion: null }

let db
let owner
let head

const own = async (text, params) => (await owner.$client.query(text, params)).rows
const body = (extra = {}) => createSymptomReportBodySchema.parse({ symptoms: [], photoCount: 0, ...extra })
const breathless = body({ symptoms: ['khoTho'] })

beforeAll(async () => {
  db = createDb(inject('databaseUrl'))
  owner = createDb(inject('migrationUrl'))
  const rows = await own(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, 'head', 'Trưởng khoa Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`],
  )
  head = rows[0].id
})
afterAll(async () => {
  await db.$client.end()
  await owner.$client.end()
})

test('outside production the provisional rules classify and leave their version', async () => {
  assert.deepEqual(await classify(db, DEV, breathless), {
    severity: 'danger',
    reasons: ['Khó thở'],
    callNow: false,
    rulesetVersion: 'tam-1',
  })
  assert.equal((await classify(db, DEV, body({ stoolColor: 2 }))).callNow, true)
})

test('answers that were not given do not turn a report into danger (OQ-089)', async () => {
  const r = await classify(db, DEV, body({ symptoms: ['vangDa'] }))
  assert.deepEqual([r.severity, r.reasons], ['caution', ['Vàng da tăng']])
})

test('production: a draft never classifies, an approved version this code runs does, any other does not', async () => {
  assert.deepEqual(await classify(db, PROD, breathless), NOBODY)
  const activate = (version) =>
    own(
      "UPDATE triage_rulesets SET status = 'active', approved_by = $2, approved_at = now(), activated_at = now() WHERE version = $1",
      [version, head],
    )
  await own("INSERT INTO triage_rulesets (version) VALUES ('khoa-ky-9') ON CONFLICT DO NOTHING")
  await activate('khoa-ky-9')
  assert.deepEqual(await classify(db, PROD, breathless), NOBODY, 'signed, but not what the code runs')
  await assert.rejects(activate('tam-1'), /triage_rulesets_one_active/)
  await own("UPDATE triage_rulesets SET status = 'retired' WHERE version = 'khoa-ky-9'")
  await activate('tam-1')
  assert.equal((await classify(db, PROD, breathless)).severity, 'danger')
  await own(
    "UPDATE triage_rulesets SET status = 'draft', approved_by = null, approved_at = null, activated_at = null WHERE version = 'tam-1'",
  )
})

test('the database refuses an active version nobody approved', async () => {
  await assert.rejects(
    own("UPDATE triage_rulesets SET status = 'active', activated_at = now() WHERE version = 'tam-1'"),
    /triage_rulesets_approved_check/,
  )
})

test('the runtime role cannot rewrite what was sent, how it was classified, or a rule set (HZ-13)', async () => {
  const run = (text) => db.$client.query(text)
  for (const change of ["severity = 'stable'", "symptoms = '{}'", "note = 'x'", 'received_at = now()'])
    await assert.rejects(run(`UPDATE symptom_reports SET ${change}`), /permission denied/, change)
  await assert.rejects(run("UPDATE symptom_reviews SET outcome = 'daGoiGiaDinh'"), /permission denied/)
  await assert.rejects(run("UPDATE triage_rulesets SET status = 'retired'"), /permission denied/)
  await run("UPDATE symptom_reports SET status = 'new' WHERE false")
})
