// M3.5b: virus scan consumer and rescan (FR-1103, SRS 4.1c, D8, D16, HZ-36, HZ-48…50, HZ-52, HZ-62) on the compose
// PostgreSQL + MinIO, per-run private bucket. Clean/EICAR run against the compose ClamAV when it is reachable (D10:
// real ClamAV is local only, CI skips them); failure paths and idempotency use a fake scanner or a closed port.
// Delivery = what the worker does: processorFor() with BullMQ's attempt counters. Synthetic data only.

import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { connect } from 'node:net'
import { afterAll, beforeAll, describe, inject, test } from 'vitest'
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
const { errorEnvelopeSchema, medicalDocumentSchema } = require('@liver-care/contracts')
const { documentUploadedEvent } = require('@liver-care/contracts/events')

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52])
// Standard EICAR test string (harmless), split so no scanner flags this file.
const EICAR = `X5O!P%@AP[4\\PZX54(P^)7CC)7}$${'EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'}`
const CLAMAV_PORT = Number(process.env.CLAMAV_PORT ?? 3310)
const clamdUp = await new Promise((resolve) => {
  const s = connect({ host: '127.0.0.1', port: CLAMAV_PORT })
  s.once('connect', () => {
    s.destroy()
    resolve(true)
  })
  s.once('error', () => resolve(false))
})
const bucket = `liver-care-it-${randomBytes(4).toString('hex')}`

let app
let url
let db
let audit
let storage
let admin
let tokenService
let parseEnv
let createClamd
let processorFor
let relayOnce
let publish
let scanDocument
let teamA
let teamB
let patientA

const q = async (text, params) => (await db.$client.query(text, params)).rows
const codeOf = (res) => errorEnvelopeSchema.parse(res.body).code
const post = async (path, token) => {
  const res = await fetch(`${url}/v1${path}`, { method: 'POST', headers: { authorization: `Bearer ${token}` } })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : undefined }
}
const insertPatient = async (team) =>
  (
    await q(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2024-01-01', 'nu', 'Teo đường mật', $2) RETURNING id",
      [`T-${randomUUID()}`, team],
    )
  )[0].id
const staff = async (role, teamId) => {
  const [s] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`, role],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, s.id])
  return (await db.transaction((tx) => tokenService.startSession(tx, s.id, new Date()))).accessToken
}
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

/** A completed upload: object in the bucket, row `pending`, and the `document.uploaded.v1` envelope `complete` writes. */
const uploaded = async (body = PNG, { patientId = patientA, scanStatus = 'pending' } = {}) => {
  const id = randomUUID()
  const key = `documents/${patientId}/${id}`
  await admin.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: 'image/png' }))
  await q(
    "INSERT INTO medical_documents (id, patient_id, kind, mime, size, object_key, uploaded_by, uploader_id, idempotency_key, scan_status) VALUES ($1, $2, 'xetNghiem', 'image/png', $3, $4, 'staff', $5, $5, $6)",
    [id, patientId, body.length, key, randomUUID(), scanStatus],
  )
  const event = {
    id: randomUUID(),
    type: 'document.uploaded.v1',
    version: 1,
    occurredAt: new Date().toISOString(),
    aggregateId: id,
    aggregateVersion: 1,
    patientId,
    actor: { kind: 'staff', id: randomUUID() },
    correlationId: randomUUID(),
    payload: { documentId: id },
  }
  return { id, key, event }
}
const fakeScanner = (result) => {
  const calls = { n: 0 }
  return {
    calls,
    scan: async (input) => {
      calls.n++
      input.destroy()
      if (result instanceof Error) throw result
      return result
    },
  }
}
const consumerWith = (scanner) => scanDocument({ audit, storage, scanner, scanRetries: 2 })
/** One delivery as BullMQ makes it: `attemptsMade` failed attempts so far, `attempts` from the consumer. */
const deliver = (consumer, event, attemptsMade = 0) =>
  processorFor(db, audit, consumer)({ data: event, attemptsMade, opts: { attempts: consumer.attempts } })
const docOf = async (id) => (await q('SELECT scan_status, ai, version FROM medical_documents WHERE id = $1', [id]))[0]
const scannedEvents = (id) =>
  q(
    "SELECT envelope FROM outbox WHERE type = 'document.scanned.v1' AND envelope->>'aggregateId' = $1 ORDER BY created_at",
    [id],
  )
const scanAudit = (id) =>
  q(
    "SELECT actor_kind, actor_name, outcome, reason FROM audit_events WHERE action = 'document.scan' AND target_id = $1",
    [id],
  )
const objectExists = async (key) => (await storage.head(key)) !== null

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  process.env.S3_BUCKET = bucket
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB } = require('../../dist/platform/db.js')
  const { AUDIT } = require('../../dist/platform/audit.js')
  const { STORAGE } = require('../../dist/platform/storage.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  ;({ parseEnv } = require('../../dist/platform/env.js'))
  ;({ createClamd } = require('../../dist/platform/clamd.js'))
  ;({ processorFor } = require('../../dist/platform/subscribe.js'))
  ;({ relayOnce } = require('../../dist/platform/relay.js'))
  ;({ publish } = require('../../dist/platform/outbox.js'))
  ;({ scanDocument } = require('../../dist/modules/labs/index.js'))
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  audit = app.get(AUDIT)
  storage = app.get(STORAGE)
  tokenService = app.get(TokenService)
  admin = new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: 'us-east-1',
    credentials: { accessKeyId: 'liver-care-dev', secretAccessKey: 'liver-care-dev-secret' },
    forcePathStyle: true,
  })
  await admin.send(new CreateBucketCommand({ Bucket: bucket }))
  ;[{ id: teamA }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm M3.5b') RETURNING id")
  ;[{ id: teamB }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm M3.5b khác') RETURNING id")
  patientA = await insertPatient(teamA)
})

afterAll(async () => {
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

describe('scan consumer (FR-1103)', () => {
  const realClamd = () => createClamd(parseEnv({ ...TEST_ENV, CLAMAV_HOST: '127.0.0.1', CLAMAV_PORT }))

  test.skipIf(!clamdUp)('real ClamAV: clean file → clean, document.scanned.v1, audit, object kept', async () => {
    const { id, key, event } = await uploaded()
    await deliver(consumerWith(realClamd()), event)
    assert.deepEqual(await docOf(id), { scan_status: 'clean', ai: 'none', version: 2 })
    const [scanned] = await scannedEvents(id)
    assert.deepEqual(scanned.envelope.payload, { documentId: id, scanStatus: 'clean' })
    assert.equal(scanned.envelope.aggregateVersion, 2)
    assert.equal(scanned.envelope.correlationId, event.correlationId)
    assert.deepEqual(await scanAudit(id), [
      { actor_kind: 'system', actor_name: 'labs.scanDocument', outcome: 'ok', reason: 'clean' },
    ])
    assert.ok(await objectExists(key))
  })

  test.skipIf(!clamdUp)('real ClamAV: EICAR → infected, object deleted, ai stays none (D16)', async () => {
    const { id, key, event } = await uploaded(Buffer.from(EICAR))
    await deliver(consumerWith(realClamd()), event)
    assert.deepEqual(await docOf(id), { scan_status: 'infected', ai: 'none', version: 2 })
    assert.equal((await scannedEvents(id))[0].envelope.payload.scanStatus, 'infected')
    const [row] = await scanAudit(id)
    assert.match(row.reason, /^infected: .*eicar/i)
    assert.equal(await objectExists(key), false)
  })

  test('clamd down (closed port): retries per D8 (2 retries → 3 attempts), then failed', async () => {
    const down = createClamd(parseEnv({ ...TEST_ENV, CLAMAV_HOST: '127.0.0.1', CLAMAV_PORT: 1 }))
    const consumer = consumerWith(down)
    assert.equal(consumer.attempts, 3)
    const { id, key, event } = await uploaded()
    for (const attemptsMade of [0, 1]) {
      await assert.rejects(deliver(consumer, event, attemptsMade), /clamd/)
      // Rolled back: still pending, nothing published, the event is not marked processed, so BullMQ may retry.
      assert.equal((await docOf(id)).scan_status, 'pending')
      assert.deepEqual(await scannedEvents(id), [])
      assert.deepEqual(await q('SELECT 1 FROM processed_events WHERE event_id = $1', [event.id]), [])
    }
    await deliver(consumer, event, 2)
    assert.deepEqual(await docOf(id), { scan_status: 'failed', ai: 'none', version: 2 })
    assert.equal((await scannedEvents(id))[0].envelope.payload.scanStatus, 'failed')
    assert.equal((await scanAudit(id))[0].reason, 'failed')
    assert.ok(await objectExists(key))
  })

  test('scan timeout (fake scanner) on the last attempt → failed', async () => {
    const { id, event } = await uploaded()
    await deliver(consumerWith(fakeScanner(new Error('clamd: no reply within 60000 ms'))), event, 2)
    assert.equal((await docOf(id)).scan_status, 'failed')
  })

  test('idempotent: re-delivery of the same event scans once and publishes once', async () => {
    const scanner = fakeScanner({ status: 'clean' })
    const consumer = consumerWith(scanner)
    const { id, event } = await uploaded()
    await deliver(consumer, event)
    await deliver(consumer, event)
    assert.equal(scanner.calls.n, 1)
    assert.equal((await scannedEvents(id)).length, 1)
    assert.equal((await docOf(id)).version, 2)
    // A different event for a document no longer pending (stale) is a no-op too.
    await deliver(consumer, { ...event, id: randomUUID() })
    assert.equal(scanner.calls.n, 1)
  })

  test('payload is schema-validated: a malformed event never reaches the scanner (HZ-50)', async () => {
    const scanner = fakeScanner({ status: 'clean' })
    const { event } = await uploaded()
    await assert.rejects(deliver(consumerWith(scanner), { ...event, payload: {} }), /schema/)
    assert.equal(scanner.calls.n, 0)
  })

  test('relay gives the scan job the consumer attempts (2 retries)', async () => {
    const consumer = consumerWith(fakeScanner({ status: 'clean' }))
    const { event } = await uploaded()
    // Earlier test files leave unpublished rows; more than one batch of them would hide this event.
    await relayOnce(db, () => [], 10_000)
    await publish(db, documentUploadedEvent, event)
    const calls = []
    const sink = { add: async (_name, data, opts) => calls.push({ id: data.id, attempts: opts.attempts }) }
    // The route the worker builds from the consumer (worker.ts).
    await relayOnce(db, (type) =>
      type === consumer.type ? [{ consumer: consumer.name, sink, attempts: consumer.attempts }] : [],
    )
    assert.deepEqual(
      calls.filter((c) => c.id === event.id),
      [{ id: event.id, attempts: 3 }],
    )
  })
})

describe('rescan (FR-1103, SRS 4.1c)', () => {
  test('failed → pending + new document.uploaded.v1, then the consumer scans it clean', async () => {
    const { id, key } = await uploaded(PNG, { scanStatus: 'failed' })
    const res = await post(`/documents/${id}/rescan`, await staff('nurse', teamA))
    assert.equal(res.status, 202, JSON.stringify(res.body))
    const doc = medicalDocumentSchema.parse(res.body)
    assert.equal(doc.scanStatus, 'pending')
    assert.equal(doc.version, 2)
    const [row] = await q(
      "SELECT envelope FROM outbox WHERE type = 'document.uploaded.v1' AND envelope->>'aggregateId' = $1",
      [id],
    )
    assert.equal(row.envelope.aggregateVersion, 2)
    assert.equal(row.envelope.actor.kind, 'staff')
    assert.deepEqual(
      await q("SELECT outcome FROM audit_events WHERE action = 'document.rescan' AND target_id = $1", [id]),
      [{ outcome: 'ok' }],
    )
    await deliver(consumerWith(fakeScanner({ status: 'clean' })), row.envelope)
    assert.deepEqual(await docOf(id), { scan_status: 'clean', ai: 'none', version: 3 })
    assert.ok(await objectExists(key))
  })

  for (const scanStatus of ['infected', 'pending', 'clean'])
    test(`${scanStatus} → 409 INVALID_TRANSITION, nothing published`, async () => {
      const { id } = await uploaded(PNG, { scanStatus })
      const res = await post(`/documents/${id}/rescan`, await staff('doctor', teamA))
      assert.equal(res.status, 409)
      assert.equal(codeOf(res), 'INVALID_TRANSITION')
      assert.equal((await docOf(id)).scan_status, scanStatus)
      assert.deepEqual(
        await q("SELECT 1 FROM outbox WHERE type = 'document.uploaded.v1' AND envelope->>'aggregateId' = $1", [id]),
        [],
      )
    })

  test('roles (document:approve, staff only) and scope', async () => {
    for (const [label, tokenFor, status] of [
      ['nurse in team', () => staff('nurse', teamA), 202],
      ['doctor in team', () => staff('doctor', teamA), 202],
      ['head', () => staff('head'), 202],
      ['nurse other team', () => staff('nurse', teamB), 403],
      ['caregiver (full link)', () => caregiver(patientA), 403],
      ['admin', () => staff('admin'), 403],
    ]) {
      const { id } = await uploaded(PNG, { scanStatus: 'failed' })
      const res = await post(`/documents/${id}/rescan`, await tokenFor())
      assert.equal(res.status, status, label)
      if (status === 403) {
        assert.equal(codeOf(res), 'SCOPE_DENIED', label)
        assert.equal((await docOf(id)).scan_status, 'failed', label)
      }
    }
    const unknown = await post(`/documents/${randomUUID()}/rescan`, await staff('head'))
    assert.equal(unknown.status, 403)
    assert.equal(codeOf(unknown), 'SCOPE_DENIED')
  })
})
