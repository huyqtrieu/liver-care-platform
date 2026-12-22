// /v1/patients responses follow @liver-care/contracts (FR-1406). Auth is not built yet, so the service is called directly.
import './env.mjs'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { patientDetailSchema, patientListSchema } = require('@liver-care/contracts')
const { PatientsService } = require('../dist/modules/patients/patients.service.js')

const service = new PatientsService()

test('list is a contract page', () => {
  const page = service.findAll({ page: 1, pageSize: 2 })
  assert.ok(patientListSchema.safeParse(page).success)
  assert.equal(page.data.length, 2)
  assert.deepEqual(page.pagination, { page: 1, pageSize: 2, totalItems: 4, totalPages: 2 })
})

test('detail parses with patientDetailSchema', () => {
  assert.ok(patientDetailSchema.safeParse(service.findOne('p1')).success)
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
