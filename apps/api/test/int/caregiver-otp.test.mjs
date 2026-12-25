// M2-L8b: FR-1005 caregiver OTP — always {resendAfterSec: 60}, 6 digits, TTL 300 s, resend after 60 s, 5 sends/h,
// 5 wrong answers void the code; both sides of every limit; same answers with and without an account; a right code
// opens the M2-L8a session with every link status for M2-L8c. Fake SMS provider (OQ-006). Synthetic numbers only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomInt, randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, afterEach, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { errorEnvelopeSchema, otpSentSchema, patientSignInSchema } = require('@liver-care/contracts')

let app
let url
let db
let sms
let crypto
let store
let clock
let base

const q = async (text, params) => (await db.$client.query(text, params)).rows
const post = async (path, body, token) => {
  const res = await fetch(`${url}/v1${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : undefined }
}
const get = async (path, token) =>
  (await fetch(`${url}/v1${path}`, { headers: { authorization: `Bearer ${token}` } })).json()
const at = (sec) => {
  clock.now = () => new Date(base + sec * 1000)
}
const phone = () => `09${String(randomInt(0, 1e8)).padStart(8, '0')}`
const send = (p) => post('/auth/patient/otp', { phone: p })
const verify = (p, code) => post('/auth/patient/otp/verify', { phone: p, code })
const codeSentTo = (p) => {
  const msg = sms.sent.findLast((m) => m.phone === p)
  return msg?.text.match(/\d{6}/)[0]
}
const wrong = (code) => String((Number(code) + 1) % 1_000_000).padStart(6, '0')
const envelope = (res) => errorEnvelopeSchema.parse(res.body)
/** Caregiver account on `p` with links in the given statuses (one patient each). */
const account = async (p, status = 'active', linkStatuses = ['active']) => {
  const [u] = await q(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, $2) RETURNING id",
    [crypto.phoneHmac(p), status],
  )
  const [{ id: team }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm L8b') RETURNING id")
  for (const s of linkStatuses) {
    const [pt] = await q(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2024-01-01', 'nu', 'Teo đường mật', $2) RETURNING id",
      [`L8B-${randomUUID().slice(0, 8)}`, team],
    )
    await q(
      "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, 'Mẹ', 'guardian', 'full', $3)",
      [u.id, pt.id, s],
    )
  }
  return u.id
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  ;({ clock } = require('../../dist/platform/clock.js'))
  const { DB } = require('../../dist/platform/db.js')
  const { MESSAGE_SENDER } = require('../../dist/platform/messages.js')
  const { FIELD_CRYPTO } = require('../../dist/platform/crypto.js')
  const { KEY_STORE } = require('../../dist/platform/key-store.js')
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  sms = app.get(MESSAGE_SENDER)
  crypto = app.get(FIELD_CRYPTO)
  store = app.get(KEY_STORE)
})
afterEach(() => {
  clock.now = () => new Date()
})
afterAll(() => app?.close())

const fresh = () => {
  base = Date.now()
  at(0)
}

test('send: same answer with and without an account; SMS only to an account; the code is stored hashed', async () => {
  fresh()
  const known = phone()
  const unknown = phone()
  await account(known)
  for (const p of [known, unknown]) {
    const res = await send(p)
    assert.equal(res.status, 200)
    assert.deepEqual(otpSentSchema.parse(res.body), { resendAfterSec: 60 })
  }
  const code = codeSentTo(known)
  assert.match(code, /^\d{6}$/)
  assert.equal(codeSentTo(unknown), undefined)
  const stored = JSON.parse(await store.get(`auth:otp-code:${crypto.phoneHmac(known)}`))
  assert.ok(stored.hash && !stored.hash.includes(code))
})

test('resend: 59 s → 429 RATE_LIMITED (retryAfter 1); 60 s → 200; same for an unknown number', async () => {
  for (const [p, known] of [
    [phone(), true],
    [phone(), false],
  ]) {
    fresh()
    if (known) await account(p)
    assert.equal((await send(p)).status, 200)
    at(59)
    const early = await send(p)
    assert.equal(early.status, 429)
    assert.equal(envelope(early).code, 'RATE_LIMITED')
    assert.equal(envelope(early).retryAfter, 1)
    at(60)
    assert.equal((await send(p)).status, 200)
  }
})

test('5 sends per hour: the 6th → 429 until the first leaves the hour; same for an unknown number', async () => {
  const known = phone()
  await account(known)
  for (const p of [known, phone()]) {
    fresh()
    for (let i = 0; i < 5; i++) {
      at(i * 60)
      assert.equal((await send(p)).status, 200, `send ${i + 1}`)
    }
    at(300)
    const sixth = await send(p)
    assert.equal(sixth.status, 429)
    assert.equal(envelope(sixth).retryAfter, 3300)
    at(3599)
    assert.equal((await send(p)).status, 429)
    at(3600)
    assert.equal((await send(p)).status, 200)
  }
})

test('TTL 300 s: verify at 299 s works; at 300 s → 400 OTP_EXPIRED', async () => {
  const p = phone()
  await account(p)
  fresh()
  await send(p)
  at(299)
  assert.equal((await verify(p, codeSentTo(p))).status, 200)
  at(400)
  await send(p)
  at(700)
  const late = await verify(p, codeSentTo(p))
  assert.equal(late.status, 400)
  assert.equal(envelope(late).code, 'OTP_EXPIRED')
})

test('4 wrong answers then the right one → 200; 5 wrong answers void the code (the right one then fails)', async () => {
  const p = phone()
  await account(p)
  fresh()
  await send(p)
  for (let i = 0; i < 4; i++) {
    const res = await verify(p, wrong(codeSentTo(p)))
    assert.equal(res.status, 400)
    assert.deepEqual(envelope(res).details, [{ path: 'code', code: 'mismatch', message: 'Wrong code' }])
  }
  assert.equal((await verify(p, codeSentTo(p))).status, 200)

  const q2 = phone()
  await account(q2)
  at(0)
  await send(q2)
  for (let i = 0; i < 4; i++) assert.equal(envelope(await verify(q2, wrong(codeSentTo(q2)))).code, 'VALIDATION_FAILED')
  assert.equal(envelope(await verify(q2, wrong(codeSentTo(q2)))).code, 'OTP_EXPIRED', '5th wrong voids')
  assert.equal(envelope(await verify(q2, codeSentTo(q2))).code, 'OTP_EXPIRED')
  const failed = await q(
    "SELECT count(*)::int AS n FROM audit_events WHERE action = 'auth.otpFailed' AND actor_id = (SELECT id FROM patient_users WHERE phone_hmac = $1)",
    [crypto.phoneHmac(q2)],
  )
  assert.equal(failed[0].n, 5)
})

// The race shows only in some rounds, hence many of them.
test('parallel wrong answers: a code is never compared more than 5 times', async () => {
  for (let round = 0; round < 40; round++) {
    const p = phone()
    const id = await account(p)
    fresh()
    await send(p)
    const code = codeSentTo(p)
    await Promise.all(Array.from({ length: 30 }, () => verify(p, wrong(code))))
    const [{ n }] = await q(
      "SELECT count(*)::int AS n FROM audit_events WHERE action = 'auth.otpFailed' AND actor_id = $1",
      [id],
    )
    assert.equal(n, 5, `round ${round}`)
    assert.equal(envelope(await verify(p, code)).code, 'OTP_EXPIRED')
  }
}, 30_000)

test('an unknown number never gets past verify: wrong → mismatch, no code ever sent', async () => {
  fresh()
  const p = phone()
  await send(p)
  assert.equal(envelope(await verify(p, '123456')).code, 'VALIDATION_FAILED')
  assert.equal(envelope(await verify(phone(), '123456')).code, 'OTP_EXPIRED', 'never asked')
})

test('right code → caregiver session (M2-L8a), every link status, audit auth.login; the code works once', async () => {
  const p = phone()
  const all = ['invited', 'pending', 'active', 'reconfirm', 'revoked', 'expired']
  const id = await account(p, 'active', all)
  fresh()
  // +84 and spaces: the same number.
  await send(`+84 ${p.slice(1, 4)} ${p.slice(4)}`)
  const res = await verify(p, codeSentTo(p))
  assert.equal(res.status, 200, JSON.stringify(res.body))
  const signIn = patientSignInSchema.parse(res.body)
  assert.deepEqual([...signIn.linkStatuses].sort(), [...all].sort())
  const me = await get('/me', signIn.accessToken)
  assert.equal(me.role, 'caregiver')
  assert.equal(me.patientCodes.length, 1)
  const login = await q("SELECT actor_kind, outcome FROM audit_events WHERE action = 'auth.login' AND actor_id = $1", [
    id,
  ])
  assert.deepEqual(login, [{ actor_kind: 'patientUser', outcome: 'ok' }])
  assert.equal(envelope(await verify(p, codeSentTo(p))).code, 'OTP_EXPIRED')
})

test('right code on an invited or locked account → 403 ACCOUNT_LOCKED with the status; no session', async () => {
  for (const status of ['invited', 'locked', 'deactivated']) {
    const p = phone()
    const id = await account(p, status)
    fresh()
    await send(p)
    const res = await verify(p, codeSentTo(p))
    assert.equal(res.status, 403, status)
    assert.equal(envelope(res).code, 'ACCOUNT_LOCKED')
    assert.deepEqual(
      envelope(res).details.map((d) => `${d.path}:${d.code}`),
      [`status:${status}`],
    )
    assert.deepEqual(await q('SELECT id FROM patient_sessions WHERE user_id = $1', [id]), [])
  }
})

test('a malformed number → 400 VALIDATION_FAILED', async () => {
  for (const bad of ['12345', '0912abc345', '+1 202 555 0100']) {
    const res = await send(bad)
    assert.equal(res.status, 400, bad)
    assert.equal(envelope(res).code, 'VALIDATION_FAILED')
  }
})
