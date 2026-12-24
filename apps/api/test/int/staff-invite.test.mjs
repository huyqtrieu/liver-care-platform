// M2-L14: FR-1004 staff invites — single use, 72 h (both sides), password ≥ 12 (11/12), TOTP + pledge; FR-901
// clinical invites only after the head approves (`staff:approve`, both steps audited, never self-approved).
// Fake SMS provider. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { setTimeout as sleep } from 'node:timers/promises'
import { afterAll, afterEach, beforeAll, inject, test, vi } from 'vitest'
import { blockedOnAudit } from './blocked-on-audit.mjs'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { Logger } = require('@nestjs/common')
const { NestFactory } = require('@nestjs/core')
const { generate } = require('otplib')
const {
  activationInfoSchema,
  errorEnvelopeSchema,
  staffApprovalListSchema,
  staffApproveResultSchema,
  staffInviteResultSchema,
  staffResendLinkResultSchema,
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
  const { MESSAGE_SENDER } = require('../../dist/platform/messages.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  sms = app.get(MESSAGE_SENDER)
  tokenService = app.get(TokenService)
  admin = await staff('admin')
  head = await staff('head')
})
afterEach(() => {
  vi.restoreAllMocks()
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
  const approved = await call('POST', `/staff/approvals/${request.id}/approve`, head.token)
  assert.deepEqual([approved.status, approved.body], [200, { link: 'sent' }])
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

// AF-06: a failed SMS after the commit is an answer, not a 500; an admin sends the link again.
const invite = async (role) => {
  const body = invitee(role)
  const res = await call('POST', '/staff/invites', admin.token, body)
  assert.equal(res.status, 201, JSON.stringify(res.body))
  return { ...body, ...staffInviteResultSchema.parse(res.body) }
}
const approve = async (staffId, verb = 'approve') => {
  const [r] = await q("SELECT id FROM staff_approvals WHERE staff_id = $1 AND status = 'pending'", [staffId])
  return call('POST', `/staff/approvals/${r.id}/${verb}`, head.token)
}
const resend = (staffId, who = admin) => call('POST', `/staff/${staffId}/resend-link`, who.token)
const linkStatus = async (token) => (await call('GET', `/auth/activation/${token}`)).status
/** The next SMS fails with the number and the link in the message, as a provider error may; returns what was logged. */
const smsDown = () => {
  const lines = []
  vi.spyOn(sms, 'send').mockImplementation(async (phone, { text }) => {
    lines.lost = { phone, token: text.match(/\/activate\/([\w-]+)/)[1] }
    throw new Error(`cannot reach ${phone}: ${text}`)
  })
  for (const level of ['error', 'warn'])
    vi.spyOn(Logger.prototype, level).mockImplementation((...args) => lines.push(JSON.stringify(args)))
  return lines
}
/** A TOTP time step works once per person (M2-L3), so a second activation of the same person needs a later one. */
const nextTotpStep = () => {
  const t = new Date(clock.now().getTime() + 60_000)
  clock.now = () => t
}
const tick = (seconds) => {
  const t = new Date(clock.now().getTime() + seconds * 1000)
  clock.now = () => t
}
const assertLogged = (lines) => {
  assert.equal(lines.length, 1, 'one line per failure')
  assert.ok(!lines[0].includes(lines.lost.phone) && !lines[0].includes(lines.lost.token), lines[0])
  assert.ok(!lines[0].includes('activate'), lines[0])
}

test('AF-06: SMS down on invite → 201 sendFailed, all saved; resend delivers a new link and the old one is dead', async () => {
  const log = smsDown()
  const person = await invite('admin')
  assert.equal(person.status, 'sendFailed')
  assert.ok(person.expiresAt)
  assertLogged(log)
  vi.restoreAllMocks()

  const t0 = new Date(Date.now() + 60_000)
  clock.now = () => t0
  const res = await resend(person.staffId)
  assert.equal(res.status, 200, JSON.stringify(res.body))
  assert.deepEqual(staffResendLinkResultSchema.parse(res.body), {
    link: 'sent',
    expiresAt: new Date(t0.getTime() + 72 * 3_600_000).toISOString(),
  })
  const token = linkSentTo(person.phone)
  assert.notEqual(token, log.lost.token)
  assert.equal(await linkStatus(log.lost.token), 404, 'old link')
  assert.equal((await activate(token)).status, 204, 'new link')
  assert.deepEqual(
    await q(
      "SELECT actor_id, category, outcome FROM audit_events WHERE action = 'admin.staffResendLink' AND target_id = $1",
      [person.staffId],
    ),
    [{ actor_id: admin.id, category: 'admin', outcome: 'ok' }],
  )
})

test('AF-06: SMS down on approve → 200 failed and the decision stays; resend reports its own failure too', async () => {
  const person = await invite('doctor')
  const log = smsDown()
  const approved = await approve(person.staffId)
  assert.equal(approved.status, 200, JSON.stringify(approved.body))
  assert.deepEqual(staffApproveResultSchema.parse(approved.body), { link: 'failed' })
  assertLogged(log)
  assert.deepEqual(await q('SELECT status FROM staff_approvals WHERE staff_id = $1', [person.staffId]), [
    { status: 'approved' },
  ])
  log.length = 0
  const again = await resend(person.staffId)
  assert.deepEqual([again.status, again.body.link], [200, 'failed'])
  assertLogged(log)
  vi.restoreAllMocks()
  tick(60)
  assert.equal((await resend(person.staffId)).body.link, 'sent')
  assert.equal((await activate(linkSentTo(person.phone))).status, 204)
})

test('AF-06: an expired unused link can be sent again; the tries counter starts over', async () => {
  const person = await invite('admin')
  const old = linkSentTo(person.phone)
  for (let i = 0; i < 5; i++) assert.equal((await activate(old, { code: '000000' })).status, 400)
  assert.equal((await activate(old)).status, 429)
  const later = new Date(Date.now() + 73 * 3_600_000)
  clock.now = () => later
  assert.equal(await linkStatus(old), 404, 'expired')
  // The admin's own session is over by then: sign in again.
  const res = await resend(person.staffId, await staff('admin'))
  assert.equal(res.status, 200, JSON.stringify(res.body))
  assert.equal((await activate(linkSentTo(person.phone))).status, 204)
})

test('AF-06: MFA reset: nothing to resend before the head approves, then a new link re-enrols, then 409 again', async () => {
  const person = await invite('admin')
  await activate(linkSentTo(person.phone))
  const refused = async (why) => {
    const res = await resend(person.staffId)
    assert.equal(res.status, 409, why)
    assert.equal(envelope(res).code, 'INVALID_TRANSITION')
  }
  await refused('already activated')
  assert.equal((await call('POST', `/staff/${person.staffId}/mfa-reset`, admin.token)).status, 202)
  await refused('reset not approved')
  assert.deepEqual((await approve(person.staffId)).body, { link: 'sent' })
  const old = linkSentTo(person.phone)
  await q("UPDATE staff_users SET status = 'locked' WHERE id = $1", [person.staffId])
  await refused('locked account')
  await q("UPDATE staff_users SET status = 'active' WHERE id = $1", [person.staffId])
  assert.equal((await resend(person.staffId)).status, 200)
  assert.equal(await linkStatus(old), 404)
  nextTotpStep()
  assert.equal((await activate(linkSentTo(person.phone))).status, 204)
  await refused('re-enrolled')
})

test('AF-06: waiting or rejected invite → 409 and nothing sent; oneself → 403; unknown → 404; head → 403', async () => {
  const person = await invite('nurse')
  const waiting = await resend(person.staffId)
  assert.deepEqual([waiting.status, envelope(waiting).code], [409, 'INVALID_TRANSITION'])
  assert.equal((await approve(person.staffId, 'reject')).status, 204)
  const rejected = await resend(person.staffId)
  assert.deepEqual([rejected.status, envelope(rejected).code], [409, 'INVALID_TRANSITION'])
  assert.equal(linkSentTo(person.phone), undefined)
  assert.equal(
    (await q("SELECT 1 FROM audit_events WHERE action = 'admin.staffResendLink' AND target_id = $1", [person.staffId]))
      .length,
    0,
  )
  const self = await resend(admin.id)
  assert.deepEqual([self.status, envelope(self).code], [403, 'SCOPE_DENIED'])
  assert.equal((await resend(randomUUID())).status, 404)
  assert.equal((await resend(person.staffId, head)).status, 403)
})

test('resend limit per person: 60 s apart, 5 an hour; a refused resend keeps the current link', async () => {
  const person = await invite('admin')
  const other = await invite('admin')
  tick(0)
  assert.equal((await resend(person.staffId)).status, 200)
  const link = linkSentTo(person.phone)
  tick(59)
  const early = await resend(person.staffId)
  assert.deepEqual([early.status, envelope(early).code, early.body.retryAfter], [429, 'RATE_LIMITED', 1])
  assert.equal(linkSentTo(person.phone), link)
  assert.equal(await linkStatus(link), 200)
  assert.equal((await resend(other.staffId)).status, 200, 'counted per person')
  tick(1)
  for (let i = 0; i < 4; i++) {
    assert.equal((await resend(person.staffId)).status, 200, `resend ${i + 2}`)
    tick(60)
  }
  const sixth = await resend(person.staffId)
  assert.deepEqual([sixth.status, sixth.body.retryAfter], [429, 3600 - 300])
  assert.equal(
    (await q("SELECT 1 FROM audit_events WHERE action = 'admin.staffResendLink' AND target_id = $1", [person.staffId]))
      .length,
    5,
  )
})

test('AF-06: two resends at the same time: one is sent, the other is refused (429)', async () => {
  const person = await invite('admin')
  const before = sms.sent.length
  const results = await blockedOnAudit(db, 2, () => [resend(person.staffId), resend(person.staffId)])
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 429])
  assert.equal(sms.sent.length, before + 1)
  assert.equal(await linkStatus(linkSentTo(person.phone)), 200)
})

test('AF-06: resend and activation with the old link at the same time: only the first one takes effect', async () => {
  /** Starts `f` once the other request holds the invite row and waits on the audit lock. */
  const second = async (f) => {
    const waiting = "SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'"
    for (let i = 0; i < 100 && !(await q(waiting)).length; i++) await sleep(20)
    return f()
  }
  const a = await invite('admin')
  const old = linkSentTo(a.phone)
  const resendFirst = await blockedOnAudit(db, 2, () => [resend(a.staffId), second(() => activate(old))])
  assert.deepEqual(
    resendFirst.map((r) => r.status),
    [200, 404],
  )
  nextTotpStep()
  assert.equal((await activate(linkSentTo(a.phone))).status, 204)

  const b = await invite('admin')
  const link = linkSentTo(b.phone)
  const activateFirst = await blockedOnAudit(db, 2, () => [activate(link), second(() => resend(b.staffId))])
  assert.deepEqual(
    activateFirst.map((r) => r.status),
    [204, 409],
  )
})
