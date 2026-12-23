// M2-L17: FR-1601/FR-1603, GAP-05 — consent per record, only from a caregiver whose `active` link is `full` and not
// `authorised`; a view link → 403; a nurse of the same team → 403; `consentNeeded` per record in /me/records. Synthetic.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { errorEnvelopeSchema, myRecordsSchema } = require('@liver-care/contracts')

let app
let url
let db
let tokenService
let clock
let team

const q = async (text, params) => (await db.$client.query(text, params)).rows
const call = async (method, path, token, body) => {
  const res = await fetch(`${url}/v1${path}`, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    ...(method !== 'GET' && { body: JSON.stringify(body ?? {}) }),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : undefined }
}
const consent = (token, pid, over = {}) =>
  call('POST', `/me/records/${pid}/consents`, token, { noticeVersion: 'TB-2026.1', aiReading: false, ...over })
const patient = async () =>
  (
    await q(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2018-01-01', 'nu', 'Teo đường mật', $2) RETURNING id",
      [`L17-${randomUUID().slice(0, 8)}`, team],
    )
  )[0]
/** Caregiver with links `[[patient, basis, level]]`, all `active`, and a live session. */
const caregiver = async (links) => {
  const [u] = await q(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, 'active') RETURNING id",
    [`h_${randomUUID()}`],
  )
  for (const [p, basis = 'guardian', level = 'full'] of links)
    await q(
      "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, 'Mẹ', $3, $4, 'active')",
      [u.id, p.id, basis, level],
    )
  const tokens = await db.transaction((tx) => tokenService.startPatientSession(tx, u.id, clock.now()))
  return { id: u.id, token: tokens.accessToken }
}
const needed = async (who) =>
  Object.fromEntries(
    myRecordsSchema
      .parse((await call('GET', '/me/records', who.token)).body)
      .data.map((r) => [r.patientId, r.consentNeeded]),
  )

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  ;({ clock } = require('../../dist/platform/clock.js'))
  const { DB } = require('../../dist/platform/db.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  tokenService = app.get(TokenService)
  ;[{ id: team }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm L17') RETURNING id")
})
afterAll(() => app?.close())

test('two records: each asked and recorded separately; the second stays needed after the first', async () => {
  const [a, b] = [await patient(), await patient()]
  const mom = await caregiver([[a], [b]])
  assert.deepEqual(await needed(mom), { [a.id]: true, [b.id]: true })
  const res = await consent(mom.token, a.id, { aiReading: true, childAgreed: true })
  assert.equal(res.status, 201, JSON.stringify(res.body))
  assert.deepEqual(await needed(mom), { [a.id]: false, [b.id]: true }, 'an interrupted loop resumes with the rest')
  const rows = await q(
    'SELECT kind, granted, notice_version, by_basis, child_agreed, channel FROM consents WHERE patient_id = $1 AND by_user_id = $2 ORDER BY kind',
    [a.id, mom.id],
  )
  assert.deepEqual(rows, [
    {
      kind: 'aiReading',
      granted: true,
      notice_version: 'TB-2026.1',
      by_basis: 'guardian',
      child_agreed: true,
      channel: 'app',
    },
    {
      kind: 'care',
      granted: true,
      notice_version: 'TB-2026.1',
      by_basis: 'guardian',
      child_agreed: true,
      channel: 'app',
    },
  ])
  assert.equal((await q('SELECT count(*)::int AS n FROM consents WHERE patient_id = $1', [b.id]))[0].n, 0)
})

test('a view link or an authorised basis → 403 and never "needed"; an unlinked record → 404', async () => {
  const [v, au, other] = [await patient(), await patient(), await patient()]
  const aunt = await caregiver([
    [v, 'guardian', 'view'],
    [au, 'authorised', 'full'],
  ])
  assert.deepEqual(await needed(aunt), { [v.id]: false, [au.id]: false })
  for (const p of [v, au]) {
    const res = await consent(aunt.token, p.id)
    assert.equal(res.status, 403)
    assert.equal(errorEnvelopeSchema.parse(res.body).code, 'SCOPE_DENIED')
  }
  assert.equal((await consent(aunt.token, other.id)).status, 404)
})

test('a nurse of the same team → 403: staff hold consent:record, never consent:manage (GAP-21)', async () => {
  const p = await patient()
  const [s] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, 'nurse', 'ĐD. Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`],
  )
  await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [team, s.id])
  const token = (await db.transaction((tx) => tokenService.startSession(tx, s.id, clock.now()))).accessToken
  const res = await consent(token, p.id)
  assert.equal(res.status, 403)
  assert.equal(errorEnvelopeSchema.parse(res.body).code, 'SCOPE_DENIED')
})

test('an old notice version → 400 noticeVersion:outdated; audit consent.give without values', async () => {
  const p = await patient()
  const dad = await caregiver([[p, 'legalRep']])
  const old = await consent(dad.token, p.id, { noticeVersion: 'TB-2025.9' })
  assert.deepEqual(
    errorEnvelopeSchema.parse(old.body).details.map((d) => `${d.path}:${d.code}`),
    ['noticeVersion:outdated'],
  )
  assert.equal((await consent(dad.token, p.id)).status, 201)
  const audit = await q(
    "SELECT actor_kind, detail FROM audit_events WHERE action = 'consent.give' AND patient_id = $1",
    [p.id],
  )
  assert.deepEqual(audit, [{ actor_kind: 'patientUser', detail: { fields: ['care', 'aiReading'] } }])
})
