// M1-L11: transactional outbox + processed_events (NFR-035, NFR-077, ADR-012, ADR-017 §8). Runs as liver_care_app.
// The sample event exists only in this test. Synthetic values only.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
const { defineEvent } = require('@liver-care/contracts/events')
const { z } = require('zod')
const { createDb } = require('../../dist/platform/db.js')
const { publish, purge } = require('../../dist/platform/outbox.js')

const sampleEvent = defineEvent('sample.happened', 1, z.strictObject({ refId: z.uuid() }))
const event = (fields = {}) => ({
  id: randomUUID(),
  type: 'sample.happened.v1',
  version: 1,
  occurredAt: new Date().toISOString(),
  aggregateId: randomUUID(),
  aggregateVersion: 1,
  patientId: randomUUID(),
  actor: { kind: 'system' },
  correlationId: `test-${randomUUID()}`,
  payload: { refId: randomUUID() },
  ...fields,
})

let db
const rows = async (id) => (await db.$client.query('SELECT * FROM outbox WHERE id = $1', [id])).rows

beforeAll(() => {
  db = createDb(inject('databaseUrl'))
})
afterAll(() => db.$client.end())

test('publish inside a business transaction: rollback leaves no row, commit leaves exactly one', async () => {
  const lost = event()
  await assert.rejects(
    db.transaction(async (tx) => {
      await publish(tx, sampleEvent, lost)
      throw new Error('business rollback')
    }),
    /business rollback/,
  )
  assert.equal((await rows(lost.id)).length, 0)

  const kept = event()
  await db.transaction((tx) => publish(tx, sampleEvent, kept))
  const [row] = await rows(kept.id)
  assert.equal(row.type, 'sample.happened.v1')
  assert.equal(row.published_at, null)
  assert.deepEqual(sampleEvent.parse(row.envelope), kept)
})

test('an event that fails its schema throws and writes nothing', async () => {
  for (const bad of [
    event({ payload: { refId: 'not-a-uuid' } }),
    event({ payload: { refId: randomUUID(), temperature: 39.5 } }),
    event({ type: 'sample.happened.v2' }),
  ]) {
    await assert.rejects(db.transaction((tx) => publish(tx, sampleEvent, bad)))
    assert.equal((await rows(bad.id)).length, 0)
  }
})

test('processed_events is unique per (consumer, event)', async () => {
  const id = randomUUID()
  const mark = (consumer) =>
    db.$client.query('INSERT INTO processed_events (consumer, event_id) VALUES ($1, $2)', [consumer, id])
  await mark('notifications')
  await mark('reports')
  await assert.rejects(mark('notifications'), /processed_events_consumer_event_id_pk/)
})

test('purge drops only published rows and processed markers past their retention (OQ-080 interim)', async () => {
  const now = new Date('2026-12-23T12:00:00.000Z')
  const daysAgo = (d) => new Date(now.getTime() - d * 86_400_000)
  const old = event()
  const recent = event()
  const pending = event()
  for (const e of [old, recent, pending]) await db.transaction((tx) => publish(tx, sampleEvent, e))
  await db.$client.query('UPDATE outbox SET published_at = $1 WHERE id = $2', [daysAgo(31), old.id])
  await db.$client.query('UPDATE outbox SET published_at = $1 WHERE id = $2', [daysAgo(29), recent.id])
  await db.$client.query('UPDATE outbox SET created_at = $1 WHERE id = $2', [daysAgo(90), pending.id])
  const oldMark = randomUUID()
  await db.$client.query("INSERT INTO processed_events (consumer, event_id, processed_at) VALUES ('c', $1, $2)", [
    oldMark,
    daysAgo(31),
  ])

  await purge(db, now, { outbox: 30, processedEvents: 30 })
  assert.equal((await rows(old.id)).length, 0)
  assert.equal((await rows(recent.id)).length, 1)
  assert.equal((await rows(pending.id)).length, 1, 'an unpublished event is never purged')
  const marks = await db.$client.query('SELECT 1 FROM processed_events WHERE event_id = $1', [oldMark])
  assert.equal(marks.rowCount, 0)
})

test('HZ-01 anchor: every event type is reviewed, none creates a DangerAlert', () => {
  // A new event type must be reviewed against HZ-01 / FR-1207: alerts are created synchronously, never by an event.
  // Reviewed: identity.staffTeamsApproved.v1 (M2-L15a) only sets team_members.
  // Reviewed: document.*/lab.* (M3.2) drive scan, extraction and approval only; critical-value alerts are M5 (HZ-16).
  // Reviewed: appointment.statusChanged.v1 (M4-L6, D-10) ids + states only, no consumer in M4 (M5 notifies, FR-1201).
  // Reviewed: alert.raised/escalated.v1 (M5-L1, D-24) are written with an alert that already exists; they only notify.
  // Reviewed: symptom.reviewed.v1 (M5-L1, FR-1208) report id only, tells the family staff handled it.
  assert.deepEqual(Object.keys(require('@liver-care/contracts/events')).sort(), [
    'alertEscalatedEvent',
    'alertRaisedEvent',
    'appointmentStatusChangedEvent',
    'defineEvent',
    'documentScannedEvent',
    'documentUploadedEvent',
    'eventActorSchema',
    'eventEnvelopeSchema',
    'labApprovedEvent',
    'labExtractRequestedEvent',
    'labExtractedEvent',
    'staffTeamsApprovedEvent',
    'symptomReviewedEvent',
  ])
})
