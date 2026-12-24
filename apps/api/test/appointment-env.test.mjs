// M4-L6: appointment cancel rules from env (D-22, D-23, D-32; OQ-030 open — interim defaults, chưa duyệt).
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'vitest'
import { TEST_ENV } from './env.mjs'

const require = createRequire(import.meta.url)
const { parseEnv } = require('../dist/platform/env.js')

test('defaults follow SRS 4.1a literally: cancel before the appointment time, booker-only pending cancel', () => {
  const env = parseEnv(TEST_ENV)
  assert.equal(env.APPOINTMENT_CAREGIVER_CANCEL_LEAD_MIN, 0)
  assert.equal(env.APPOINTMENT_CAREGIVER_CANCEL_PENDING_BOOKER_ONLY, true)
})

test('values are configurable and validated', () => {
  const env = parseEnv({
    ...TEST_ENV,
    APPOINTMENT_CAREGIVER_CANCEL_LEAD_MIN: '120',
    APPOINTMENT_CAREGIVER_CANCEL_PENDING_BOOKER_ONLY: 'false',
  })
  assert.equal(env.APPOINTMENT_CAREGIVER_CANCEL_LEAD_MIN, 120)
  assert.equal(env.APPOINTMENT_CAREGIVER_CANCEL_PENDING_BOOKER_ONLY, false)
  for (const bad of ['-1', '1.5', 'x'])
    assert.throws(
      () => parseEnv({ ...TEST_ENV, APPOINTMENT_CAREGIVER_CANCEL_LEAD_MIN: bad }),
      /APPOINTMENT_CAREGIVER_CANCEL_LEAD_MIN/,
    )
  assert.throws(
    () => parseEnv({ ...TEST_ENV, APPOINTMENT_CAREGIVER_CANCEL_PENDING_BOOKER_ONLY: 'maybe' }),
    /APPOINTMENT_CAREGIVER_CANCEL_PENDING_BOOKER_ONLY/,
  )
})
