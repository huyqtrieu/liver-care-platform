// M2-L14: FR-1004 staff invites — single use, 72 h (both sides), password ≥ 12 (11/12), TOTP + pledge; FR-901
// clinical invites only after the head approves (`staff:approve`, both steps audited, never self-approved).
// Fake SMS provider. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, afterEach, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { generate } = require('otplib')
const {
  activationInfoSchema,
  errorEnvelopeSchema,
  staffApprovalListSchema,
  staffInviteResultSchema,
} = require('@liver-care/contracts')

let app
let url
let db
let sms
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
const staff = async (role) => {
  const [s] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, $3, 'active') RETURNING id",
    [`u_${randomUUID()}`, role, `NV Tổng Hợp ${role}`],
  )
  const tokens = await db.transaction((tx) => tokenService.startSession(tx, s.id, clock.now()))
  return { id: s.id, token: tokens.accessToken }
}
const invitee = (role) => ({
  name: 'BS. Mới Tổng Hợp',
  username: `moi.${randomUUID().slice(0, 8)}`,
  phone: `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`,
  role,
})
const linkSentTo = (phone) => sms.sent.findLast((m) => m.phone === phone)?.text.match(/\/activate\/([\w-]+)/)?.[1]
const codeFor = (secret) => generate({ secret, epoch: Math.floor(clock.now().getTime() / 1000) })
const activate = async (token, over = {}) => {
  const info = activationInfoSchema.parse((await call('GET', `/auth/activation/${token}`)).body)
  return call('POST', `/auth/activation/${token}`, undefined, {
    password: 'mat-khau-12ky',
    code: await codeFor(info.totpSecret),
    pledgeVersion: info.pledgeVersion,
    ...over,
  })
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  ;({ clock } = require('../../dist/platform/clock.js'))
  const { DB } = require('../../dist/platform/db.js')
  const { SMS_SENDER } = require('../../dist/platform/sms.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  sms = app.get(SMS_SENDER)
  tokenService = app.get(TokenService)
  admin = await staff('admin')
  head = await staff('head')
})
afterEach(() => {
  clock.now = () => new Date()
})
afterAll(() => app?.close())

test('admin role: sent at once; activation with password 12 + TOTP + pledge; the link works once', async () => {
  const body = invitee('admin')
  const res = await call('POST', '/staff/invites', admin.token, body)
  assert.equal(res.status, 201, JSON.stringify(res.body))
  const result = staffInviteResultSchema.parse(res.body)
  assert.equal(result.status, 'sent')
  const token = linkSentTo(body.phone)
  assert.ok(token)
  const [stored] = await q('SELECT token_hash FROM staff_invites WHERE staff_id = $1', [result.staffId])
  assert.ok(stored.token_hash && stored.token_hash !== token, 'only the hash is stored')

  const short = await activate(token, { password: 'mat-khau-11' })
  assert.equal(short.status, 400)
  assert.equal(envelope(short).code, 'VALIDATION_FAILED')
  assert.equal((await activate(token)).status, 204)
  const [row] = await q(
    'SELECT status, mfa, pledge_version, password_hash IS NOT NULL AS pw FROM staff_users WHERE id = $1',
    [result.staffId],
  )
  assert.deepEqual(row, { status: 'active', mfa: true, pledge_version: 1, pw: true })
  assert.equal((await call('GET', `/auth/activation/${token}`)).status, 404, 'used')
  const audit = await q(
    "SELECT action FROM audit_events WHERE target_id = $1 AND action IN ('admin.staffInvite', 'admin.staffActivate') ORDER BY at",
    [result.staffId],
  )
  assert.deepEqual(
    audit.map((a) => a.action),
    ['admin.staffInvite', 'admin.staffActivate'],
  )

  // The new account signs in like anyone else.
  const login = await call('POST', '/auth/staff/login', undefined, {
    username: body.username,
    password: 'mat-khau-12ky',
  })
  assert.equal(login.status, 200)
})

test('72 h: the link works 1 s before and not at 72:00; the expiry is 72 h after sending', async () => {
  const body = invitee('admin')
  const t0 = new Date()
  clock.now = () => t0
  const result = staffInviteResultSchema.parse((await call('POST', '/staff/invites', admin.token, body)).body)
  assert.equal(new Date(result.expiresAt).getTime() - t0.getTime(), 72 * 3_600_000)
  const token = linkSentTo(body.phone)
  clock.now = () => new Date(t0.getTime() + 72 * 3_600_000 - 1000)
  assert.equal((await call('GET', `/auth/activation/${token}`)).status, 200)
  clock.now = () => new Date(t0.getTime() + 72 * 3_600_000)
  const late = await call('GET', `/auth/activation/${token}`)
  assert.equal(late.status, 404)
  assert.equal(envelope(late).code, 'NOT_FOUND')
})

test('clinical role waits for the head: no link until approved; approval audited; deciding twice → 409', async () => {
  const body = invitee('doctor')
  const result = staffInviteResultSchema.parse((await call('POST', '/staff/invites', admin.token, body)).body)
  assert.deepEqual([result.status, result.expiresAt], ['pendingApproval', null])
  assert.equal(linkSentTo(body.phone), undefined)

  assert.equal((await call('GET', '/staff/approvals', admin.token)).status, 403)
  const list = staffApprovalListSchema.parse((await call('GET', '/staff/approvals', head.token)).body)
  const request = list.data.find((a) => a.target.id === result.staffId)
  assert.deepEqual([request.kind, request.target.role, request.requestedBy.id], ['invite', 'doctor', admin.id])

  for (const who of [admin, await staff('doctor')])
    assert.equal((await call('POST', `/staff/approvals/${request.id}/approve`, who.token)).status, 403)
  assert.equal((await call('POST', `/staff/approvals/${request.id}/approve`, head.token)).status, 204)
  const token = linkSentTo(body.phone)
  assert.ok(token)
  assert.equal((await call('POST', `/staff/approvals/${request.id}/reject`, head.token)).status, 409)
  assert.equal((await activate(token)).status, 204)
  const audit = await q("SELECT actor_id FROM audit_events WHERE action = 'admin.staffApprove' AND target_id = $1", [
    result.staffId,
  ])
  assert.deepEqual(audit, [{ actor_id: head.id }])
})

test('rejected invite: no link, the account is deactivated', async () => {
  const body = invitee('nurse')
  const result = staffInviteResultSchema.parse((await call('POST', '/staff/invites', admin.token, body)).body)
  const [request] = await q('SELECT id FROM staff_approvals WHERE staff_id = $1', [result.staffId])
  assert.equal((await call('POST', `/staff/approvals/${request.id}/reject`, head.token)).status, 204)
  assert.equal(linkSentTo(body.phone), undefined)
  assert.deepEqual(await q('SELECT status FROM staff_users WHERE id = $1', [result.staffId]), [
    { status: 'deactivated' },
  ])
})

test('nobody decides their own request (service check and DB CHECK)', async () => {
  const body = invitee('nurse')
  const result = staffInviteResultSchema.parse((await call('POST', '/staff/invites', admin.token, body)).body)
  const [own] = await q(
    "INSERT INTO staff_approvals (kind, staff_id, requested_by) VALUES ('mfaReset', $1, $2) RETURNING id",
    [result.staffId, head.id],
  )
  const res = await call('POST', `/staff/approvals/${own.id}/approve`, head.token)
  assert.equal(res.status, 403)
  assert.equal(envelope(res).code, 'SCOPE_DENIED')
  await assert.rejects(q('UPDATE staff_approvals SET decided_by = requested_by WHERE id = $1', [own.id]))
})

test('wrong TOTP → 400 code:mismatch; the 6th try → 429; old pledge → 400; taken username → 400', async () => {
  const body = invitee('admin')
  await call('POST', '/staff/invites', admin.token, body)
  const token = linkSentTo(body.phone)
  const old = await activate(token, { pledgeVersion: 0 })
  assert.deepEqual(envelope(old).details, [
    { path: 'pledgeVersion', code: 'outdated', message: 'Pledge version is not the current one' },
  ])
  for (let i = 0; i < 4; i++) {
    const res = await activate(token, { code: '000000' })
    assert.deepEqual(
      envelope(res).details.map((d) => `${d.path}:${d.code}`),
      ['code:mismatch'],
    )
  }
  assert.equal((await activate(token, { code: '000000' })).status, 400, '5th try still counts')
  const sixth = await activate(token)
  assert.equal(sixth.status, 429)
  assert.equal(envelope(sixth).code, 'RATE_LIMITED')

  const again = await call('POST', '/staff/invites', admin.token, { ...invitee('admin'), username: body.username })
  assert.deepEqual(
    envelope(again).details.map((d) => `${d.path}:${d.code}`),
    ['username:taken'],
  )
})

test('only user:manage invites: head and doctor → 403', async () => {
  for (const who of [head, await staff('doctor')])
    assert.equal((await call('POST', '/staff/invites', who.token, invitee('nurse'))).status, 403)
})
