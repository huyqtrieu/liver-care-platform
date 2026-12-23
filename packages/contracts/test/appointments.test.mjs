// M4-L1: appointment, video-token and appointment.statusChanged.v1 contracts (FR-601, FR-602, FR-1302).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appointmentStatusChangedEvent } from '../src/events/index.ts'
import {
  appointmentDetailSchema,
  appointmentListItemSchema,
  appointmentListQuerySchema,
  appointmentTransitionBodySchema,
  authFailureReasonSchema,
  errorEnvelopeSchema,
  videoDeniedReasonSchema,
  videoTokenBodySchema,
  videoTokenSchema,
} from '../src/index.ts'

const APPT = '50000000-0000-4000-8000-000000000001'
const PATIENT = '10000000-0000-4000-8000-000000000001'
const ACCOUNT = '30000000-0000-4000-8000-000000000001'
const DEVICE = '60000000-0000-4000-8000-000000000001'

const appointment = {
  id: APPT,
  patientId: PATIENT,
  at: '2027-01-05T02:00:00.000Z',
  kind: 'taiKham',
  mode: 'video',
  status: 'daXacNhan',
  with: null,
  reason: null,
  cancelledBy: null,
  cancelReason: null,
  version: 1,
}

test('list row and detail parse with their patient block', () => {
  const row = { ...appointment, patient: { id: PATIENT, code: 'GN-0001', displayName: 'GN-0001' } }
  assert.ok(appointmentListItemSchema.safeParse(row).success)
  const detail = {
    ...appointment,
    patient: { id: PATIENT, code: 'GN-0001', fullName: 'Bé Mẫu', dateOfBirth: '2024-03-01' },
  }
  assert.ok(appointmentDetailSchema.safeParse(detail).success)
})

test('list query is strict and accepts status, from, to', () => {
  assert.ok(appointmentListQuerySchema.safeParse({ status: 'daXacNhan', from: appointment.at, page: '2' }).success)
  assert.equal(appointmentListQuerySchema.safeParse({ patientId: PATIENT }).success, false)
  assert.equal(appointmentListQuerySchema.safeParse({ status: 'vangMat' }).success, false)
})

test('transition body needs version and refuses choXacNhan as a target', () => {
  assert.ok(appointmentTransitionBodySchema.safeParse({ to: 'huy', reason: 'Trùng lịch', version: 2 }).success)
  assert.equal(appointmentTransitionBodySchema.safeParse({ to: 'huy' }).success, false)
  assert.equal(appointmentTransitionBodySchema.safeParse({ to: 'choXacNhan', version: 1 }).success, false)
})

test('video-token body needs a UUID deviceId and nothing else', () => {
  assert.ok(videoTokenBodySchema.safeParse({ deviceId: DEVICE }).success)
  for (const body of [{}, { deviceId: 'phone-1' }, { deviceId: DEVICE, identity: ACCOUNT }]) {
    assert.equal(videoTokenBodySchema.safeParse(body).success, false, JSON.stringify(body))
  }
})

test('video-token response: e2ee is optional, room name is appt-{id}', () => {
  const token = { token: 'jwt', url: 'wss://video.local', roomName: `appt-${APPT}`, expiresAt: appointment.at }
  assert.ok(videoTokenSchema.safeParse(token).success)
  assert.ok(videoTokenSchema.safeParse({ ...token, e2ee: { key: 'k' } }).success)
  assert.equal(videoTokenSchema.safeParse({ ...token, roomName: 'room' }).success, false)
})

test('window reasons ride in the standard error details array (D-05)', () => {
  assert.deepEqual(videoDeniedReasonSchema.options, ['early', 'late', 'notConfirmed', 'notVideo', 'otherDevice'])
  const body = {
    statusCode: 403,
    message: 'Ngoài cửa sổ vào phòng',
    error: 'Forbidden',
    code: 'VIDEO_WINDOW_CLOSED',
    details: [{ path: 'reason', code: 'early', message: 'Chưa tới giờ vào phòng' }],
  }
  assert.ok(errorEnvelopeSchema.safeParse(body).success)
  assert.ok(videoDeniedReasonSchema.safeParse(body.details[0].code).success)
})

const event = (payload) => ({
  id: '70000000-0000-4000-8000-000000000001',
  type: 'appointment.statusChanged.v1',
  version: 1,
  occurredAt: appointment.at,
  aggregateId: APPT,
  aggregateVersion: 1,
  patientId: PATIENT,
  actor: { kind: 'patientUser', id: ACCOUNT },
  correlationId: 'req-1',
  payload,
})

test('statusChanged.v1: creation has from null; to must be a real status; no extra fields', () => {
  assert.ok(
    appointmentStatusChangedEvent.safeParse(event({ appointmentId: APPT, from: null, to: 'choXacNhan' })).success,
  )
  assert.equal(
    appointmentStatusChangedEvent.safeParse(event({ appointmentId: APPT, from: 'choXacNhan', to: null })).success,
    false,
  )
  assert.equal(
    appointmentStatusChangedEvent.safeParse(event({ appointmentId: APPT, from: null, to: 'vangMat' })).success,
    false,
  )
  const extra = { appointmentId: APPT, from: 'daXacNhan', to: 'huy', reason: 'x' }
  assert.equal(appointmentStatusChangedEvent.safeParse(event(extra)).success, false)
})

test('M4-L7b: webhookSignature is an AUTH_REQUIRED reason (C-20); unknown reasons are not', () => {
  assert.equal(authFailureReasonSchema.parse('webhookSignature'), 'webhookSignature')
  assert.equal(authFailureReasonSchema.safeParse('webhook').success, false)
})
