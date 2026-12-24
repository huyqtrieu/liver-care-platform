// M3.8: staff extraction request and the FR-407 gate chain over HTTP (FR-402, FR-406, FR-407, D14, D27, HZ-06,
// HZ-51): 503 → 401 → 403 scope → 403 consent → 409 not clean → 409 state → 429 rate limit; the PostgreSQL fallback of
// the limit with Valkey down; the extraction read by role. ai-extractor is a node:http fake (only /health is hit: the
// consumer that reads runs in the worker, not here). Documents and reads are inserted straight into the test DB.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, describe, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { documentExtractionSchema, errorEnvelopeSchema, medicalDocumentSchema } = require('@liver-care/contracts')

const LIMIT = 30
const HOUR = 3_600_000

let app
let offApp
let url
let offUrl
let db
let store
let tokenService
let takeExtractSlot
let teamA
let patientA
const extractor = createServer((req, res) => {
  if (req.url !== '/health') return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ enabled: true }))
})

const q = async (text, params) => (await db.$client.query(text, params)).rows
const send = async (base, method, path, token) => {
  const res = await fetch(`${base}/v1${path}`, {
    method,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : undefined }
}
const extract = (token, id, base = url) => send(base, 'POST', `/documents/${id}/extract`, token)
const extraction = (token, id) => send(url, 'GET', `/documents/${id}/extraction`, token)
const codeOf = (res) => errorEnvelopeSchema.parse(res.body).code

const insertPatient = async (team) =>
  (
    await q(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2024-01-01', 'nu', 'Teo đường mật', $2) RETURNING id",
      [`T-${randomUUID()}`, team],
    )
  )[0].id
const staffUser = async (role, teamId) => {
  const [s] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`, role],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, s.id])
  const { accessToken } = await db.transaction((tx) => tokenService.startSession(tx, s.id, new Date()))
  return { id: s.id, token: accessToken }
}
const staff = async (role, teamId) => (await staffUser(role, teamId)).token
const caregiver = async (patientId) => {
  const [u] = await q(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, 'active') RETURNING id",
    [`h_${randomUUID()}`],
  )
  await q(
    "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, 'Mẹ', 'guardian', 'full', 'active')",
    [u.id, patientId],
  )
  return (await db.transaction((tx) => tokenService.startPatientSession(tx, u.id, new Date()))).accessToken
}
const consent = async (patientId) => {
  const [g] = await q(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Đồng Ý', 'x', $1, 'active') RETURNING id",
    [`h_${randomUUID()}`],
  )
  await q(
    `INSERT INTO consents (patient_id, kind, granted, notice_version, by_user_id, by_basis, channel, at)
     VALUES ($1, 'aiReading', true, 'TB-2026.1', $2, 'guardian', 'app', now())`,
    [patientId, g.id],
  )
}
const insertDocument = async (patientId, { scanStatus = 'clean', ai = 'none' } = {}) => {
  const id = randomUUID()
  await q(
    "INSERT INTO medical_documents (id, patient_id, kind, mime, size, object_key, uploaded_by, uploader_id, idempotency_key, scan_status, ai) VALUES ($1, $2, 'xetNghiem', 'image/png', 16, $3, 'staff', $4, $4, $5, $6)",
    [id, patientId, `documents/${patientId}/${id}`, randomUUID(), scanStatus, ai],
  )
  return id
}
/** A stored read as the M3.7 consumer leaves it: one flagged value, one plain. */
const insertRead = async (documentId) => {
  await q(
    `INSERT INTO document_extractions (document_id, identity, sheet_date, quality, adapter_version)
     VALUES ($1, $2, '2026-12-01', 'blurry', 'fake/1.0.0')`,
    [documentId, JSON.stringify({ name: 'NGUYỄN VĂN MẪU', dob: null, birthYear: null, code: null, sourceText: null })],
  )
  await q(
    `INSERT INTO extracted_values (document_id, key, value, unit, source_text, confidence, ref, flag, page, flags) VALUES
       ($1, 'alt', 40, 'U/L', 'ALT 40 U/L', 0.79, '(0 - 40)', null, 0, '{lowConfidence}'),
       ($1, 'bilirubin', 85.2, 'µmol/L', 'Bilirubin 85.2 µmol/L H', 0.97, null, 'high', 1, '{scoreInput}')`,
    [documentId],
  )
}
const requestedEvents = (id) =>
  q("SELECT envelope FROM outbox WHERE type = 'lab.extractRequested.v1' AND envelope->>'aggregateId' = $1", [id])
const aiOf = async (id) => (await q('SELECT ai FROM medical_documents WHERE id = $1', [id]))[0].ai
/** `n` accepted requests of `staffId` already in its key store window, spread over the last 50 minutes. */
const seedWindow = async (staffId, n) => {
  const now = Date.now()
  for (let i = 0; i < n; i++)
    await store.addTime(`labs:ai-extract:${staffId}`, now - 50 * 60_000 + i * 1000, now - HOUR, HOUR)
}
/** Audit rows as accepted requests leave them, `minutesAgo` old. */
const seedAudit = (actorKind, actorId, n, minutesAgo) =>
  q(
    `INSERT INTO audit_events (at, actor_kind, actor_id, category, action, outcome)
     SELECT now() - make_interval(mins => $4::int), $1, $2, 'document', 'document.extractRequest', 'ok' FROM generate_series(1, $3::int)`,
    [actorKind, actorId, n, minutesAgo],
  )

beforeAll(async () => {
  await new Promise((resolve) => extractor.listen(0, '127.0.0.1', resolve))
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB } = require('../../dist/platform/db.js')
  const { KEY_STORE } = require('../../dist/platform/key-store.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  ;({ takeExtractSlot } = require('../../dist/modules/labs/extract-limit.js'))
  // AI reading off: AI_EXTRACTOR_URL unset.
  delete process.env.AI_EXTRACTOR_URL
  offApp = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await offApp.listen(0, '127.0.0.1')
  offUrl = await offApp.getUrl()
  process.env.AI_EXTRACTOR_URL = `http://127.0.0.1:${extractor.address().port}`
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  store = app.get(KEY_STORE)
  tokenService = app.get(TokenService)
  ;[{ id: teamA }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm M3.8') RETURNING id")
  patientA = await insertPatient(teamA)
  await consent(patientA)
})

afterAll(async () => {
  delete process.env.AI_EXTRACTOR_URL
  await app?.close()
  await offApp?.close()
  extractor.closeAllConnections()
  extractor.close()
})

describe('gate chain in order (FR-407, exit criterion b)', () => {
  test('AI off → 503 SERVICE_UNAVAILABLE even without a token, and before scope', async () => {
    const id = await insertDocument(patientA)
    for (const token of [undefined, await caregiver(patientA)]) {
      const res = await extract(token, id, offUrl)
      assert.equal(res.status, 503)
      assert.equal(codeOf(res), 'SERVICE_UNAVAILABLE')
      assert.equal(res.body.message, 'Dịch vụ đọc tài liệu tạm ngừng')
    }
    assert.equal(await aiOf(id), 'none')
  })

  test('AI on, no token → 401 AUTH_REQUIRED', async () => {
    const res = await extract(undefined, await insertDocument(patientA))
    assert.equal(res.status, 401)
    assert.equal(codeOf(res), 'AUTH_REQUIRED')
  })

  test('out of scope → 403 SCOPE_DENIED: caregiver, nurse of another team, missing document', async () => {
    const id = await insertDocument(patientA)
    const [{ id: teamB }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm khác') RETURNING id")
    for (const [token, docId] of [
      [await caregiver(patientA), id],
      [await staff('nurse', teamB), id],
      [await staff('nurse', teamA), randomUUID()],
    ]) {
      const res = await extract(token, docId)
      assert.equal(res.status, 403)
      assert.equal(codeOf(res), 'SCOPE_DENIED')
    }
    assert.equal(await aiOf(id), 'none')
  })

  test('no aiReading consent → 403 CONSENT_REQUIRED, before the scan check, audited', async () => {
    const patient = await insertPatient(teamA)
    const id = await insertDocument(patient, { scanStatus: 'pending' })
    const res = await extract(await staff('doctor', teamA), id)
    assert.equal(res.status, 403)
    assert.equal(codeOf(res), 'CONSENT_REQUIRED')
    const [row] = await q(
      "SELECT outcome FROM audit_events WHERE action = 'document.extractRequest' AND target_id = $1",
      [id],
    )
    assert.equal(row.outcome, 'denied')
    assert.deepEqual(await requestedEvents(id), [])
  })

  test('aiReading withdrawn → 403 CONSENT_REQUIRED (FR-1604)', async () => {
    const patient = await insertPatient(teamA)
    await consent(patient)
    await q("UPDATE consents SET withdrawn_at = now() WHERE patient_id = $1 AND kind = 'aiReading'", [patient])
    const id = await insertDocument(patient, { ai: 'failed' })
    const res = await extract(await staff('doctor', teamA), id)
    assert.equal(res.status, 403)
    assert.equal(codeOf(res), 'CONSENT_REQUIRED')
    assert.equal(await aiOf(id), 'failed')
    assert.deepEqual(await requestedEvents(id), [])
  })

  test('not clean → 409 DOCUMENT_NOT_CLEAN', async () => {
    for (const scanStatus of ['pending', 'infected', 'failed']) {
      const res = await extract(await staff('nurse', teamA), await insertDocument(patientA, { scanStatus }))
      assert.equal(res.status, 409)
      assert.equal(codeOf(res), 'DOCUMENT_NOT_CLEAN')
    }
  })

  for (const ai of ['reading', 'extracted', 'approved'])
    test(`ai ${ai} → 409 INVALID_TRANSITION, no event`, async () => {
      const id = await insertDocument(patientA, { ai })
      const res = await extract(await staff('nurse', teamA), id)
      assert.equal(res.status, 409)
      assert.equal(codeOf(res), 'INVALID_TRANSITION')
      assert.equal(await aiOf(id), ai)
      assert.deepEqual(await requestedEvents(id), [])
    })

  for (const [role, ai] of [
    ['nurse', 'none'],
    ['doctor', 'failed'],
    ['head', 'rejected'],
  ])
    test(`${role}: ai ${ai} → 202 reading, lab.extractRequested.v1 in the outbox, audit ok`, async () => {
      const id = await insertDocument(patientA, { ai })
      const user = await staffUser(role, role === 'head' ? undefined : teamA)
      const res = await extract(user.token, id)
      assert.equal(res.status, 202, JSON.stringify(res.body))
      const doc = medicalDocumentSchema.parse(res.body)
      assert.equal(doc.ai, 'reading')
      assert.equal(doc.version, 2)
      const [{ at }] = await q('SELECT ai_started_at AS at FROM medical_documents WHERE id = $1', [id])
      assert.ok(at && Math.abs(Date.now() - at.getTime()) < 60_000, 'the reading start is recorded (AF-07)')
      const events = await requestedEvents(id)
      assert.equal(events.length, 1)
      const { envelope } = events[0]
      assert.deepEqual(envelope.payload, { documentId: id })
      assert.deepEqual(envelope.actor, { kind: 'staff', id: user.id })
      assert.equal(envelope.patientId, patientA)
      assert.equal(envelope.aggregateVersion, 2)
      const audits = await q(
        "SELECT actor_kind, actor_id, outcome, reason FROM audit_events WHERE action = 'document.extractRequest' AND target_id = $1",
        [id],
      )
      assert.deepEqual(audits, [{ actor_kind: 'staff', actor_id: user.id, outcome: 'ok', reason: `from ${ai}` }])
    })
})

describe('rate limit (FR-407, D14)', () => {
  test('window: the 30th request passes, the 31st in 60 minutes → 429 RATE_LIMITED + retryAfter', async () => {
    const user = await staffUser('nurse', teamA)
    await seedWindow(user.id, LIMIT - 1)
    const ok = await extract(user.token, await insertDocument(patientA))
    assert.equal(ok.status, 202, JSON.stringify(ok.body))
    const id = await insertDocument(patientA)
    const res = await extract(user.token, id)
    assert.equal(res.status, 429)
    assert.equal(codeOf(res), 'RATE_LIMITED')
    // Oldest seeded request is 50 minutes old: free again in about 10 minutes.
    assert.ok(res.body.retryAfter > 590 && res.body.retryAfter <= 600, String(res.body.retryAfter))
    assert.equal(await aiOf(id), 'none')
    assert.deepEqual(await requestedEvents(id), [])
    // A refused request takes no slot; another user has their own window.
    assert.equal((await store.timesSince(`labs:ai-extract:${user.id}`, Date.now() - HOUR)).length, LIMIT)
    assert.equal((await extract(await staff('nurse', teamA), id)).status, 202)
  })

  test('refused requests (409) do not use the quota', async () => {
    const user = await staffUser('nurse', teamA)
    await seedWindow(user.id, LIMIT - 1)
    const res = await extract(user.token, await insertDocument(patientA, { scanStatus: 'pending' }))
    assert.equal(res.status, 409)
    assert.equal((await extract(user.token, await insertDocument(patientA))).status, 202)
  })

  test('Valkey down → PostgreSQL counts the audit rows; system jobs and old rows do not count', async () => {
    const { createKeyStore } = require('../../dist/platform/key-store.js')
    const dead = createKeyStore({ KEY_STORE_BACKEND: 'valkey', REDIS_URL: 'redis://127.0.0.1:1' })
    try {
      const staffId = randomUUID()
      await seedAudit('system', null, 40, 5)
      await seedAudit('staff', staffId, 10, 70)
      await seedAudit('staff', staffId, LIMIT - 1, 30)
      const open = await takeExtractSlot(dead, db, staffId, Date.now(), LIMIT)
      assert.equal(open.ok, true)
      await seedAudit('staff', staffId, 1, 20)
      const shut = await takeExtractSlot(dead, db, staffId, Date.now(), LIMIT)
      assert.equal(shut.ok, false)
      // Oldest counted row is 30 minutes old.
      assert.ok(Math.abs(shut.retryAfterMs - HOUR / 2) < 5000, String(shut.retryAfterMs))
    } finally {
      await dead.close()
    }
  })
})

describe('extraction read (FR-402, FR-405; staff document:approve only — FR-404, HZ-06)', () => {
  const ROLES = {
    nurse: () => staff('nurse', teamA),
    doctor: () => staff('doctor', teamA),
    head: () => staff('head'),
  }
  for (const [role, tokenFor] of Object.entries(ROLES))
    test(`${role}: values with flags, identity, sheetDate, quality, adapterVersion`, async () => {
      const id = await insertDocument(patientA, { ai: 'extracted' })
      await insertRead(id)
      const res = await extraction(await tokenFor(), id)
      assert.equal(res.status, 200, JSON.stringify(res.body))
      const read = documentExtractionSchema.parse(res.body)
      assert.equal(read.ai, 'extracted')
      assert.deepEqual(
        read.values.map(({ key, flags, decision, unit }) => ({ key, flags, decision, unit })),
        [
          { key: 'alt', flags: ['lowConfidence'], decision: 'pending', unit: 'U/L' },
          { key: 'bilirubin', flags: ['scoreInput'], decision: 'pending', unit: 'µmol/L' },
        ],
      )
      assert.equal(read.identity.name, 'NGUYỄN VĂN MẪU')
      assert.equal(read.sheetDate, '2026-12-01')
      assert.equal(read.quality, 'blurry')
      assert.equal(read.adapterVersion, 'fake/1.0.0')
    })

  test('caregiver (full link) and another team → 403 SCOPE_DENIED', async () => {
    const id = await insertDocument(patientA, { ai: 'extracted' })
    await insertRead(id)
    const [{ id: teamB }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm khác') RETURNING id")
    for (const token of [await caregiver(patientA), await staff('doctor', teamB)]) {
      const res = await extraction(token, id)
      assert.equal(res.status, 403)
      assert.equal(codeOf(res), 'SCOPE_DENIED')
    }
  })

  test('no current read (none, or a stale read during a re-read) → its ai state, no values', async () => {
    const none = await insertDocument(patientA)
    const rereading = await insertDocument(patientA, { ai: 'reading' })
    await insertRead(rereading)
    const token = await staff('nurse', teamA)
    for (const [id, ai] of [
      [none, 'none'],
      [rereading, 'reading'],
    ]) {
      const read = documentExtractionSchema.parse((await extraction(token, id)).body)
      assert.equal(read.ai, ai)
      assert.deepEqual(read.values, [])
      assert.equal(read.identity, null)
      assert.equal(read.sheetDate, null)
    }
  })
})
