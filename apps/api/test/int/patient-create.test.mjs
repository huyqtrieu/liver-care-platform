// M2-L16: FR-109 create a record and import a CSV (interim template and duplicate rules, OQ-022/OQ-057 — not
// approved). Codes are kept as given (AI-read or typed, owner decision 2026-12-23) or made by the server. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { errorEnvelopeSchema, patientDetailSchema, patientImportResultSchema } = require('@liver-care/contracts')

let app
let url
let db
let tokenService
let clock
let teamA
let teamB
let teamAName
let nurseA
let head

const q = async (text, params) => (await db.$client.query(text, params)).rows
const call = async (path, token, body) => {
  const res = await fetch(`${url}/v1${path}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}
const staff = async (role, teamId) => {
  const [s] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`, role],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, s.id])
  return {
    id: s.id,
    token: (await db.transaction((tx) => tokenService.startSession(tx, s.id, clock.now()))).accessToken,
  }
}
// Unique synthetic people per test run, so parallel files and reruns never collide on the duplicate rules.
const person = () => `Bé Tổng Hợp ${randomUUID().slice(0, 8)}`
const body = (over = {}) => ({
  name: person(),
  dob: '2023-05-10',
  sex: 'nu',
  diagnosis: 'Teo đường mật',
  teamId: teamA,
  ...over,
})
/** Fails instead of waiting for ever when the pool is stuck. */
const within = (ms, run) => {
  let timer
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`no answer in ${ms} ms`)), ms)
  })
  return Promise.race([run(), late]).finally(() => clearTimeout(timer))
}
const detailsOf = (res) => errorEnvelopeSchema.parse(res.body).details?.map((d) => `${d.path}:${d.code}`)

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
  teamAName = `Nhóm L16 ${randomUUID().slice(0, 6)}`
  ;[{ id: teamA }] = await q('INSERT INTO care_teams (name) VALUES ($1) RETURNING id', [teamAName])
  ;[{ id: teamB }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm L16 khác') RETURNING id")
  nurseA = await staff('nurse', teamA)
  head = await staff('head')
})
afterAll(() => app?.close())

test('create: 201 with a server-made code (prefix + 6 digits), audit patient.create, readable by the team', async () => {
  const res = await call('/patients', nurseA.token, body({ hospitalCode: `BV-${randomUUID().slice(0, 8)}` }))
  assert.equal(res.status, 201, JSON.stringify(res.body))
  const p = patientDetailSchema.parse(res.body)
  assert.match(p.code, /^HS-\d{6}$/)
  assert.equal(p.teamId, teamA)
  const audit = await q(
    "SELECT actor_id, category FROM audit_events WHERE action = 'patient.create' AND patient_id = $1",
    [p.id],
  )
  assert.deepEqual(audit, [{ actor_id: nurseA.id, category: 'edit' }])
  const read = await fetch(`${url}/v1/patients/${p.id}`, { headers: { authorization: `Bearer ${nurseA.token}` } })
  assert.equal(read.status, 200)
})

test('create: a given code is kept exactly as sent (no format check); a taken code → 400 code:taken', async () => {
  const code = `scan ${randomUUID().slice(0, 6)}/ab`
  const res = await call('/patients', nurseA.token, body({ code }))
  assert.equal(res.status, 201, JSON.stringify(res.body))
  assert.equal(res.body.code, code)
  const again = await call('/patients', nurseA.token, body({ code }))
  assert.equal(again.status, 400)
  assert.deepEqual(detailsOf(again), ['code:taken'])
})

test('create: suspected duplicate (same hospital code, or same normalized name + dob) → 400, nothing created', async () => {
  const hospitalCode = `BV-${randomUUID().slice(0, 8)}`
  const first = body({ hospitalCode })
  assert.equal((await call('/patients', nurseA.token, first)).status, 201)
  const byHospital = await call('/patients', nurseA.token, body({ hospitalCode }))
  assert.equal(byHospital.status, 400)
  assert.deepEqual(detailsOf(byHospital), ['patient:duplicateSuspected'])
  // Case, spacing and diacritics differ, same person by the rule.
  const name = first.name.toUpperCase().replace('Ợ', 'O').replace(' ', '  ')
  const byName = await call('/patients', nurseA.token, body({ name, dob: first.dob }))
  assert.deepEqual(detailsOf(byName), ['patient:duplicateSuspected'])
  // The answer never names the matched record.
  assert.ok(!JSON.stringify(byName.body).includes('HS-'))
  const rows = await q('SELECT count(*)::int AS n FROM patients WHERE dob = $1 AND lower(name) = lower($2)', [
    first.dob,
    first.name,
  ])
  assert.equal(rows[0].n, 1)
})

test('create: missing required field → 400 VALIDATION_FAILED; unknown team → 400; future dob → 400', async () => {
  const { diagnosis: _, ...noDiagnosis } = body()
  assert.equal((await call('/patients', nurseA.token, noDiagnosis)).status, 400)
  assert.deepEqual(detailsOf(await call('/patients', head.token, body({ teamId: randomUUID() }))), [
    'teamId:unknownTeam',
  ])
  assert.deepEqual(detailsOf(await call('/patients', nurseA.token, body({ dob: '2999-01-01' }))), ['dob:future'])
})

test('create: nurse for another team → 403; head for any team → 201; admin → 403', async () => {
  const other = await call('/patients', nurseA.token, body({ teamId: teamB }))
  assert.equal(other.status, 403)
  assert.equal(errorEnvelopeSchema.parse(other.body).code, 'SCOPE_DENIED')
  assert.equal((await call('/patients', head.token, body({ teamId: teamB }))).status, 201)
  assert.equal((await call('/patients', (await staff('admin')).token, body())).status, 403)
})

test('create: 20 parallel requests on a pool of 10 all succeed with their own code', async () => {
  const results = await within(10_000, () =>
    Promise.all(Array.from({ length: 20 }, () => call('/patients', nurseA.token, body()))),
  )
  assert.deepEqual([...new Set(results.map((r) => r.status))], [201])
  assert.equal(new Set(results.map((r) => r.body.code)).size, 20)
})

test('no free connection → the request fails after the pool timeout instead of hanging', async () => {
  const held = await Promise.all(Array.from({ length: 10 }, () => db.$client.connect()))
  try {
    const res = await within(10_000, () => call('/patients', nurseA.token, body()))
    assert.ok(res.status >= 500, `status ${res.status}`)
  } finally {
    for (const c of held) c.release()
  }
}, 15_000)

test('create: "today" is the Vietnamese day — at 01:00 there, born today → 201, tomorrow → 400', async () => {
  const real = clock.now
  // 18:30 UTC the day before is 01:30 in Vietnam; a session opened now stays valid at that hour.
  const today = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10)
  const at = new Date(`${today}T01:30:00+07:00`)
  clock.now = () => at
  try {
    const nurse = await staff('nurse', teamA)
    const next = new Date(at.getTime() + 31 * 3_600_000).toISOString().slice(0, 10)
    assert.equal((await call('/patients', nurse.token, body({ dob: today }))).status, 201)
    assert.deepEqual(detailsOf(await call('/patients', nurse.token, body({ dob: next }))), ['dob:future'])
  } finally {
    clock.now = real
  }
})

test('import: valid rows created, bad and duplicate rows listed with reasons, one patient.import audit row', async () => {
  const a = person()
  const csv = [
    'hoTen,ngaySinh,gioiTinh,chanDoan,nhom,maBV,maHoSo',
    `${a},15/03/2023,Nữ,Teo đường mật,${teamAName},,`,
    `"${person()}, con",2022-11-02,nam,"Hội chứng Alagille, theo dõi",${teamAName.toUpperCase()},BV-${randomUUID().slice(0, 6)},`,
    `${person()},2024-13-01,nu,Teo đường mật,${teamAName},,`, // impossible month
    `${person()},2024-01-01,khác,,Nhóm không có,,`, // bad sex, no diagnosis, unknown team
    `${a},2023-03-15,nu,Teo đường mật,${teamAName},,`, // same person as row 2
    `${person()},2024-01-01,nu,Teo đường mật,Nhóm L16 khác,,`, // nurse of team A only
  ].join('\r\n')
  const res = await call('/patients/import', nurseA.token, { csv })
  assert.equal(res.status, 200, JSON.stringify(res.body))
  const r = patientImportResultSchema.parse(res.body)
  assert.deepEqual(
    r.created.map((c) => c.row),
    [2, 3],
  )
  assert.deepEqual(
    r.failed.map((f) => [f.row, f.errors.map((e) => `${e.field}:${e.code}`).sort()]),
    [
      [4, ['ngaySinh:invalid_format']],
      [5, ['chanDoan:invalid_type', 'gioiTinh:invalid_value', 'nhom:unknownTeam']],
      [6, ['patient:duplicateSuspected']],
      [7, ['nhom:notYourTeam']],
    ],
  )
  const imports = await q("SELECT detail FROM audit_events WHERE action = 'patient.import' AND actor_id = $1", [
    nurseA.id,
  ])
  assert.deepEqual(imports, [{ detail: { count: 2 } }])
})

test('import: missing header column or an unclosed quote → 400 for the whole file, nothing created', async () => {
  const before = (await q('SELECT count(*)::int AS n FROM patients'))[0].n
  const noTeam = await call('/patients/import', nurseA.token, {
    csv: `hoTen,ngaySinh,gioiTinh,chanDoan\n${person()},2023-01-01,nu,X`,
  })
  assert.deepEqual(detailsOf(noTeam), ['nhom:missingColumn'])
  const broken = await call('/patients/import', nurseA.token, { csv: 'hoTen,ngaySinh,gioiTinh,chanDoan,nhom\n"abc,d' })
  assert.deepEqual(detailsOf(broken), ['csv:unreadable'])
  assert.equal((await q('SELECT count(*)::int AS n FROM patients'))[0].n, before)
})

test('care-teams: names for the picker, member flag for the caller; admin → 403', async () => {
  const res = await fetch(`${url}/v1/care-teams`, { headers: { authorization: `Bearer ${nurseA.token}` } })
  assert.equal(res.status, 200)
  const { data } = await res.json()
  assert.deepEqual(
    data.filter((t) => t.id === teamA || t.id === teamB).map((t) => [t.id, t.member]),
    [
      [teamA, true],
      [teamB, false],
    ],
  )
  const admin = await staff('admin')
  assert.equal(
    (await fetch(`${url}/v1/care-teams`, { headers: { authorization: `Bearer ${admin.token}` } })).status,
    403,
  )
})
