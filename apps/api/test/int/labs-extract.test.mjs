// M3.7: extraction job after a clean scan or a re-read request (FR-402, FR-403, FR-405, D6, D8, D27, HZ-06, HZ-18,
// HZ-51, HZ-62) on the compose PostgreSQL + MinIO, per-run private bucket. ai-extractor is a node:http fake (no OCR).
// Delivery = what the worker does: processorFor() with BullMQ's attempt counters. Synthetic data only.

import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { setTimeout as sleep } from 'node:timers/promises'
import { afterAll, beforeAll, beforeEach, describe, inject, test } from 'vitest'
import { TEST_ENV } from '../env.mjs'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const {
  CreateBucketCommand,
  DeleteBucketCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} = require('@aws-sdk/client-s3')
const { NestFactory } = require('@nestjs/core')
const { extractedValueSchema, readIdentitySchema } = require('@liver-care/contracts')

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52])
const TOKEN = 'test-ai-extractor-token-0123456789'
const bucket = `liver-care-it-${randomBytes(4).toString('hex')}`

// Synthetic read: `alt` sits on the 0.8 boundary (0.79 flagged, 0.8 not — a non-score key); bilirubin is a score
// input with high confidence; `inr` comes back with every optional field missing (must stay null).
const RESULT = {
  labs: [
    {
      key: 'alt',
      value: 40,
      text: null,
      unit: 'U/L',
      sourceText: 'ALT 40 U/L',
      confidence: 0.79,
      ref: '(0 - 40)',
      flag: null,
      page: 0,
    },
    { key: 'ast', value: 35, text: null, unit: 'U/L', sourceText: 'AST 35 U/L', confidence: 0.8, ref: null, page: 0 },
    {
      key: 'bilirubin',
      value: 85.2,
      text: null,
      unit: 'µmol/L',
      sourceText: 'Bilirubin 85.2 µmol/L H',
      confidence: 0.97,
      ref: '(3.4 - 20.5)',
      flag: 'high',
      page: 1,
    },
    { key: 'inr', value: 1.4, text: null, unit: null, sourceText: 'INR 1.4', confidence: 0.9 },
  ],
  findings: null,
  identity: { name: 'NGUYỄN VĂN MẪU', dob: '2020-01-15', birthYear: 2020, code: 'BN-000000', sourceText: 'Họ tên' },
  sheetDate: '2026-12-01',
  quality: 'blurry',
  adapterVersion: 'fake/1.0.0',
}

let app
let db
let audit
let storage
let admin
let parseEnv
let processorFor
let extractDocument
let applyAiReadingWithdrawal
let failStuckReads
let team
let fake
let fakeUrl
/** What the fake does with the next requests: reply (default RESULT), `delayMs`, `onRequest` hook. */
let behaviour
const requests = []

const q = async (text, params) => (await db.$client.query(text, params)).rows
const patient = async () =>
  (
    await q(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2020-01-15', 'nu', 'Teo đường mật', $2) RETURNING id",
      [`X7-${randomUUID()}`, team],
    )
  )[0].id
const consent = async (pid) => {
  const [g] = await q(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, 'active') RETURNING id",
    [`h_${randomUUID()}`],
  )
  await q(
    `INSERT INTO consents (patient_id, kind, granted, notice_version, by_user_id, by_basis, channel, at)
     VALUES ($1, 'aiReading', true, 'TB-2026.1', $2, 'guardian', 'app', now())`,
    [pid, g.id],
  )
}
const withdraw = (pid) =>
  q("UPDATE consents SET withdrawn_at = now() WHERE patient_id = $1 AND kind = 'aiReading'", [pid])

/** A clean document (object in the bucket) and an event of `type` about it. */
const document = async ({ consented = true, ai = 'none' } = {}) => {
  const patientId = await patient()
  if (consented) await consent(patientId)
  const id = randomUUID()
  const key = `documents/${patientId}/${id}`
  await admin.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: PNG, ContentType: 'image/png' }))
  await q(
    "INSERT INTO medical_documents (id, patient_id, kind, mime, size, object_key, uploaded_by, uploader_id, idempotency_key, scan_status, ai) VALUES ($1, $2, 'xetNghiem', 'image/png', $3, $4, 'staff', $5, $5, 'clean', $6)",
    [id, patientId, PNG.length, key, randomUUID(), ai],
  )
  return { id, patientId }
}
const eventOf = (type, { id, patientId }, payload = {}) => ({
  id: randomUUID(),
  type,
  version: 1,
  occurredAt: new Date().toISOString(),
  aggregateId: id,
  aggregateVersion: 2,
  patientId,
  actor: type === 'document.scanned.v1' ? { kind: 'system' } : { kind: 'staff', id: randomUUID() },
  correlationId: randomUUID(),
  payload: { documentId: id, ...payload },
})
const scanned = (doc, scanStatus = 'clean') => eventOf('document.scanned.v1', doc, { scanStatus })
const requested = (doc) => eventOf('lab.extractRequested.v1', doc)

const consumersWith = (env = {}) =>
  extractDocument({
    db,
    audit,
    storage,
    env: parseEnv({ ...TEST_ENV, AI_EXTRACTOR_URL: fakeUrl, AI_EXTRACTOR_TOKEN: TOKEN, ...env }),
  })
const consumerFor = (event, env) => consumersWith(env).find((c) => c.type === event.type)
const deliver = (event, { attemptsMade = 0, env } = {}) => {
  const consumer = consumerFor(event, env)
  return processorFor(db, audit, consumer)({ data: event, attemptsMade, opts: { attempts: consumer.attempts } })
}
const aiOf = async (id) => (await q('SELECT ai FROM medical_documents WHERE id = $1', [id]))[0].ai
const valuesOf = (id) =>
  q(
    'SELECT id, key, value, text, unit, source_text, confidence, ref, flag, page, flags, decision FROM extracted_values WHERE document_id = $1 ORDER BY key',
    [id],
  )
const extractedEvents = (id) =>
  q("SELECT envelope FROM outbox WHERE type = 'lab.extracted.v1' AND envelope->>'aggregateId' = $1", [id])
const extractAudit = (id) =>
  q(
    "SELECT actor_kind, actor_name, outcome, reason FROM audit_events WHERE action = 'document.extract' AND target_id = $1 ORDER BY at",
    [id],
  )
const labResultsOf = (patientId) => q('SELECT 1 FROM lab_results WHERE patient_id = $1', [patientId])

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  process.env.S3_BUCKET = bucket
  const { AppModule } = require('../../dist/app.module.js')
  const { DB } = require('../../dist/platform/db.js')
  const { AUDIT } = require('../../dist/platform/audit.js')
  const { STORAGE } = require('../../dist/platform/storage.js')
  ;({ parseEnv } = require('../../dist/platform/env.js'))
  ;({ processorFor } = require('../../dist/platform/subscribe.js'))
  ;({ extractDocument, applyAiReadingWithdrawal, failStuckReads } = require('../../dist/modules/labs/index.js'))
  app = await NestFactory.createApplicationContext(AppModule, { logger: false })
  db = app.get(DB)
  audit = app.get(AUDIT)
  storage = app.get(STORAGE)
  admin = new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: 'us-east-1',
    credentials: { accessKeyId: 'liver-care-dev', secretAccessKey: 'liver-care-dev-secret' },
    forcePathStyle: true,
  })
  await admin.send(new CreateBucketCommand({ Bucket: bucket }))
  ;[{ id: team }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm M3.7') RETURNING id")
  fake = createServer(async (req, res) => {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const url = new URL(req.url, 'http://fake')
    requests.push({
      path: url.pathname,
      kind: url.searchParams.get('kind'),
      auth: req.headers.authorization,
      type: req.headers['content-type'],
      body: Buffer.concat(chunks),
    })
    await behaviour.onRequest?.()
    if (behaviour.delayMs) await sleep(behaviour.delayMs)
    if (res.destroyed) return
    res.writeHead(behaviour.status ?? 200, { 'content-type': 'application/json' })
    res.end(JSON.stringify(behaviour.reply ?? RESULT))
  })
  await new Promise((resolve) => fake.listen(0, '127.0.0.1', resolve))
  fakeUrl = `http://127.0.0.1:${fake.address().port}`
})

beforeEach(() => {
  behaviour = {}
  requests.length = 0
})

afterAll(async () => {
  fake?.closeAllConnections()
  await new Promise((resolve) => (fake ? fake.close(resolve) : resolve()))
  await app?.close()
  if (!admin) return
  const { Contents = [] } = await admin.send(new ListObjectsV2Command({ Bucket: bucket }))
  if (Contents.length)
    await admin.send(
      new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: Contents.map(({ Key }) => ({ Key })) } }),
    )
  await admin.send(new DeleteBucketCommand({ Bucket: bucket }))
  admin.destroy()
})

describe('extraction job (FR-402, D27)', () => {
  test('AI off (AI_EXTRACTOR_URL unset) → no consumer at all', () => {
    assert.deepEqual(
      extractDocument({ db, audit, storage, env: parseEnv(TEST_ENV) }).map((c) => c.name),
      [],
    )
  })

  test('one handler for both events, attempts = retries + 1 (D8)', () => {
    const cs = consumersWith()
    assert.deepEqual(
      cs.map((c) => [c.type, c.attempts]),
      [
        ['document.scanned.v1', 3],
        ['lab.extractRequested.v1', 3],
      ],
    )
  })

  test('clean + aiReading → extracted with every field as returned, flags, lab.extracted.v1, nothing in lab_results', async () => {
    const doc = await document()
    const event = scanned(doc)
    await deliver(event)
    assert.equal(await aiOf(doc.id), 'extracted')
    assert.deepEqual(
      requests.map(({ path, kind, auth, type, body }) => ({ path, kind, auth, type, body })),
      [{ path: '/extract', kind: 'xetNghiem', auth: `Bearer ${TOKEN}`, type: 'image/png', body: PNG }],
    )
    const values = (await valuesOf(doc.id)).map((v) =>
      extractedValueSchema.parse({
        id: v.id,
        key: v.key,
        value: v.value,
        text: v.text,
        unit: v.unit,
        sourceText: v.source_text,
        confidence: v.confidence,
        ref: v.ref,
        flag: v.flag,
        page: v.page,
        flags: v.flags,
        decision: v.decision,
      }),
    )
    const byKey = Object.fromEntries(values.map(({ id, ...v }) => [v.key, v]))
    assert.deepEqual(byKey.alt, { ...RESULT.labs[0], flags: ['lowConfidence'], decision: 'pending' })
    assert.deepEqual(byKey.ast.flags, [])
    assert.deepEqual(byKey.bilirubin, { ...RESULT.labs[2], flags: ['scoreInput'], decision: 'pending' })
    // Missing optional fields stay null, never guessed.
    assert.deepEqual(byKey.inr, {
      ...RESULT.labs[3],
      ref: null,
      flag: null,
      page: null,
      flags: ['scoreInput'],
      decision: 'pending',
    })
    const [x] = await q(
      'SELECT findings, identity, sheet_date::text, quality, adapter_version FROM document_extractions WHERE document_id = $1',
      [doc.id],
    )
    assert.deepEqual(x, {
      findings: null,
      identity: readIdentitySchema.parse(RESULT.identity),
      sheet_date: '2026-12-01',
      quality: 'blurry',
      adapter_version: 'fake/1.0.0',
    })
    const [published] = await extractedEvents(doc.id)
    assert.deepEqual(published.envelope.payload, { documentId: doc.id })
    assert.equal(published.envelope.correlationId, event.correlationId)
    assert.deepEqual(await extractAudit(doc.id), [
      { actor_kind: 'system', actor_name: 'labs.extractDocument', outcome: 'ok', reason: 'reading' },
      { actor_kind: 'system', actor_name: 'labs.extractDocument', outcome: 'ok', reason: 'extracted: 4 values' },
    ])
    assert.deepEqual(await labResultsOf(doc.patientId), [])
  })

  test('D6 off (AI_FLAG_SCORE_INPUTS=false) → score inputs flagged only for low confidence', async () => {
    const doc = await document()
    await deliver(scanned(doc), { env: { AI_FLAG_SCORE_INPUTS: 'false' } })
    const flags = Object.fromEntries((await valuesOf(doc.id)).map((v) => [v.key, v.flags]))
    assert.deepEqual(flags, { alt: ['lowConfidence'], ast: [], bilirubin: [], inr: [] })
  })

  test('no aiReading consent → no job: ai stays none, ai-extractor never called', async () => {
    const doc = await document({ consented: false })
    await deliver(scanned(doc))
    assert.equal(await aiOf(doc.id), 'none')
    assert.equal(requests.length, 0)
    assert.deepEqual(await extractedEvents(doc.id), [])
    assert.deepEqual(
      (await extractAudit(doc.id)).map((a) => a.outcome),
      ['denied'],
    )
  })

  test('scan not clean → nothing', async () => {
    const doc = await document()
    await deliver(scanned(doc, 'failed'))
    assert.equal(await aiOf(doc.id), 'none')
    assert.equal(requests.length, 0)
  })

  test('consent withdrawn during the call → result discarded, ai back to none, audited (HZ-51)', async () => {
    const doc = await document()
    behaviour.onRequest = () => withdraw(doc.patientId)
    await deliver(scanned(doc))
    assert.equal(requests.length, 1)
    assert.equal(await aiOf(doc.id), 'none')
    assert.deepEqual(await valuesOf(doc.id), [])
    assert.deepEqual(await extractedEvents(doc.id), [])
    assert.deepEqual((await extractAudit(doc.id)).at(-1), {
      actor_kind: 'system',
      actor_name: 'labs.extractDocument',
      outcome: 'denied',
      reason: 'aiReading withdrawn: result discarded',
    })
  })

  test('queued job after withdrawal (ai reading from a request) → handler sets none and audits, no call (FR-1604)', async () => {
    const doc = await document({ ai: 'reading' })
    await withdraw(doc.patientId)
    await deliver(requested(doc))
    assert.equal(requests.length, 0)
    assert.equal(await aiOf(doc.id), 'none')
    assert.deepEqual((await extractAudit(doc.id)).at(-1), {
      actor_kind: 'system',
      actor_name: 'labs.extractDocument',
      outcome: 'denied',
      reason: 'no aiReading consent: no job',
    })
  })

  test('withdrawal committing after the in-transaction check waits for the save; the facade then discards (HZ-51)', async () => {
    const doc = await document()
    const blocker = await db.$client.connect()
    const withdrawer = await db.$client.connect()
    try {
      // Hold the save after its consent check: its outbox insert waits on this lock.
      await blocker.query('BEGIN')
      await blocker.query('LOCK TABLE outbox IN EXCLUSIVE MODE')
      const job = deliver(scanned(doc))
      const waiting = () =>
        q("SELECT 1 FROM pg_locks l JOIN pg_class c ON c.oid = l.relation WHERE c.relname = 'outbox' AND NOT l.granted")
      for (let i = 0; i < 100 && !(await waiting()).length; i++) await sleep(50)
      assert.equal((await waiting()).length, 1)
      let withdrawn = false
      const withdrawal = withdrawer
        .query("UPDATE consents SET withdrawn_at = now() WHERE patient_id = $1 AND kind = 'aiReading'", [doc.patientId])
        .then(() => {
          withdrawn = true
        })
      await sleep(300)
      assert.equal(withdrawn, false, 'the withdrawal must wait for the save (consent rows FOR SHARE)')
      await blocker.query('COMMIT')
      await job
      await withdrawal
      assert.equal(await aiOf(doc.id), 'extracted')
      await db.transaction((tx) => applyAiReadingWithdrawal(tx, audit, doc.patientId, new Date()))
      assert.equal(await aiOf(doc.id), 'none')
      assert.deepEqual(await valuesOf(doc.id), [])
    } finally {
      await blocker.query('ROLLBACK').catch(() => undefined)
      blocker.release()
      withdrawer.release()
    }
  })

  test('in-flight job whose document the facade moved to none → result dropped', async () => {
    const doc = await document()
    behaviour.onRequest = async () => {
      await withdraw(doc.patientId)
      await db.transaction((tx) => applyAiReadingWithdrawal(tx, audit, doc.patientId, new Date()))
    }
    await deliver(scanned(doc))
    assert.equal(requests.length, 1)
    assert.equal(await aiOf(doc.id), 'none')
    assert.deepEqual(await valuesOf(doc.id), [])
    assert.deepEqual(await extractedEvents(doc.id), [])
  })

  test('timeout → retried (reading kept, rolled back claim), last attempt → failed (D8)', async () => {
    const doc = await document()
    const event = scanned(doc)
    behaviour.delayMs = 1500
    const env = { AI_EXTRACT_TIMEOUT_MS: '1000' }
    for (const attemptsMade of [0, 1]) {
      await assert.rejects(deliver(event, { attemptsMade, env }))
      assert.equal(await aiOf(doc.id), 'reading')
      assert.deepEqual(await q('SELECT 1 FROM processed_events WHERE event_id = $1', [event.id]), [])
    }
    await deliver(event, { attemptsMade: 2, env })
    assert.equal(requests.length, 3)
    assert.equal(await aiOf(doc.id), 'failed')
    assert.deepEqual(await extractedEvents(doc.id), [])
    assert.equal((await extractAudit(doc.id)).at(-1).reason, 'failed')
  })

  test('ai-extractor error (503) or a body off the schema → failed on the last attempt', async () => {
    for (const b of [{ status: 503, reply: { code: 'SERVICE_UNAVAILABLE' } }, { reply: { labs: 'x' } }]) {
      const doc = await document()
      Object.assign(behaviour, b)
      await deliver(scanned(doc), { attemptsMade: 2 })
      assert.equal(await aiOf(doc.id), 'failed')
    }
  })

  for (const from of ['failed', 'rejected'])
    test(`lab.extractRequested.v1 from ${from} → reading → extracted (D27)`, async () => {
      const doc = await document({ ai: from })
      await deliver(requested(doc))
      assert.equal(await aiOf(doc.id), 'extracted')
      assert.equal((await valuesOf(doc.id)).length, 4)
      assert.equal((await extractedEvents(doc.id)).length, 1)
    })

  test('re-read replaces the previous result', async () => {
    const doc = await document()
    await deliver(scanned(doc))
    await q("UPDATE medical_documents SET ai = 'rejected' WHERE id = $1", [doc.id])
    behaviour.reply = { ...RESULT, labs: RESULT.labs.slice(0, 1) }
    await deliver(requested(doc))
    assert.deepEqual(
      (await valuesOf(doc.id)).map((v) => v.key),
      ['alt'],
    )
  })

  test('extracted (or reading by another job) is not re-read by a request', async () => {
    const doc = await document({ ai: 'extracted' })
    await deliver(requested(doc))
    assert.equal(requests.length, 0)
    assert.equal(await aiOf(doc.id), 'extracted')
  })

  test('idempotent: re-delivery calls ai-extractor once and publishes once', async () => {
    const doc = await document()
    const event = scanned(doc)
    await deliver(event)
    await deliver(event)
    assert.equal(requests.length, 1)
    assert.equal((await extractedEvents(doc.id)).length, 1)
    assert.equal((await valuesOf(doc.id)).length, 4)
  })

  test('payload is schema-validated: a malformed event never reaches ai-extractor (HZ-50)', async () => {
    const doc = await document()
    await assert.rejects(deliver({ ...scanned(doc), payload: {} }), /schema/)
    assert.equal(requests.length, 0)
    assert.equal(await aiOf(doc.id), 'none')
  })
})

describe('document stuck in reading (AF-07, HZ-62)', () => {
  const sweep = () => failStuckReads(db, audit, new Date())
  const startedAgo = (id, minutes) =>
    q("UPDATE medical_documents SET ai_started_at = now() - $2 * interval '1 minute' WHERE id = $1", [id, minutes])

  test('61 min → failed with one system audit entry, even with two workers at once; 59 min → untouched', async () => {
    const stuck = await document({ ai: 'reading' })
    const recent = await document({ ai: 'reading' })
    await startedAgo(stuck.id, 61)
    await startedAgo(recent.id, 59)
    await Promise.all([sweep(), sweep()])
    assert.equal(await aiOf(stuck.id), 'failed')
    assert.deepEqual(await extractAudit(stuck.id), [
      {
        actor_kind: 'system',
        actor_name: 'labs.failStuckReads',
        outcome: 'ok',
        reason: 'reading for over 1 h: failed',
      },
    ])
    assert.equal(await aiOf(recent.id), 'reading')
    assert.deepEqual(await extractAudit(recent.id), [])
  })

  test('the job records when reading starts; a retry does not restart the clock', async () => {
    const doc = await document()
    behaviour.status = 503
    await assert.rejects(deliver(scanned(doc)))
    const started = async () =>
      (await q('SELECT ai_started_at AS at FROM medical_documents WHERE id = $1', [doc.id]))[0].at
    const first = await started()
    assert.ok(Math.abs(Date.now() - first.getTime()) < 60_000)
    await assert.rejects(deliver(scanned(doc), { attemptsMade: 1 }))
    assert.deepEqual(await started(), first)
  })

  test('no start time (written by the previous release during a deploy) → judged by the upload time', async () => {
    const doc = await document({ ai: 'reading' })
    await sweep()
    assert.equal(await aiOf(doc.id), 'reading')
    await q("UPDATE medical_documents SET uploaded_at = now() - interval '61 minutes' WHERE id = $1", [doc.id])
    await sweep()
    assert.equal(await aiOf(doc.id), 'failed')
  })

  test('a result arriving after the sweep is dropped', async () => {
    const doc = await document()
    behaviour.onRequest = async () => {
      await startedAgo(doc.id, 61)
      await sweep()
    }
    await deliver(scanned(doc))
    assert.equal(requests.length, 1)
    assert.equal(await aiOf(doc.id), 'failed')
    assert.deepEqual(await valuesOf(doc.id), [])
    assert.deepEqual(await extractedEvents(doc.id), [])
  })

  test('a job that only runs after the sweep does not read again', async () => {
    const doc = await document({ ai: 'reading' })
    await q('UPDATE medical_documents SET version = 2 WHERE id = $1', [doc.id]) // the version its request event carries
    await startedAgo(doc.id, 61)
    await sweep()
    await deliver(requested(doc))
    assert.equal(requests.length, 0)
    assert.equal(await aiOf(doc.id), 'failed')
  })
})
