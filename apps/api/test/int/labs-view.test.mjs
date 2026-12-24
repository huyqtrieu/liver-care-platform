// M3.4: document view URL and per-patient list (FR-1104, FR-401, HZ-61) over HTTP on the compose MinIO, per-run
// private bucket. Roles per SRS 6.7 `record:read` (view-level caregiver links included); cross-patient; not clean → 409.
// Documents are inserted straight into the test DB with the scan status under test. Synthetic data only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, describe, inject, test } from 'vitest'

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
const { documentListSchema, documentViewSchema, errorEnvelopeSchema } = require('@liver-care/contracts')

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52])
const bucket = `liver-care-it-${randomBytes(4).toString('hex')}`

let app
let url
let db
let admin
let tokenService
let teamA
let patientA
let patientB

const q = async (text, params) => (await db.$client.query(text, params)).rows
const get = async (path, token) => {
  const res = await fetch(`${url}/v1${path}`, { headers: { authorization: `Bearer ${token}` } })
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
const ROLES = {
  'caregiver (full)': () => caregiver(patientA, 'full'),
  'caregiver (view)': () => caregiver(patientA, 'view'),
  nurse: () => staff('nurse', teamA),
  doctor: () => staff('doctor', teamA),
  head: () => staff('head'),
}

/** A document row with its object in the bucket; `scanStatus` set directly, as the scan job would. */
const insertDocument = async (patientId, scanStatus = 'clean') => {
  const id = randomUUID()
  const key = `documents/${patientId}/${id}`
  await admin.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: PNG, ContentType: 'image/png' }))
  await q(
    "INSERT INTO medical_documents (id, patient_id, kind, mime, size, object_key, uploaded_by, uploader_id, idempotency_key, scan_status) VALUES ($1, $2, 'xetNghiem', 'image/png', $3, $4, 'staff', $5, $5, $6)",
    [id, patientId, PNG.length, key, randomUUID(), scanStatus],
  )
  return id
}
const viewUrl = (token, id) => get(`/documents/${id}/view-url`, token)
const auditOf = (id) =>
  q("SELECT category, outcome, patient_id FROM audit_events WHERE action = 'document.view' AND target_id = $1", [id])

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  process.env.S3_BUCKET = bucket
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB } = require('../../dist/platform/db.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  tokenService = app.get(TokenService)
  admin = new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: 'us-east-1',
    credentials: { accessKeyId: 'liver-care-dev', secretAccessKey: 'liver-care-dev-secret' },
    forcePathStyle: true,
  })
  await admin.send(new CreateBucketCommand({ Bucket: bucket }))
  ;[{ id: teamA }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm M3.4') RETURNING id")
  const [{ id: teamB }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm M3.4 khác') RETURNING id")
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

describe('view URL (FR-1104, SRS 6.7 record:read)', () => {
  for (const [role, tokenFor] of Object.entries(ROLES))
    test(`${role}: clean document → 60 s presigned GET on the public endpoint, audit view`, async () => {
      const id = await insertDocument(patientA)
      const res = await viewUrl(await tokenFor(), id)
      assert.equal(res.status, 200, JSON.stringify(res.body))
      const view = documentViewSchema.parse(res.body)
      const u = new URL(view.url)
      assert.equal(u.origin, new URL(process.env.S3_PUBLIC_ENDPOINT).origin)
      assert.equal(u.pathname, `/${bucket}/documents/${patientA}/${id}`)
      assert.equal(u.searchParams.get('X-Amz-Expires'), '60')
      const ttl = (Date.parse(view.expiresAt) - Date.now()) / 1000
      assert.ok(ttl > 55 && ttl <= 60, `expiresAt ${ttl}s`)
      // The signature is for the public host; the bytes come back unchanged.
      const file = await fetch(view.url)
      assert.equal(file.status, 200)
      assert.deepEqual(new Uint8Array(await file.arrayBuffer()), PNG)
      assert.deepEqual(await auditOf(id), [{ category: 'view', outcome: 'ok', patient_id: patientA }])
    })

  test('admin → 403 SCOPE_DENIED, no URL', async () => {
    const id = await insertDocument(patientA)
    const res = await viewUrl(await staff('admin'), id)
    assert.equal(res.status, 403)
    assert.equal(codeOf(res), 'SCOPE_DENIED')
  })

  for (const scanStatus of ['pending', 'infected', 'failed'])
    test(`scanStatus ${scanStatus} → 409 DOCUMENT_NOT_CLEAN, no audit view`, async () => {
      const id = await insertDocument(patientA, scanStatus)
      const res = await viewUrl(await staff('nurse', teamA), id)
      assert.equal(res.status, 409)
      assert.equal(codeOf(res), 'DOCUMENT_NOT_CLEAN')
      assert.deepEqual(await auditOf(id), [])
    })

  test("cross-patient and unknown id → 403 SCOPE_DENIED, denial audited without the other patient's id", async () => {
    const idA = await insertDocument(patientA)
    const notCleanA = await insertDocument(patientA, 'infected')
    for (const [token, id] of [
      [await staff('nurse', teamA), await insertDocument(patientB)],
      [await caregiver(patientB), idA],
      // Scope comes before scan status: an outsider never learns a document is not clean.
      [await caregiver(patientB), notCleanA],
      [await staff('head'), randomUUID()],
    ]) {
      const res = await viewUrl(token, id)
      assert.equal(res.status, 403)
      assert.equal(codeOf(res), 'SCOPE_DENIED')
    }
    assert.deepEqual(await auditOf(idA), [{ category: 'view', outcome: 'denied', patient_id: patientA }])
  })
})

describe('list (FR-401, FR-1104)', () => {
  let ids
  beforeAll(async () => {
    ids = []
    for (const s of ['clean', 'pending', 'infected']) ids.push(await insertDocument(patientA, s))
    await insertDocument(patientB)
  })

  for (const [role, tokenFor] of Object.entries(ROLES))
    test(`${role}: patient A's documents only, with scanStatus and ai, paginated`, async () => {
      const res = await get(`/patients/${patientA}/documents?pageSize=100`, await tokenFor())
      assert.equal(res.status, 200, JSON.stringify(res.body))
      const list = documentListSchema.parse(res.body)
      assert.ok(list.data.every((d) => d.patientId === patientA))
      for (const id of ids) assert.ok(list.data.some((d) => d.id === id))
      assert.equal(list.pagination.totalItems, list.data.length)
      assert.deepEqual(
        new Set(list.data.filter((d) => ids.includes(d.id)).map((d) => `${d.scanStatus}/${d.ai}`)),
        new Set(['clean/none', 'pending/none', 'infected/none']),
      )
      // Contract shape only: no object key or URL leaks into the list.
      assert.ok(list.data.every((d) => !('objectKey' in d) && !('url' in d)))
    })

  test('pagination: pageSize 1 walks pages', async () => {
    const token = await staff('doctor', teamA)
    const first = documentListSchema.parse((await get(`/patients/${patientA}/documents?pageSize=1`, token)).body)
    assert.equal(first.data.length, 1)
    assert.equal(first.pagination.totalPages, first.pagination.totalItems)
    const second = documentListSchema.parse(
      (await get(`/patients/${patientA}/documents?page=2&pageSize=1`, token)).body,
    )
    assert.notEqual(second.data[0].id, first.data[0].id)
  })

  test('admin, out of team, other caregiver, unknown patient → 403 SCOPE_DENIED', async () => {
    for (const [token, patientId] of [
      [await staff('admin'), patientA],
      [await staff('nurse', teamA), patientB],
      [await caregiver(patientB), patientA],
      [await staff('head'), randomUUID()],
    ]) {
      const res = await get(`/patients/${patientId}/documents`, token)
      assert.equal(res.status, 403)
      assert.equal(codeOf(res), 'SCOPE_DENIED')
    }
  })
})
