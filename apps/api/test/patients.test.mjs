// /v1/patients responses follow @liver-care/contracts (FR-1406). Auth is not built yet, so the service is called directly.
import './env.mjs'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { idSchema, patientDetailSchema, patientListSchema, patientParamsSchema } = require('@liver-care/contracts')
const { createZodDto } = require('nestjs-zod')
const { PatientsService } = require('../dist/modules/patients/patients.service.js')
const { ValidationPipe } = require('../dist/platform/validation.js')

const service = new PatientsService()

test('list is a contract page', () => {
  const page = service.findAll({ page: 1, pageSize: 2 })
  assert.ok(patientListSchema.safeParse(page).success)
  assert.equal(page.data.length, 2)
  assert.deepEqual(page.pagination, { page: 1, pageSize: 2, totalItems: 4, totalPages: 2 })
})

test('detail parses with patientDetailSchema', () => {
  const [first] = service.findAll({ page: 1, pageSize: 1 }).data
  assert.ok(patientDetailSchema.safeParse(service.findOne(first.id)).success)
})

// Ids come from findAll, so the seed is the only file that holds them (M1-L1a BR-2).
test('every seed record uses distinct, lower-case, non-nil v4 UUIDs', () => {
  const page = service.findAll({ page: 1, pageSize: 100 })
  assert.ok(patientListSchema.safeParse(page).success)
  const details = page.data.map((p) => service.findOne(p.id))
  for (const d of details) assert.ok(patientDetailSchema.safeParse(d).success, d.code)
  const kinds = {
    patient: details.map((d) => d.id),
    team: details.map((d) => d.teamId),
    doctor: details.map((d) => d.doctorId).filter((id) => id !== null),
  }
  const reserved = ['00000000-0000-0000-0000-000000000000', 'ffffffff-ffff-ffff-ffff-ffffffffffff']
  for (const ids of Object.values(kinds)) {
    for (const id of ids) {
      assert.ok(idSchema.safeParse(id).success, id)
      assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
      assert.equal(id, id.toLowerCase())
      assert.ok(!reserved.includes(id), id)
    }
  }
  const owner = new Map()
  for (const [kind, ids] of Object.entries(kinds)) {
    for (const id of ids) {
      assert.ok(!owner.has(id) || owner.get(id) === kind, `${id} used as ${owner.get(id)} and ${kind}`)
      owner.set(id, kind)
    }
  }
})

test('a non-UUID path id → 400 VALIDATION_FAILED without echoing it (SEC-11)', () => {
  class Params extends createZodDto(patientParamsSchema) {}
  assert.throws(
    () => new ValidationPipe().transform({ id: 'NguyenVanA-PHI' }, { type: 'param', metatype: Params }),
    (e) => {
      const body = e.getResponse()
      assert.equal(e.getStatus(), 400)
      assert.equal(body.code, 'VALIDATION_FAILED')
      assert.ok(body.details.length > 0)
      for (const d of body.details) assert.deepEqual(Object.keys(d).sort(), ['code', 'message', 'path'])
      assert.doesNotMatch(JSON.stringify(body), /NguyenVanA/)
      return true
    },
  )
})

test('missing id → 404 NOT_FOUND without echoing the id', () => {
  assert.throws(
    () => service.findOne('NguyenVanA-PHI'),
    (e) => {
      const body = e.getResponse()
      assert.equal(e.getStatus(), 404)
      assert.equal(body.code, 'NOT_FOUND')
      assert.doesNotMatch(JSON.stringify(body), /NguyenVanA/)
      return true
    },
  )
})
