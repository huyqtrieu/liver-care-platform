// ADR-019: the upload rules run unchanged on stand-in storage and key store, so they depend on the ports only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, beforeEach, inject, test } from 'vitest'
import { memoryStorage } from '../memory-storage.mjs'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { createAudit } = require('../../dist/platform/audit.js')
const { createDb } = require('../../dist/platform/db.js')
const { createKeyStore } = require('../../dist/platform/key-store.js')
const { UploadsService } = require('../../dist/modules/labs/uploads.service.js')

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52])
const me = {
  id: randomUUID(),
  kind: 'staff',
  role: 'head',
  name: 'Trưởng khoa Tổng Hợp',
  status: 'active',
  teamIds: [],
  links: [],
  grants: [],
}

let db
let patientId
let storage
let uploads

/** upload-url, then the client's own POST to storage. */
const uploaded = async (bytes) => {
  const { documentId, fields } = await uploads.uploadUrl(me, new Date(), {
    patientId,
    kind: 'xetNghiem',
    mime: 'image/png',
  })
  if (bytes) storage.objects.set(fields.key, { bytes, contentType: fields['Content-Type'] })
  return documentId
}
const rowsOf = async (id) =>
  (await db.$client.query('SELECT object_key, size FROM medical_documents WHERE id = $1', [id])).rows

beforeAll(async () => {
  db = createDb(inject('databaseUrl'))
  const team = await db.$client.query("INSERT INTO care_teams (name) VALUES ('Nhóm kho giả') RETURNING id")
  const patient = await db.$client.query(
    "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2024-01-01', 'nu', 'Teo đường mật', $2) RETURNING id",
    [`T-${randomUUID()}`, team.rows[0].id],
  )
  patientId = patient.rows[0].id
})
beforeEach(() => {
  storage = memoryStorage()
  uploads = new UploadsService(db, createAudit(db), createKeyStore({ KEY_STORE_BACKEND: 'memory' }), storage)
})
afterAll(() => db?.$client.end())

test('upload → complete stores one checked copy and removes the upload; a replay returns the same document', async () => {
  const id = await uploaded(PNG)
  const key = randomUUID()
  const doc = await uploads.complete(me, new Date(), id, key)
  const [row] = await rowsOf(id)
  assert.equal(row.size, PNG.length)
  assert.deepEqual([...storage.objects.keys()], [row.object_key])
  assert.deepEqual(await uploads.complete(me, new Date(), id, key), doc)
})

test('content of another type: refused, nothing kept, no document', async () => {
  const id = await uploaded(new TextEncoder().encode('not a picture at all'))
  await assert.rejects(uploads.complete(me, new Date(), id, randomUUID()), { status: 400 })
  assert.equal(storage.objects.size, 0)
  assert.deepEqual(await rowsOf(id), [])
})

test('no file in storage: refused, no document', async () => {
  const id = await uploaded(null)
  await assert.rejects(uploads.complete(me, new Date(), id, randomUUID()), { status: 400 })
  assert.deepEqual(await rowsOf(id), [])
})
