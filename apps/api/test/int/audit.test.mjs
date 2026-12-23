// M1-L3: append-only audit (FR-904, FR-1008, NFR-012). Runs as liver_care_app; synthetic values only.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
const { createDb } = require('../../dist/platform/db.js')
const { createAudit } = require('../../dist/platform/audit.js')

const CATEGORIES = ['auth', 'view', 'edit', 'document', 'export', 'admin', 'alert', 'access']
let db
let audit

beforeAll(() => {
  db = createDb(inject('databaseUrl'))
  audit = createAudit(db)
})
afterAll(() => db.$client.end())

const entry = (fields = {}) => ({
  actor: { kind: 'staff', id: randomUUID(), name: 'Bác sĩ Tổng Hợp', role: 'doctor' },
  category: 'view',
  action: 'record.read',
  outcome: 'ok',
  patientId: randomUUID(),
  correlationId: randomUUID(),
  ...fields,
})
const rowsFor = async (correlationId) =>
  (await db.$client.query('SELECT * FROM audit_events WHERE correlation_id = $1', [correlationId])).rows

test('liver_care_app can insert and read audit rows but cannot update or delete them', async () => {
  const e = entry()
  await audit.record(db, e)
  const [row] = await rowsFor(e.correlationId)
  assert.equal(row.outcome, 'ok')
  assert.equal(row.actor_kind, 'staff')
  await assert.rejects(
    db.$client.query("UPDATE audit_events SET outcome = 'denied' WHERE id = $1", [row.id]),
    /permission denied/,
  )
  await assert.rejects(db.$client.query('DELETE FROM audit_events WHERE id = $1', [row.id]), /permission denied/)
  await assert.rejects(db.$client.query('TRUNCATE audit_events'), /permission denied/)
  assert.equal((await rowsFor(e.correlationId)).length, 1)
})

test('a rolled-back transaction drops its ok row but keeps the denied row (FR-1008)', async () => {
  const correlationId = randomUUID()
  await assert.rejects(
    db.transaction(async (tx) => {
      await audit.record(tx, entry({ correlationId, action: 'record.read' }))
      await audit.record(tx, entry({ correlationId, action: 'access.denied', category: 'access', outcome: 'denied' }))
      throw new Error('business rollback')
    }),
    /business rollback/,
  )
  const rows = await rowsFor(correlationId)
  assert.deepEqual(
    rows.map((r) => [r.action, r.outcome]),
    [['access.denied', 'denied']],
  )
})

test('all 8 SRS categories are accepted; unknown category, outcome or actor kind are refused', async () => {
  for (const category of CATEGORIES) await audit.record(db, entry({ category, action: `${category}.probe` }))
  await assert.rejects(audit.record(db, entry({ category: 'research' })))
  await assert.rejects(audit.record(db, entry({ outcome: 'error' })))
  await assert.rejects(audit.record(db, entry({ actor: { kind: 'robot' } })))
  // The DB refuses it too, if a caller bypasses the writer.
  await assert.rejects(
    db.$client.query(
      "INSERT INTO audit_events (actor_kind, category, action, outcome) VALUES ('staff', 'research', 'x.y', 'ok')",
    ),
    /audit_events_category_check/,
  )
})

test('detail holds only field names and counts, never values (NFR-012)', async () => {
  const e = entry({ category: 'edit', action: 'record.update', detail: { fields: ['phone', 'labs.alt'], count: 2 } })
  await audit.record(db, e)
  assert.deepEqual((await rowsFor(e.correlationId))[0].detail, { fields: ['phone', 'labs.alt'], count: 2 })

  const leaks = [
    { phone: '0900000001' },
    { fields: ['0900000001'] },
    { fields: ['ALT 120 U/L'] },
    { fields: ['phone'], value: 'x' },
    { count: 1.5 },
  ]
  for (const detail of leaks) {
    const bad = entry({ category: 'edit', action: 'record.update', detail })
    await assert.rejects(audit.record(db, bad))
    assert.equal((await rowsFor(bad.correlationId)).length, 0)
  }
})
