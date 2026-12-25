// M2-L4a BR-1 (FR-1006): GET /v1/me returns role, status, display name, teamIds and (M2-L8a) the codes of a caregiver's
// active links only. Synthetic values.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { meSchema } from '../src/index.ts'

const TEAM = '0b9f6a3e-6c1d-4f8e-9a2b-3c4d5e6f7a80'
const PATIENT = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f'

/** A full staff `Me` as the guard builds it, with a live break-glass grant. */
const fullMe = {
  id: '2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f60',
  kind: 'staff',
  name: 'BS. Tổng Hợp',
  role: 'doctor',
  title: 'Bác sĩ điều trị',
  status: 'active',
  teamIds: [TEAM],
  patientCodes: [],
  videoEnabled: false,
  links: [],
  grants: [{ id: 'g1', userId: 'u1', patientId: PATIENT, reason: 'Cấp cứu ngoài giờ', at: 'x', expiresAt: 'y' }],
}

test('meSchema keeps exactly id (M3.14), role, status, name, teamIds, patientCodes, videoEnabled; grants and links are dropped', () => {
  const parsed = meSchema.parse(fullMe)
  assert.deepEqual(Object.keys(parsed).sort(), [
    'id',
    'name',
    'patientCodes',
    'role',
    'status',
    'teamIds',
    'videoEnabled',
  ])
  assert.ok(!JSON.stringify(parsed).includes(PATIENT))
})

test('meSchema accepts an empty teamIds (head, admin)', () => {
  assert.deepEqual(meSchema.parse({ ...fullMe, role: 'admin', teamIds: [] }).teamIds, [])
})

test('meSchema rejects a missing key, an unknown role or a non-UUID team id', () => {
  for (const key of ['id', 'role', 'status', 'name', 'teamIds', 'patientCodes', 'videoEnabled']) {
    const { [key]: _, ...rest } = fullMe
    assert.equal(meSchema.safeParse(rest).success, false, key)
  }
  assert.equal(meSchema.safeParse({ ...fullMe, role: 'superuser' }).success, false)
  assert.equal(meSchema.safeParse({ ...fullMe, teamIds: ['team-a'] }).success, false)
})
