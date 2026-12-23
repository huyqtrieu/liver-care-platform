// M2-L11: FR-902 team change takes effect on the next request; HZ-58 report of teams without active clinical staff
// (measure beyond SRS, owner decision 2026-12-22 — pending PO + CSO). Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { errorEnvelopeSchema, teamCoverageSchema, uncoveredPatientsSchema } = require('@liver-care/contracts')

let app
let url
let db
let tokenService
let clock
let head
let admin

const q = async (text, params) => (await db.$client.query(text, params)).rows
const call = async (method, path, token, body) => {
  const res = await fetch(`${url}/v1${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body && { 'content-type': 'application/json' }) },
    body: body && JSON.stringify(body),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : undefined }
}
const team = async () =>
  (await q('INSERT INTO care_teams (name) VALUES ($1) RETURNING id', [`Nhóm L11 ${randomUUID().slice(0, 6)}`]))[0].id
const staff = async (role, teamId) => {
  const [s] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`, role],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, s.id])
  const tokens = await db.transaction((tx) => tokenService.startSession(tx, s.id, clock.now()))
  return { id: s.id, token: tokens.accessToken }
}
const patient = async (teamId) =>
  (
    await q(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2024-01-01', 'nu', 'Teo đường mật', $2) RETURNING id, code, version",
      [`L11-${randomUUID().slice(0, 8)}`, teamId],
    )
  )[0]
const codeOf = (res) => errorEnvelopeSchema.parse(res.body).code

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
  head = await staff('head')
  admin = await staff('admin')
})
afterAll(() => app?.close())

test('FR-902: head moves a patient; the old team loses it and the new team has it on the very next request', async () => {
  const [a, b] = [await team(), await team()]
  const [docA, docB] = [await staff('doctor', a), await staff('doctor', b)]
  const p = await patient(a)
  assert.equal((await call('GET', `/patients/${p.id}`, docA.token)).status, 200)
  assert.equal((await call('GET', `/patients/${p.id}`, docB.token)).status, 404)

  const res = await call('PATCH', `/patients/${p.id}/team`, head.token, { teamId: b, version: p.version })
  assert.equal(res.status, 200, JSON.stringify(res.body))
  assert.deepEqual(res.body, { id: p.id, teamId: b, version: p.version + 1 })

  assert.equal((await call('GET', `/patients/${p.id}`, docA.token)).status, 404)
  assert.equal((await call('GET', `/patients/${p.id}`, docB.token)).status, 200)
  const audit = await q(
    "SELECT category, outcome, actor_id, detail FROM audit_events WHERE action = 'patient.assignTeam' AND patient_id = $1",
    [p.id],
  )
  assert.deepEqual(audit, [{ category: 'edit', outcome: 'ok', actor_id: head.id, detail: { fields: ['teamId'] } }])
})

test('FR-902: stale version → 409, unknown team → 400, unknown patient → 404; nothing changes', async () => {
  const [a, b] = [await team(), await team()]
  const p = await patient(a)
  const stale = await call('PATCH', `/patients/${p.id}/team`, head.token, { teamId: b, version: p.version + 1 })
  assert.equal(stale.status, 409)
  assert.equal(codeOf(stale), 'VERSION_CONFLICT')
  const noTeam = await call('PATCH', `/patients/${p.id}/team`, head.token, { teamId: randomUUID(), version: 1 })
  assert.equal(noTeam.status, 400)
  assert.equal(codeOf(noTeam), 'VALIDATION_FAILED')
  const noPatient = await call('PATCH', `/patients/${randomUUID()}/team`, head.token, { teamId: b, version: 1 })
  assert.equal(noPatient.status, 404)
  assert.deepEqual(await q('SELECT team_id, version FROM patients WHERE id = $1', [p.id]), [
    { team_id: a, version: p.version },
  ])
})

test('FR-902: only the head assigns; doctor, nurse and admin → 403', async () => {
  const [a, b] = [await team(), await team()]
  const p = await patient(a)
  for (const who of [await staff('doctor', a), await staff('nurse', a), admin]) {
    const res = await call('PATCH', `/patients/${p.id}/team`, who.token, { teamId: b, version: p.version })
    assert.equal(res.status, 403)
    assert.equal(codeOf(res), 'SCOPE_DENIED')
  }
})

test('HZ-58: when the last clinical member stops being active, the team and its patients show in the report', async () => {
  const t = await team()
  const doc = await staff('doctor', t)
  await staff('head', t) // a head in the team is not clinical cover for this report
  const p = await patient(t)
  const coverageOf = async (token) =>
    teamCoverageSchema.parse((await call('GET', '/reports/team-coverage', token)).body)
  const uncoveredOf = async () =>
    uncoveredPatientsSchema.parse((await call('GET', '/reports/uncovered-patients', head.token)).body)

  assert.deepEqual(
    (await coverageOf(head.token)).data.find((r) => r.teamId === t),
    {
      teamId: t,
      teamName: (await q('SELECT name FROM care_teams WHERE id = $1', [t]))[0].name,
      activeClinicalStaff: 1,
      patientCount: 1,
    },
  )
  assert.equal(
    (await uncoveredOf()).data.find((r) => r.teamId === t),
    undefined,
  )

  for (const status of ['locked', 'deactivated']) {
    await q('UPDATE staff_users SET status = $2 WHERE id = $1', [doc.id, status])
    assert.equal((await coverageOf(admin.token)).data.find((r) => r.teamId === t).activeClinicalStaff, 0, status)
    const row = (await uncoveredOf()).data.find((r) => r.teamId === t)
    assert.deepEqual(row.patients, [{ id: p.id, code: p.code, name: 'Bé Tổng Hợp', version: p.version }], status)
  }
  const views = await q(
    "SELECT count(*)::int AS n FROM audit_events WHERE action = 'report.uncoveredPatients' AND actor_id = $1",
    [head.id],
  )
  assert.ok(views[0].n >= 3)
})

test('HZ-58: admin reads counts only; the patient list → 403 (FR-1006); clinical staff → 403 on both', async () => {
  const coverage = await call('GET', '/reports/team-coverage', admin.token)
  assert.equal(coverage.status, 200)
  assert.ok(!JSON.stringify(coverage.body).includes('Bé Tổng Hợp'))
  assert.equal((await call('GET', '/reports/uncovered-patients', admin.token)).status, 403)
  const doc = await staff('doctor', await team())
  for (const path of ['/reports/team-coverage', '/reports/uncovered-patients'])
    assert.equal((await call('GET', path, doc.token)).status, 403, path)
})
