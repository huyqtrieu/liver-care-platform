// M3.3b: three-step upload (FR-1101, FR-1102, NFR-032, HZ-61) over HTTP on the compose MinIO, per-run private bucket.
// Roles per SRS 6.7 `document:upload`; cross-patient, magic bytes (D9), replay, missing object. Synthetic data only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, afterEach, beforeAll, describe, inject, test, vi } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { CreateBucketCommand, DeleteBucketCommand, DeleteObjectsCommand, ListObjectsV2Command, S3Client } =
  require('@aws-sdk/client-s3')
const { NestFactory } = require('@nestjs/core')
const { MAX_UPLOAD_BYTES, errorEnvelopeSchema, medicalDocumentSchema, uploadUrlResponseSchema } =
  require('@liver-care/contracts')

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52])
const PDF = new TextEncoder().encode('%PDF-1.7\n%synthetic\n')
const bucket = `liver-care-it-${randomBytes(4).toString('hex')}`

let app
let url
let db
let storage
let audit
let admin
let tokenService
let teamA
let patientA
let patientB

const q = async (text, params) => (await db.$client.query(text, params)).rows
const post = async (path, token, body, headers = {}) => {
  const res = await fetch(`${url}/v1${path}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : undefined }
}
const codeOf = (res) => errorEnvelopeSchema.parse(res.body).code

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
/** Caregiver with one `active` link; no consent rows at all, so no `aiReading`. */
const caregiver = async (patientId, level = 'full') => {
  const [u] = await q(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, 'active') RETURNING id",
    [`h_${randomUUID()}`],
  )
  await q(
    "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, 'Mẹ', 'guardian', $3, 'active')",
    [u.id, patientId, level],
  )
  return (await db.transaction((tx) => tokenService.startPatientSession(tx, u.id, new Date()))).accessToken
}
const tokenFor = (role) =>
  role === 'caregiver' ? caregiver(patientA) : staff(role, ['nurse', 'doctor'].includes(role) ? teamA : undefined)

const askUrl = (token, over = {}) =>
  post('/documents/upload-url', token, {
    patientId: patientA,
    kind: 'xetNghiem',
    mime: 'image/png',
    size: 1000,
    ...over,
  })
/** Browser-style multipart POST: policy fields first, file last. */
const postFile = async ({ uploadUrl, fields }, bytes) => {
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) form.append(k, v)
  form.append('file', new Blob([bytes]))
  const res = await fetch(uploadUrl, { method: 'POST', body: form })
  await res.arrayBuffer()
  return res.status
}
const complete = (token, documentId, key = randomUUID(), body = {}) =>
  post(`/documents/${documentId}/complete`, token, body, key ? { 'idempotency-key': key } : {})
const rowsOf = (id) => q('SELECT scan_status, ai, patient_id FROM medical_documents WHERE id = $1', [id])
const eventsOf = (id) =>
  q("SELECT envelope FROM outbox WHERE type = 'document.uploaded.v1' AND envelope->'payload'->>'documentId' = $1", [id])

const storedKey = async (id) => (await q('SELECT object_key FROM medical_documents WHERE id = $1', [id]))[0].object_key
/** Every object kept for one document, whatever row points to it. */
const copiesOf = async (id) => {
  const { Contents = [] } = await admin.send(
    new ListObjectsV2Command({ Bucket: bucket, Prefix: `documents/${patientA}/${id}/` }),
  )
  return Contents.map(({ Key }) => Key)
}
const bytesOf = async (key) => new Uint8Array(Buffer.concat(await (await storage.stream(key)).toArray()))

/** upload-url → POST to storage → URL response, with the file in the bucket. */
const uploaded = async (token, bytes = PNG, over = {}) => {
  const res = await askUrl(token, over)
  assert.equal(res.status, 201, JSON.stringify(res.body))
  assert.equal(await postFile(res.body, bytes), 204)
  return res.body
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  process.env.S3_BUCKET = bucket
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB } = require('../../dist/platform/db.js')
  const { AUDIT } = require('../../dist/platform/audit.js')
  const { STORAGE } = require('../../dist/platform/storage.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  storage = app.get(STORAGE)
  audit = app.get(AUDIT)
  tokenService = app.get(TokenService)
  admin = new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: 'us-east-1',
    credentials: { accessKeyId: 'liver-care-dev', secretAccessKey: 'liver-care-dev-secret' },
    forcePathStyle: true,
  })
  await admin.send(new CreateBucketCommand({ Bucket: bucket }))
  ;[{ id: teamA }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm M3.3b') RETURNING id")
  const [{ id: teamB }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm M3.3b khác') RETURNING id")
  patientA = await insertPatient(teamA)
  patientB = await insertPatient(teamB)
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

describe('roles (SRS 6.7 document:upload)', () => {
  for (const role of ['caregiver', 'nurse', 'doctor', 'head'])
    test(`${role}: upload-url → POST → complete creates a pending document and document.uploaded.v1`, async () => {
      const token = await tokenFor(role)
      const res = await askUrl(token)
      assert.equal(res.status, 201, JSON.stringify(res.body))
      const up = uploadUrlResponseSchema.parse(res.body)
      // Server-made key bound to patient + document; policy pins type, size range and 60 s (SRS 6.8).
      assert.equal(up.fields.key, `uploads/${patientA}/${up.documentId}`)
      assert.equal(up.fields['Content-Type'], 'image/png')
      const policy = JSON.parse(Buffer.from(up.fields.Policy, 'base64').toString('utf8'))
      assert.deepEqual(
        policy.conditions.find((c) => Array.isArray(c) && c[0] === 'content-length-range'),
        ['content-length-range', 1, MAX_UPLOAD_BYTES],
      )
      const ttl = (Date.parse(policy.expiration) - Date.now()) / 1000
      assert.ok(ttl > 55 && ttl <= 60, `expiration ${ttl}s`)
      // FR-1102: nothing in the DB before `complete`.
      assert.deepEqual(await rowsOf(up.documentId), [])

      assert.equal(await postFile(up, PNG), 204)
      const done = await complete(token, up.documentId)
      assert.equal(done.status, 201, JSON.stringify(done.body))
      const doc = medicalDocumentSchema.parse(done.body)
      assert.deepEqual(
        { patientId: doc.patientId, scanStatus: doc.scanStatus, ai: doc.ai, size: doc.size, version: doc.version },
        { patientId: patientA, scanStatus: 'pending', ai: 'none', size: PNG.length, version: 1 },
      )
      assert.equal(doc.uploadedBy, role === 'caregiver' ? 'caregiver' : 'staff')
      const [{ envelope }] = await eventsOf(doc.id)
      assert.deepEqual([envelope.aggregateId, envelope.patientId], [doc.id, patientA])
      const audit = await q(
        "SELECT category, outcome, patient_id FROM audit_events WHERE action = 'document.upload' AND target_id = $1",
        [doc.id],
      )
      assert.deepEqual(audit, [{ category: 'document', outcome: 'ok', patient_id: patientA }])
    })

  test('admin → 403 SCOPE_DENIED on both steps', async () => {
    const token = await staff('admin')
    const res = await askUrl(token)
    assert.equal(res.status, 403)
    assert.equal(codeOf(res), 'SCOPE_DENIED')
    assert.equal(codeOf(await complete(token, randomUUID())), 'SCOPE_DENIED')
  })
})

describe('scope (HZ-61)', () => {
  test('out of team, a view-only caregiver link and an unknown patient → 403 SCOPE_DENIED, no URL', async () => {
    for (const [token, patientId] of [
      [await staff('nurse', teamA), patientB],
      [await caregiver(patientA, 'view'), patientA],
      [await staff('head'), randomUUID()],
    ]) {
      const res = await askUrl(token, { patientId })
      assert.equal(res.status, 403)
      assert.equal(codeOf(res), 'SCOPE_DENIED')
    }
  })

  test("cross-patient: someone scoped only to patient B cannot complete patient A's upload", async () => {
    const up = await uploaded(await staff('nurse', teamA))
    const other = await caregiver(patientB)
    const res = await complete(other, up.documentId)
    assert.equal(res.status, 403)
    assert.equal(codeOf(res), 'SCOPE_DENIED')
    assert.deepEqual(await rowsOf(up.documentId), [])
  })

  test('complete takes no client key or patientId; the document stays bound to patient A', async () => {
    const token = await staff('nurse', teamA)
    const up = await uploaded(token)
    const decoy = await uploaded(await caregiver(patientB), PNG, { patientId: patientB })
    for (const body of [{ key: decoy.fields.key }, { patientId: patientB }])
      assert.equal(codeOf(await complete(token, up.documentId, randomUUID(), body)), 'VALIDATION_FAILED')
    const done = await complete(token, up.documentId)
    assert.equal(done.status, 201)
    assert.equal(done.body.patientId, patientA)
    assert.deepEqual(await rowsOf(up.documentId), [{ scan_status: 'pending', ai: 'none', patient_id: patientA }])
  })
})

describe('complete', () => {
  test('NFR-032: a replay with the same key returns the first result, one row and one event', async () => {
    const token = await staff('doctor', teamA)
    const up = await uploaded(token)
    const key = randomUUID()
    const first = await complete(token, up.documentId, key)
    const again = await complete(token, up.documentId, key)
    assert.equal(first.status, 201)
    assert.deepEqual(again, first)
    assert.equal((await rowsOf(up.documentId)).length, 1)
    assert.equal((await eventsOf(up.documentId)).length, 1)
  })

  test('missing or malformed Idempotency-Key → 400 VALIDATION_FAILED', async () => {
    const token = await staff('doctor', teamA)
    const up = await uploaded(token)
    for (const key of [null, 'not-a-uuid']) {
      const res = await complete(token, up.documentId, key)
      assert.equal(res.status, 400)
      assert.equal(codeOf(res), 'VALIDATION_FAILED')
    }
    assert.deepEqual(await rowsOf(up.documentId), [])
  })

  test('D9: bytes that do not match the declared MIME → 400, object deleted, no document', async () => {
    const token = await staff('nurse', teamA)
    const up = await uploaded(token, PDF)
    const res = await complete(token, up.documentId)
    assert.equal(res.status, 400)
    assert.equal(codeOf(res), 'VALIDATION_FAILED')
    assert.equal(await storage.head(up.fields.key), null)
    assert.deepEqual(await rowsOf(up.documentId), [])
    // The binding is gone too: the client starts over.
    assert.equal((await complete(token, up.documentId)).status, 404)
  })

  test('a PDF declared as PDF passes', async () => {
    const token = await staff('nurse', teamA)
    const up = await uploaded(token, PDF, { mime: 'application/pdf' })
    const res = await complete(token, up.documentId)
    assert.equal(res.status, 201, JSON.stringify(res.body))
    assert.equal(res.body.mime, 'application/pdf')
  })

  test('no object in storage → 400; unknown documentId → 404', async () => {
    const token = await staff('nurse', teamA)
    const res = await askUrl(token)
    const missing = await complete(token, res.body.documentId)
    assert.equal(missing.status, 400)
    assert.equal(codeOf(missing), 'VALIDATION_FAILED')
    const unknown = await complete(token, randomUUID())
    assert.equal(unknown.status, 404)
    assert.equal(codeOf(unknown), 'NOT_FOUND')
  })

  test('storage refuses a file over 20 MB (policy), so complete finds nothing', async () => {
    const token = await staff('nurse', teamA)
    const res = await askUrl(token)
    const big = new Uint8Array(MAX_UPLOAD_BYTES + 1)
    big.set(PNG)
    assert.equal(await postFile(res.body, big), 400)
    assert.equal((await complete(token, res.body.documentId)).status, 400)
  })
})

describe('stored file is out of reach of the upload form (AF-03, HZ-61)', () => {
  afterEach(() => vi.restoreAllMocks())

  test('posting the form again after complete does not change the stored bytes', async () => {
    const token = await staff('nurse', teamA)
    const up = await uploaded(token)
    assert.equal((await complete(token, up.documentId)).status, 201)
    assert.equal(await postFile(up, PDF), 204)
    const key = await storedKey(up.documentId)
    assert.deepEqual(await bytesOf(key), PNG)
    assert.equal((await storage.head(key)).contentType, 'image/png')
    // A replay answers from the row and never picks the new file up.
    assert.equal((await complete(token, up.documentId)).status, 201)
    assert.equal(await storedKey(up.documentId), key)
    assert.deepEqual(await copiesOf(up.documentId), [key])
  })

  test('two parallel completes: one document, one event, one object, and the row points to it', async () => {
    const token = await staff('nurse', teamA)
    const up = await uploaded(token)
    // Both requests reach the magic-byte check before either inserts, so the insert conflict always happens.
    const readHead = storage.readHead
    let arrived = 0
    let open
    const both = new Promise((resolve) => {
      open = resolve
    })
    vi.spyOn(storage, 'readHead').mockImplementation(async (...args) => {
      if (++arrived === 2) open()
      await both
      return readHead(...args)
    })
    const [a, b] = await Promise.all([complete(token, up.documentId), complete(token, up.documentId)])
    assert.deepEqual([a.status, b.status], [201, 201])
    assert.deepEqual(a.body, b.body)
    assert.equal((await eventsOf(up.documentId)).length, 1)
    assert.deepEqual(await copiesOf(up.documentId), [await storedKey(up.documentId)])
    assert.equal(await storage.head(up.fields.key), null)
  })

  test('a complete that finds the upload already moved by a parallel one answers with its document', async () => {
    const token = await staff('nurse', teamA)
    const up = await uploaded(token)
    const copy = storage.copy
    let first
    vi.spyOn(storage, 'copy').mockImplementationOnce(async (...args) => {
      first = await complete(token, up.documentId)
      return copy(...args)
    })
    const late = await complete(token, up.documentId)
    assert.equal(first.status, 201)
    assert.deepEqual(late, first)
    assert.deepEqual(await copiesOf(up.documentId), [await storedKey(up.documentId)])
  })

  test('wrong type leaves neither the upload nor a copy', async () => {
    const token = await staff('nurse', teamA)
    const up = await uploaded(token, PDF)
    assert.equal((await complete(token, up.documentId)).status, 400)
    assert.equal(await storage.head(up.fields.key), null)
    assert.deepEqual(await copiesOf(up.documentId), [])
  })

  test('a rolled-back complete leaves no copy and can be retried', async () => {
    const token = await staff('nurse', teamA)
    const up = await uploaded(token)
    vi.spyOn(audit, 'record').mockRejectedValueOnce(new Error('synthetic'))
    assert.equal((await complete(token, up.documentId)).status, 500)
    assert.deepEqual(await rowsOf(up.documentId), [])
    assert.deepEqual(await copiesOf(up.documentId), [])
    assert.equal((await complete(token, up.documentId)).status, 201)
    assert.deepEqual(await copiesOf(up.documentId), [await storedKey(up.documentId)])
  })

  test('a commit whose answer is lost keeps the object the row points to', async () => {
    const token = await staff('nurse', teamA)
    const up = await uploaded(token)
    const transaction = db.transaction.bind(db)
    vi.spyOn(db, 'transaction').mockImplementationOnce(async (run) => {
      await transaction(run)
      throw new Error('synthetic')
    })
    assert.equal((await complete(token, up.documentId)).status, 500)
    assert.deepEqual(await copiesOf(up.documentId), [await storedKey(up.documentId)])
    assert.equal((await complete(token, up.documentId)).status, 201)
  })
})
