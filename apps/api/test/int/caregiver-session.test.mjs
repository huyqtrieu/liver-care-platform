// M2-L8a: caregiver sessions (FR-1002: refresh hashed, rotated, reuse revokes the family, 30 days), the guard's
// caregiver `Me` built from `active` links on every request (HZ-51, HZ-55), scope (FR-1006, OQ-083: 404), and
// staff-only endpoints → 403. Sessions are started through TokenService: the OTP sign-in comes with M2-L8b. Synthetic.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { authTokensSchema, errorEnvelopeSchema, meSchema, myRecordsSchema } = require('@liver-care/contracts')

let app
let url
let db
let tokenService
let clock
let team
let child
let sibling
let stranger

const q = async (text, params) => (await db.$client.query(text, params)).rows
const call = async (method, path, token, body) => {
  const res = await fetch(`${url}/v1${path}`, {
    method,
    headers: { ...(token && { authorization: `Bearer ${token}` }), 'content-type': 'application/json' },
    ...(method !== 'GET' && { body: JSON.stringify(body ?? {}) }),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : undefined }
}
const codeOf = (res) => errorEnvelopeSchema.parse(res.body).code
const reasonOf = (res) => errorEnvelopeSchema.parse(res.body).details?.[0]?.code
const patient = async (name = 'Bé Tổng Hợp') =>
  (
    await q(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, $2, '2024-02-03', 'nu', 'Teo đường mật', $3) RETURNING id, code",
      [`L8A-${randomUUID().slice(0, 8)}`, name, team],
    )
  )[0]
/** Caregiver account with links `[[patient, status, level?]]` and a live session. */
const caregiver = async (links, status = 'active') => {
  const [u] = await q(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, $2) RETURNING id",
    [`h_${randomUUID()}`, status],
  )
  for (const [p, linkStatus, level = 'full'] of links)
    await q(
      "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, 'Mẹ', 'guardian', $3, $4)",
      [u.id, p.id, level, linkStatus],
    )
  const tokens = await db.transaction((tx) => tokenService.startPatientSession(tx, u.id, clock.now()))
  return { id: u.id, ...tokens }
}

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
  ;[{ id: team }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm L8a') RETURNING id")
  child = await patient('Bé Con Tổng Hợp')
  sibling = await patient('Bé Anh Tổng Hợp')
  stranger = await patient('Bé Khác Tổng Hợp')
})
afterAll(() => app?.close())

test('HZ-55: a caregiver with an active link reads the child; list and detail hold only linked records', async () => {
  const mom = await caregiver([
    [child, 'active'],
    [sibling, 'revoked'],
  ])
  assert.equal((await call('GET', `/patients/${child.id}`, mom.accessToken)).status, 200)
  const list = await call('GET', '/patients?pageSize=100', mom.accessToken)
  assert.deepEqual(
    list.body.data.map((p) => p.id),
    [child.id],
  )
  for (const p of [sibling, stranger]) {
    const res = await call('GET', `/patients/${p.id}`, mom.accessToken)
    assert.equal(res.status, 404)
    assert.equal(codeOf(res), 'NOT_FOUND')
  }
  const audit = await q(
    "SELECT actor_kind, actor_role FROM audit_events WHERE action = 'record.read' AND patient_id = $1",
    [child.id],
  )
  assert.deepEqual(audit.at(-1), { actor_kind: 'patientUser', actor_role: 'caregiver' })
})

test('a view-level link still reads the record (SRS 6.7 VIEW_ONLY)', async () => {
  const aunt = await caregiver([[child, 'active', 'view']])
  assert.equal((await call('GET', `/patients/${child.id}`, aunt.accessToken)).status, 200)
})

test('HZ-51: a link revoked mid-session stops working on the next request', async () => {
  const dad = await caregiver([[child, 'active']])
  assert.equal((await call('GET', `/patients/${child.id}`, dad.accessToken)).status, 200)
  await q("UPDATE patient_links SET status = 'revoked', revoked_at = now() WHERE user_id = $1", [dad.id])
  assert.equal((await call('GET', `/patients/${child.id}`, dad.accessToken)).status, 404)
})

test('GET /me: role caregiver and the codes of active links only', async () => {
  const mom = await caregiver([
    [child, 'active'],
    [sibling, 'reconfirm'],
  ])
  const res = await call('GET', '/me', mom.accessToken)
  assert.equal(res.status, 200)
  assert.deepEqual(meSchema.parse(res.body), {
    id: mom.id,
    role: 'caregiver',
    status: 'active',
    name: 'Mẹ Tổng Hợp',
    teamIds: [],
    patientCodes: [child.code],
    videoEnabled: false,
  })
})

test('GET /me/records: active links with basis, level, dob; a revoked link shows no name or date of birth', async () => {
  const mom = await caregiver([
    [child, 'active'],
    [sibling, 'revoked'],
  ])
  const res = await call('GET', '/me/records', mom.accessToken)
  assert.equal(res.status, 200)
  assert.deepEqual(myRecordsSchema.parse(res.body).data, [
    {
      patientId: child.id,
      code: child.code,
      name: 'Bé Con Tổng Hợp',
      dob: '2024-02-03',
      relation: 'Mẹ',
      basis: 'guardian',
      level: 'full',
      consentNeeded: true,
    },
  ])
  assert.ok(!JSON.stringify(res.body).includes('Bé Anh Tổng Hợp'))
  assert.ok(!JSON.stringify(res.body).includes(sibling.id))
})

test('caregiver on staff-only endpoints → 403 SCOPE_DENIED (create record of L16 included)', async () => {
  const mom = await caregiver([[child, 'active']])
  const routes = [
    ['POST', '/patients'],
    ['POST', '/patients/import'],
    ['PATCH', `/patients/${child.id}/team`],
    ['GET', '/care-teams'],
    ['GET', '/audit-events'],
    ['GET', '/reports/team-coverage'],
    ['POST', '/access-grants'],
    ['GET', '/access-grants'],
    ['POST', '/auth/reauth'],
  ]
  for (const [method, path] of routes) {
    const res = await call(
      method,
      path,
      mom.accessToken,
      method === 'POST' ? { password: 'x', code: '000000' } : undefined,
    )
    assert.equal(res.status, 403, `${method} ${path}`)
    assert.equal(codeOf(res), 'SCOPE_DENIED', `${method} ${path}`)
  }
})

test('FR-1002: refresh rotates, lives 30 days, stored as a hash; reusing a rotated token revokes the session', async () => {
  const mom = await caregiver([[child, 'active']])
  const [stored] = await q('SELECT token_hash, expires_at FROM patient_refresh_tokens WHERE user_id = $1', [mom.id])
  assert.notEqual(stored.token_hash, mom.refreshToken)
  const days = (stored.expires_at - clock.now()) / 86_400_000
  assert.ok(days > 29.9 && days <= 30, `${days}`)

  const next = await call('POST', '/auth/refresh', undefined, { refreshToken: mom.refreshToken })
  assert.equal(next.status, 200, JSON.stringify(next.body))
  const tokens = authTokensSchema.parse(next.body)
  assert.equal((await call('GET', '/me', tokens.accessToken)).body.role, 'caregiver')

  const reuse = await call('POST', '/auth/refresh', undefined, { refreshToken: mom.refreshToken })
  assert.equal(reuse.status, 401)
  assert.equal(reasonOf(reuse), 'refreshReused')
  assert.equal((await call('GET', '/me', tokens.accessToken)).status, 401, 'the whole session ended')
  assert.equal((await call('POST', '/auth/refresh', undefined, { refreshToken: tokens.refreshToken })).status, 401)
  const audit = await q("SELECT actor_kind FROM audit_events WHERE action = 'auth.refreshReuse' AND actor_id = $1", [
    mom.id,
  ])
  assert.ok(audit.length >= 1 && audit.every((r) => r.actor_kind === 'patientUser'))
})

test('an expired refresh token → 401 sessionMax; a deactivated account loses its session', async () => {
  const mom = await caregiver([[child, 'active']])
  await q("UPDATE patient_refresh_tokens SET expires_at = now() - interval '1 second' WHERE user_id = $1", [mom.id])
  const res = await call('POST', '/auth/refresh', undefined, { refreshToken: mom.refreshToken })
  assert.equal(res.status, 401)
  assert.equal(reasonOf(res), 'sessionMax')

  const dad = await caregiver([[child, 'active']])
  await q("UPDATE patient_users SET status = 'deactivated' WHERE id = $1", [dad.id])
  assert.equal((await call('GET', '/me', dad.accessToken)).status, 401)
  const [s] = await q('SELECT revoked_at FROM patient_sessions WHERE user_id = $1', [dad.id])
  assert.ok(s.revoked_at)
})

test('logout ends the caregiver session (204), audited as patientUser', async () => {
  const mom = await caregiver([[child, 'active']])
  assert.equal((await call('POST', '/auth/logout', mom.accessToken)).status, 204)
  assert.equal((await call('GET', '/me', mom.accessToken)).status, 401)
  const audit = await q(
    "SELECT actor_kind, actor_role FROM audit_events WHERE action = 'auth.logout' AND actor_id = $1",
    [mom.id],
  )
  assert.deepEqual(audit, [{ actor_kind: 'patientUser', actor_role: 'caregiver' }])
})

test('a caregiver token whose session belongs to another account → 401', async () => {
  const mom = await caregiver([[child, 'active']])
  const other = await caregiver([[child, 'active']])
  const { JwtService } = require('@nestjs/jwt')
  const claims = JSON.parse(Buffer.from(mom.accessToken.split('.')[1], 'base64url'))
  const forged = await app.get(JwtService).signAsync({ ...claims, sub: other.id })
  assert.equal((await call('GET', '/me', forged)).status, 401)
})
