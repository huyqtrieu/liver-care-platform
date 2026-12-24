// M2-L15b: FR-901 role change and account status by the admin (direct, audited, never on oneself); FR-1008 lock and
// deactivate end sessions at once; L11 regression: a real deactivate shows the team in the uncovered report. Synthetic.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'
import { blockedOnAudit } from './blocked-on-audit.mjs'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { errorEnvelopeSchema, uncoveredPatientsSchema } = require('@liver-care/contracts')

let app
let url
let db
let tokenService
let clock
let admin
let head

const q = async (text, params) => (await db.$client.query(text, params)).rows
const call = async (method, path, token, body) => {
  const res = await fetch(`${url}/v1${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    ...(method !== 'GET' && { body: JSON.stringify(body ?? {}) }),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : undefined }
}
const envelope = (res) => errorEnvelopeSchema.parse(res.body)
const session = async (id) => (await db.transaction((tx) => tokenService.startSession(tx, id, clock.now()))).accessToken
const staff = async (role, status = 'active', teamId) => {
  const [s] = await q('INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, $3, $4) RETURNING id', [
    `u_${randomUUID()}`,
    role,
    `NV Tổng Hợp ${role}`,
    status,
  ])
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, s.id])
  return { id: s.id, token: status === 'active' ? await session(s.id) : undefined }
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
  admin = await staff('admin')
  head = await staff('head')
})
afterAll(() => app?.close())

test('role change: direct, effective on the next request, audited; never on oneself; only user:manage', async () => {
  const doc = await staff('doctor')
  assert.equal((await call('GET', '/me', doc.token)).body.role, 'doctor')
  assert.equal((await call('PATCH', `/staff/${doc.id}/role`, admin.token, { role: 'nurse' })).status, 204)
  assert.equal((await call('GET', '/me', doc.token)).body.role, 'nurse', 'same session, next request')
  const audit = await q(
    "SELECT actor_id, detail FROM audit_events WHERE action = 'admin.staffRoleChange' AND target_id = $1",
    [doc.id],
  )
  assert.deepEqual(audit, [{ actor_id: admin.id, detail: { fields: ['role'] } }])

  const self = await call('PATCH', `/staff/${admin.id}/role`, admin.token, { role: 'head' })
  assert.equal(self.status, 403)
  assert.equal(envelope(self).code, 'SCOPE_DENIED')
  assert.equal((await call('PATCH', `/staff/${doc.id}/role`, head.token, { role: 'doctor' })).status, 403)
  assert.equal((await call('PATCH', `/staff/${randomUUID()}/role`, admin.token, { role: 'doctor' })).status, 404)
})

test('FR-1008: lock and deactivate end the open session at once; back to active signs in again; reason audited', async () => {
  for (const status of ['locked', 'deactivated']) {
    const nurse = await staff('nurse')
    assert.equal((await call('GET', '/me', nurse.token)).status, 200)
    const res = await call('POST', `/staff/${nurse.id}/status`, admin.token, { status, reason: 'Nghỉ việc tổng hợp' })
    assert.equal(res.status, 204, JSON.stringify(res.body))
    assert.equal((await call('GET', '/me', nurse.token)).status, 401, status)
    const [s] = await q('SELECT count(*)::int AS open FROM staff_sessions WHERE staff_id = $1 AND revoked_at IS NULL', [
      nurse.id,
    ])
    assert.equal(s.open, 0)
    const [a] = await q(
      "SELECT reason, detail FROM audit_events WHERE action = 'admin.staffStatus' AND target_id = $1",
      [nurse.id],
    )
    assert.deepEqual(a, { reason: 'Nghỉ việc tổng hợp', detail: { fields: ['status'] } })

    assert.equal(
      (await call('POST', `/staff/${nurse.id}/status`, admin.token, { status: 'active', reason: 'Quay lại' })).status,
      204,
    )
    assert.equal((await call('GET', '/me', await session(nurse.id))).status, 200)
  }
})

test('status: needs a reason; not on oneself; not on an invited account', async () => {
  const doc = await staff('doctor')
  assert.equal((await call('POST', `/staff/${doc.id}/status`, admin.token, { status: 'locked' })).status, 400)
  assert.equal(
    (await call('POST', `/staff/${admin.id}/status`, admin.token, { status: 'locked', reason: 'Thử' })).status,
    403,
  )
  const invited = await staff('doctor', 'invited')
  const res = await call('POST', `/staff/${invited.id}/status`, admin.token, { status: 'locked', reason: 'Thử' })
  assert.deepEqual(
    envelope(res).details.map((d) => `${d.path}:${d.code}`),
    ['status:invited'],
  )
})

test('L11 regression: deactivating the last doctor of a team puts its patients in the uncovered report', async () => {
  const [{ id: team }] = await q('INSERT INTO care_teams (name) VALUES ($1) RETURNING id', [
    `Nhóm L15b ${randomUUID().slice(0, 6)}`,
  ])
  const doc = await staff('doctor', 'active', team)
  const [p] = await q(
    "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2024-01-01', 'nu', 'Teo đường mật', $2) RETURNING id",
    [`L15B-${randomUUID().slice(0, 8)}`, team],
  )
  const uncovered = async () =>
    uncoveredPatientsSchema
      .parse((await call('GET', '/reports/uncovered-patients', head.token)).body)
      .data.find((r) => r.teamId === team)
  assert.equal(await uncovered(), undefined)
  assert.equal(
    (await call('POST', `/staff/${doc.id}/status`, admin.token, { status: 'deactivated', reason: 'Chuyển công tác' }))
      .status,
    204,
  )
  assert.deepEqual(
    (await uncovered()).patients.map((x) => x.id),
    [p.id],
  )
})

for (const [path, change] of [
  ['status', (by, target) => call('POST', `/staff/${target.id}/status`, by.token, { status: 'locked', reason: 'Thử' })],
  ['role', (by, target) => call('PATCH', `/staff/${target.id}/role`, by.token, { role: 'nurse' })],
])
  test(`two admins change each other's ${path} at the same time: one succeeds, the last active admin stays (AF-09)`, async () => {
    // The database is shared by all files: only the two admins of this test may be active meanwhile.
    const others = await q(
      "UPDATE staff_users SET status = 'locked' WHERE role = 'admin' AND status = 'active' RETURNING id",
    )
    try {
      const [a, b] = [await staff('admin'), await staff('admin')]
      const results = await blockedOnAudit(db, 2, () => [change(a, b), change(b, a)])
      assert.deepEqual(results.map((r) => r.status).sort(), [204, 400])
      assert.deepEqual(
        envelope(results.find((r) => r.status === 400)).details.map((d) => `${d.path}:${d.code}`),
        [`${path}:lastAdmin`],
      )
      const [{ n }] = await q(
        "SELECT count(*)::int AS n FROM staff_users WHERE role = 'admin' AND status = 'active' AND id = ANY($1)",
        [[a.id, b.id]],
      )
      assert.equal(n, 1)
    } finally {
      await q("UPDATE staff_users SET status = 'active' WHERE id = ANY($1)", [others.map((o) => o.id)])
    }
  })
