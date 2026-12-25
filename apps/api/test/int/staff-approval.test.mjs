// M2-L15a: FR-901 two-person rule for team assignment (FR-902) and MFA reset — no effect before the head approves,
// both steps audited, nobody decides their own request or one about themselves; approved team sets reach `access`
// through `identity.staffTeamsApproved.v1` (ADR-017). Fake SMS provider. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'
import { blockedOnAudit } from './blocked-on-audit.mjs'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { generate } = require('otplib')
const {
  activationInfoSchema,
  errorEnvelopeSchema,
  staffApprovalListSchema,
  staffListSchema,
} = require('@liver-care/contracts')

let app
let url
let db
let sms
let audit
let tokenService
let clock
let processorFor
let applyStaffTeams
let admin
let head
let head2
let teamA
let teamB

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
const phone = () => `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`
const session = async (id) => (await db.transaction((tx) => tokenService.startSession(tx, id, clock.now()))).accessToken
const staff = async (role, teamId) => {
  const p = phone()
  const [s] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, $3, 'active') RETURNING id",
    [`u_${randomUUID()}`, role, `NV Tổng Hợp ${role}`],
  )
  const crypto = app.get(require('../../dist/platform/crypto.js').FIELD_CRYPTO)
  await q('UPDATE staff_users SET phone_enc = $2, phone_hmac = $3, totp_secret_enc = $4, mfa = true WHERE id = $1', [
    s.id,
    crypto.encrypt(p, `staff_users.phone_enc:${s.id}`),
    crypto.phoneHmac(p),
    crypto.encrypt('JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', `staff_users.totp_secret_enc:${s.id}`),
  ])
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, s.id])
  return { id: s.id, phone: p, token: await session(s.id) }
}
const pendingFor = async (token, staffId, kind) =>
  staffApprovalListSchema
    .parse((await call('GET', '/staff/approvals', token)).body)
    .data.find((a) => a.target.id === staffId && a.kind === kind)
const teamsOf = async (staffId) =>
  (await q('SELECT team_id FROM team_members WHERE staff_id = $1 ORDER BY team_id', [staffId])).map((r) => r.team_id)
/** What the worker does: the outbox event of this staff member through the `access` consumer. */
const deliverTeams = async (staffId) => {
  const [row] = await q(
    "SELECT envelope FROM outbox WHERE type = 'identity.staffTeamsApproved.v1' AND envelope->'payload'->>'staffId' = $1 ORDER BY created_at DESC LIMIT 1",
    [staffId],
  )
  await processorFor(db, audit, applyStaffTeams)({ data: row.envelope })
  return row.envelope
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  ;({ clock } = require('../../dist/platform/clock.js'))
  const { DB } = require('../../dist/platform/db.js')
  const { AUDIT } = require('../../dist/platform/audit.js')
  const { MESSAGE_SENDER } = require('../../dist/platform/messages.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  ;({ processorFor } = require('../../dist/platform/subscribe.js'))
  ;({ applyStaffTeams } = require('../../dist/modules/access/index.js'))
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  audit = app.get(AUDIT)
  sms = app.get(MESSAGE_SENDER)
  tokenService = app.get(TokenService)
  ;[{ id: teamA }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm L15a A') RETURNING id")
  ;[{ id: teamB }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm L15a B') RETURNING id")
  admin = await staff('admin')
  head = await staff('head')
  head2 = await staff('head')
})
afterAll(() => app?.close())

test('GET /staff: admin and head read accounts with their teams; nurse → 403', async () => {
  const nurse = await staff('nurse', teamA)
  for (const who of [admin, head]) {
    const list = staffListSchema.parse((await call('GET', '/staff', who.token)).body)
    assert.deepEqual(list.data.find((s) => s.id === nurse.id).teamIds, [teamA])
  }
  assert.equal((await call('GET', '/staff', nurse.token)).status, 403)
})

test('teams: nothing changes until the head approves; then the access consumer applies the whole new set', async () => {
  const doc = await staff('doctor', teamA)
  const [{ id: patientB }] = await q(
    "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2024-01-01', 'nu', 'Teo đường mật', $2) RETURNING id",
    [`L15-${randomUUID().slice(0, 8)}`, teamB],
  )
  const res = await call('POST', `/staff/${doc.id}/teams`, admin.token, { teamIds: [teamB] })
  assert.equal(res.status, 202, JSON.stringify(res.body))
  assert.deepEqual(await teamsOf(doc.id), [teamA], 'no effect yet')
  assert.equal((await call('POST', `/staff/${doc.id}/teams`, admin.token, { teamIds: [teamA, teamB] })).status, 409)

  const request = await pendingFor(head.token, doc.id, 'teams')
  assert.deepEqual(request.teams, [{ id: teamB, name: 'Nhóm L15a B' }])
  const approved = await call('POST', `/staff/approvals/${request.id}/approve`, head.token)
  assert.deepEqual([approved.status, approved.body], [200, { link: 'none' }])
  assert.deepEqual(await teamsOf(doc.id), [teamA], 'applied by the consumer, not by identity')
  const event = await deliverTeams(doc.id)
  assert.deepEqual(event.payload, { staffId: doc.id, teamIds: [teamB] })
  assert.deepEqual(await teamsOf(doc.id), [teamB])
  assert.equal((await call('GET', `/patients/${patientB}`, doc.token)).status, 200, 'scope on the next request')
  const steps = await q(
    "SELECT action, actor_id FROM audit_events WHERE target_id = $1 AND action IN ('admin.staffTeamsRequest', 'admin.staffApprove') ORDER BY at",
    [doc.id],
  )
  assert.deepEqual(steps, [
    { action: 'admin.staffTeamsRequest', actor_id: admin.id },
    { action: 'admin.staffApprove', actor_id: head.id },
  ])
})

test('teams: an older approval arriving late does not overwrite a newer one; a rejected set changes nothing', async () => {
  const nurse = await staff('nurse', teamA)
  const run = async (teamIds) => {
    await call('POST', `/staff/${nurse.id}/teams`, admin.token, { teamIds })
    const r = await pendingFor(head.token, nurse.id, 'teams')
    await call('POST', `/staff/approvals/${r.id}/approve`, head.token)
    const [row] = await q(
      "SELECT envelope FROM outbox WHERE type = 'identity.staffTeamsApproved.v1' AND envelope->>'correlationId' = $1",
      [r.id],
    )
    return row.envelope
  }
  const older = await run([teamB])
  const newer = await run([teamA, teamB])
  await processorFor(db, audit, applyStaffTeams)({ data: newer })
  await processorFor(db, audit, applyStaffTeams)({ data: older })
  assert.deepEqual(await teamsOf(nurse.id), [teamA, teamB].sort())

  await call('POST', `/staff/${nurse.id}/teams`, admin.token, { teamIds: [] })
  const r = await pendingFor(head.token, nurse.id, 'teams')
  assert.equal((await call('POST', `/staff/approvals/${r.id}/reject`, head.token)).status, 204)
  assert.deepEqual(await teamsOf(nurse.id), [teamA, teamB].sort())
})

test('teams: only nurse/doctor, known teams, not oneself, only team:manage', async () => {
  const other = await staff('head')
  assert.deepEqual(
    envelope(await call('POST', `/staff/${other.id}/teams`, admin.token, { teamIds: [teamA] })).details.map(
      (d) => `${d.path}:${d.code}`,
    ),
    ['role:notClinical'],
  )
  const doc = await staff('doctor')
  assert.deepEqual(
    envelope(await call('POST', `/staff/${doc.id}/teams`, admin.token, { teamIds: [randomUUID()] })).details.map(
      (d) => `${d.path}:${d.code}`,
    ),
    ['teamIds.0:unknownTeam'],
  )
  assert.equal((await call('POST', `/staff/${admin.id}/teams`, admin.token, { teamIds: [] })).status, 403)
  assert.equal((await call('POST', `/staff/${doc.id}/teams`, head.token, { teamIds: [teamA] })).status, 403)
})

test('MFA reset: after approval the sessions end, TOTP is gone, a link sets password + TOTP again', async () => {
  const doc = await staff('doctor', teamA)
  assert.equal((await call('POST', `/staff/${doc.id}/mfa-reset`, admin.token)).status, 202)
  assert.equal((await call('GET', '/me', doc.token)).status, 200, 'no effect before approval')
  const r = await pendingFor(head.token, doc.id, 'mfaReset')
  const approved = await call('POST', `/staff/approvals/${r.id}/approve`, head.token)
  assert.deepEqual([approved.status, approved.body], [200, { link: 'sent' }])
  assert.equal((await call('GET', '/me', doc.token)).status, 401, 'sessions ended')
  assert.deepEqual(await q('SELECT mfa, totp_secret_enc, status FROM staff_users WHERE id = $1', [doc.id]), [
    { mfa: false, totp_secret_enc: null, status: 'active' },
  ])
  const token = sms.sent.findLast((m) => m.phone === doc.phone)?.text.match(/\/activate\/([\w-]+)/)[1]
  const info = activationInfoSchema.parse((await call('GET', `/auth/activation/${token}`)).body)
  const code = await generate({ secret: info.totpSecret, epoch: Math.floor(clock.now().getTime() / 1000) })
  const done = await call('POST', `/auth/activation/${token}`, undefined, {
    password: 'mat-khau-moi-12',
    code,
    pledgeVersion: info.pledgeVersion,
  })
  assert.equal(done.status, 204, JSON.stringify(done.body))
  assert.deepEqual(await q('SELECT mfa, status FROM staff_users WHERE id = $1', [doc.id]), [
    { mfa: true, status: 'active' },
  ])
  const reenrol = await q(
    "SELECT count(*)::int AS n FROM audit_events WHERE action = 'admin.staffMfaReenrol' AND target_id = $1",
    [doc.id],
  )
  assert.equal(reenrol[0].n, 1)
})

test('nobody decides a request about themselves; nobody asks for their own MFA reset', async () => {
  assert.equal((await call('POST', `/staff/${head.id}/mfa-reset`, admin.token)).status, 202)
  const r = await pendingFor(head2.token, head.id, 'mfaReset')
  const own = await call('POST', `/staff/approvals/${r.id}/approve`, head.token)
  assert.equal(own.status, 403)
  assert.equal(envelope(own).code, 'SCOPE_DENIED')
  assert.equal((await call('POST', `/staff/approvals/${r.id}/reject`, head2.token)).status, 204)
  assert.equal((await call('POST', `/staff/${admin.id}/mfa-reset`, admin.token)).status, 403)
})

for (const [kind, request] of [
  ['teams', (id) => call('POST', `/staff/${id}/teams`, admin.token, { teamIds: [teamA] })],
  ['mfaReset', (id) => call('POST', `/staff/${id}/mfa-reset`, admin.token)],
])
  test(`two ${kind} requests for one person at the same time: one 202, one 409, one row waiting (AF-09)`, async () => {
    const doc = await staff('doctor')
    const results = await blockedOnAudit(db, 2, () => [request(doc.id), request(doc.id)])
    assert.deepEqual(results.map((r) => r.status).sort(), [202, 409])
    assert.equal(envelope(results.find((r) => r.status === 409)).code, 'INVALID_TRANSITION')
    assert.equal((await q('SELECT 1 FROM staff_approvals WHERE staff_id = $1 AND kind = $2', [doc.id, kind])).length, 1)
  })
