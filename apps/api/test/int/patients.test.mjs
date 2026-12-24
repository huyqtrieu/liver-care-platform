// M1-L10: /v1/patients from the DB, scope + IDOR (FR-1006, FR-903, FR-904, HZ-51, HZ-54), response serialization
// (FR-1403, FR-1405). Moved from test/patients.test.mjs (in-memory seed, gone). Synthetic data only.

import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'
import { TEST_ENV } from '../env.mjs'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { Controller, Get } = require('@nestjs/common')
const { Test } = require('@nestjs/testing')
const { ZodSerializerDto } = require('nestjs-zod')
const { z } = require('zod')
const { errorEnvelopeSchema, patientDetailSchema, patientListSchema } = require('@liver-care/contracts')

/** Proves the serializer strips: the handler returns a field the schema does not have. */
class LeakyController {
  get() {
    return { kept: 'ok', secret: 'must-not-leave' }
  }
}
Controller('leaky')(LeakyController)
const leakyGet = Object.getOwnPropertyDescriptor(LeakyController.prototype, 'get')
ZodSerializerDto(z.object({ kept: z.string() }))(LeakyController.prototype, 'get', leakyGet)
Get()(LeakyController.prototype, 'get', leakyGet)

let app
let url
let db
let tokenService
let crypto
const staff = {}
const p = {}

const q = async (text, params) => (await db.$client.query(text, params)).rows
const one = async (text, params) => (await q(text, params))[0].id
const get = async (path, who) => {
  const res = await fetch(`${url}${path}`, { headers: who ? { authorization: `Bearer ${staff[who].token}` } : {} })
  return { status: res.status, body: await res.json() }
}
const codes = (list) => list.data.map((r) => r.code).sort()

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB } = require('../../dist/platform/db.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  const { fieldCrypto } = require('../../dist/platform/crypto.js')
  const { parseEnv } = require('../../dist/platform/env.js')
  crypto = fieldCrypto(parseEnv(TEST_ENV))
  const moduleRef = await Test.createTestingModule({ imports: [AppModule], controllers: [LeakyController] }).compile()
  // The leaky route needs a permission like any other; head has record:read.
  Reflect.defineMetadata('requirePerm', ['record:read'], LeakyController.prototype.get)
  app = configureApp(moduleRef.createNestApplication({ logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  tokenService = app.get(TokenService)

  const teamA = await one("INSERT INTO care_teams (name) VALUES ('Nhóm A (L10)') RETURNING id")
  const teamB = await one("INSERT INTO care_teams (name) VALUES ('Nhóm B (L10)') RETURNING id")
  const tag = randomUUID().slice(0, 8)
  const patient = async (key, teamId, address = null) => {
    const id = randomUUID()
    await q(
      "INSERT INTO patients (id, code, name, dob, sex, diagnosis, team_id, address_enc) VALUES ($1, $2, 'Bé Tổng Hợp', '2024-01-01', 'nu', 'Teo đường mật', $3, $4)",
      [id, `${key}-${tag}`, teamId, address && crypto.encrypt(address, `patients.address_enc:${id}`)],
    )
    p[key] = { id, code: `${key}-${tag}` }
  }
  await patient('A1', teamA, 'Địa chỉ tổng hợp A1')
  await patient('A2', teamA)
  await patient('A3', teamA)
  await patient('B1', teamB)

  for (const [key, role, team] of [
    ['nurseA', 'nurse', teamA],
    ['doctorB', 'doctor', teamB],
    ['head', 'head', null],
    ['admin', 'admin', null],
  ]) {
    const id = await one(
      "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Tổng Hợp', 'active') RETURNING id",
      [`u_${randomUUID()}`, role],
    )
    if (team) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [team, id])
    const tokens = await db.transaction((tx) => tokenService.startSession(tx, id, new Date()))
    staff[key] = { id, token: tokens.accessToken }
  }
})
afterAll(() => app?.close())

test('list: only in-scope patients, totalItems counts the scope, pages are contract pages', async () => {
  const all = await get('/v1/patients?pageSize=100', 'nurseA')
  assert.equal(all.status, 200)
  const list = patientListSchema.parse(all.body)
  assert.deepEqual(codes(list), [p.A1.code, p.A2.code, p.A3.code].sort())
  assert.equal(list.pagination.totalItems, 3)

  const page2 = patientListSchema.parse((await get('/v1/patients?page=2&pageSize=2', 'nurseA')).body)
  assert.deepEqual(page2.pagination, { page: 2, pageSize: 2, totalItems: 3, totalPages: 2 })
  assert.equal(page2.data.length, 1)
  assert.deepEqual(Object.keys(page2.data[0]).sort(), Object.keys(patientListSchema.shape.data.element.shape).sort())
})

test('list: q finds the 101st record by name or code, inside the scope only (AF-04)', async () => {
  const [{ team_id: teamA }] = await q('SELECT team_id FROM patients WHERE id = $1', [p.A1.id])
  const tag = randomUUID().slice(0, 8)
  await q(
    `INSERT INTO patients (code, name, dob, sex, diagnosis, team_id)
     SELECT 'Q-' || $1 || '-' || lpad(i::text, 3, '0'), CASE i WHEN 101 THEN 'Đặng Tổng 100% Hợp_' || $1 ELSE 'Bé Tổng Hợp' END,
            '2024-01-01', 'nu', 'Teo đường mật', $2 FROM generate_series(1, 101) i`,
    [tag, teamA],
  )
  const find = async (term, who) => {
    const res = await get(`/v1/patients?pageSize=100&q=${encodeURIComponent(term)}`, who)
    assert.equal(res.status, 200, JSON.stringify(res.body))
    return patientListSchema.parse(res.body)
  }
  const last = `Q-${tag}-101`
  assert.ok(!codes(await find('Bé Tổng Hợp', 'nurseA')).includes(last))
  assert.deepEqual(codes(await find(`đặng tổng 100% hợp_${tag}`, 'nurseA')), [last])
  assert.deepEqual(codes(await find(` q-${tag}-101 `, 'nurseA')), [last])
  // Diacritics are optional, in either Unicode form (NFC or NFD).
  for (const term of [`dang tong 100% hop_${tag}`, `ĐẶNG TỔNG 100% HỢP_${tag}`.normalize('NFD')])
    assert.deepEqual(codes(await find(term, 'nurseA')), [last], term)
  assert.equal((await find(`Q-${tag}`, 'nurseA')).pagination.totalItems, 101)
  // `%`, `_` and `\\` are plain characters, not wildcards.
  for (const term of [`Q_${tag}`, `Q%${tag}`, `Q-${tag}\\`])
    assert.equal((await find(term, 'nurseA')).data.length, 0, term)
  const outside = await find(`Hợp_${tag}`, 'doctorB')
  assert.deepEqual([outside.data.length, outside.pagination.totalItems], [0, 0])
  for (const bad of ['', '%20', 'x'.repeat(101)])
    assert.equal((await get(`/v1/patients?q=${bad}`, 'nurseA')).status, 400, bad)
})

test('detail out of scope → 404 NOT_FOUND, indistinguishable from a missing id, audited denied (OQ-083 interim)', async () => {
  const outOfScope = await get(`/v1/patients/${p.B1.id}`, 'nurseA')
  const missing = await get(`/v1/patients/${randomUUID()}`, 'nurseA')
  assert.equal(outOfScope.status, 404)
  assert.deepEqual(errorEnvelopeSchema.parse(outOfScope.body), errorEnvelopeSchema.parse(missing.body))
  assert.equal(outOfScope.body.code, 'NOT_FOUND')
  const audit = await q(
    "SELECT outcome FROM audit_events WHERE action = 'record.read' AND actor_id = $1 AND patient_id = $2",
    [staff.nurseA.id, p.B1.id],
  )
  assert.deepEqual(audit, [{ outcome: 'denied' }])
})

test('detail in scope parses with the contract, decrypts address, exposes no storage column; audited ok', async () => {
  const res = await get(`/v1/patients/${p.A1.id}`, 'nurseA')
  assert.equal(res.status, 200)
  const detail = patientDetailSchema.parse(res.body)
  assert.equal(detail.address, 'Địa chỉ tổng hợp A1')
  assert.deepEqual(Object.keys(res.body).sort(), Object.keys(patientDetailSchema.shape).sort())
  const audit = await q(
    "SELECT outcome FROM audit_events WHERE action = 'record.read' AND actor_id = $1 AND patient_id = $2",
    [staff.nurseA.id, p.A1.id],
  )
  assert.deepEqual(audit, [{ outcome: 'ok' }])
})

test('malformed id → 400 VALIDATION_FAILED without echoing it', async () => {
  const res = await get('/v1/patients/not-a-uuid', 'nurseA')
  assert.equal(res.status, 400)
  assert.equal(res.body.code, 'VALIDATION_FAILED')
  assert.ok(!JSON.stringify(res.body).includes('not-a-uuid'))
})

test('head sees team B patients in list and detail; admin is refused with 403 SCOPE_DENIED', async () => {
  // Other test files add patients concurrently, so bracket the count instead of matching it.
  const count = async () => (await q('SELECT count(*)::int AS n FROM patients'))[0].n
  const before = await count()
  const list = patientListSchema.parse((await get('/v1/patients?pageSize=100', 'head')).body)
  const after = await count()
  assert.ok(list.pagination.totalItems >= before && list.pagination.totalItems <= after)
  assert.ok(codes(list).includes(p.B1.code) && codes(list).includes(p.A1.code))
  assert.equal((await get(`/v1/patients/${p.B1.id}`, 'head')).status, 200)
  for (const path of ['/v1/patients', `/v1/patients/${p.A1.id}`]) {
    const res = await get(path, 'admin')
    assert.equal(res.status, 403)
    assert.equal(res.body.code, 'SCOPE_DENIED')
  }
})

test('a break-glass grant opens a patient; once revoked, the next request no longer sees it (HZ-51)', async () => {
  await q(
    "INSERT INTO access_grants (staff_id, patient_id, kind, reason, expires_at) VALUES ($1, $2, 'breakGlass', 'Cấp cứu ngoài giờ, cần xem hồ sơ', now() + interval '4 hours')",
    [staff.doctorB.id, p.A2.id],
  )
  assert.equal((await get(`/v1/patients/${p.A2.id}`, 'doctorB')).status, 200)
  assert.ok(
    codes(patientListSchema.parse((await get('/v1/patients?pageSize=100', 'doctorB')).body)).includes(p.A2.code),
  )

  await q('UPDATE access_grants SET revoked_at = now() WHERE staff_id = $1 AND patient_id = $2', [
    staff.doctorB.id,
    p.A2.id,
  ])
  assert.equal((await get(`/v1/patients/${p.A2.id}`, 'doctorB')).status, 404)
  assert.ok(
    !codes(patientListSchema.parse((await get('/v1/patients?pageSize=100', 'doctorB')).body)).includes(p.A2.code),
  )
})

test('the response serializer strips fields the route schema does not declare (FR-1403)', async () => {
  const res = await get('/v1/leaky', 'head')
  assert.equal(res.status, 200)
  assert.deepEqual(res.body, { kept: 'ok' })
})
