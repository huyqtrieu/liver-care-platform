// M1-L12: outbox relay + consumers (NFR-035, NFR-077, FR-1205, ADR-017 §8, HZ-49, HZ-50). Relay tests count enqueues
// with an in-memory sink; consumer tests run real BullMQ on the compose Valkey under a per-run prefix. Synthetic only.

import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, describe, inject, test } from 'vitest'
import { BACKENDS, queueBackends } from './queue-backends.mjs'

const require = createRequire(import.meta.url)
const { defineEvent } = require('@liver-care/contracts/events')
const { z } = require('zod')
const { createDb } = require('../../dist/platform/db.js')
const { createAudit } = require('../../dist/platform/audit.js')
const { publish } = require('../../dist/platform/outbox.js')
const { jobId, relayOnce } = require('../../dist/platform/relay.js')
const { queueName, subscribe } = require('../../dist/platform/subscribe.js')
const { openQueue, openWorker, WORKER_OPTIONS } = require('../../dist/platform/queue.js')

// Event types allow letters only (contracts EVENT_TYPE): a per-run letter suffix keeps parallel runs apart.
const letters = [...randomUUID().slice(0, 6)]
  .map((c) => String.fromCharCode(97 + (Number.parseInt(c, 16) % 26)))
  .join('')
const TYPE = `sample${letters}.happened.v1`
const sampleEvent = defineEvent(TYPE.replace(/\.v1$/, ''), 1, z.strictObject({ refId: z.uuid() }))
const event = (fields = {}) => ({
  id: randomUUID(),
  type: TYPE,
  version: 1,
  occurredAt: new Date().toISOString(),
  aggregateId: randomUUID(),
  aggregateVersion: 1,
  actor: { kind: 'system' },
  correlationId: `test-${randomUUID()}`,
  payload: { refId: randomUUID() },
  ...fields,
})

let db
let audit
let backends
const q = async (text, params) => (await db.$client.query(text, params)).rows
const outboxRow = async (id) => (await q('SELECT * FROM outbox WHERE id = $1', [id]))[0]
/** Records every add; optionally fails on the n-th call. */
const memorySink = (failOn) => {
  const calls = []
  return {
    calls,
    add: async (name, data, opts) => {
      if (calls.length + 1 === failOn) throw new Error('enqueue failed')
      calls.push({ name, id: data.id, jobId: opts.jobId })
    },
  }
}
const waitFor = async (cond, ms = 15_000) => {
  const t0 = Date.now()
  while (!(await cond())) {
    if (Date.now() - t0 > ms) throw new Error('timeout')
    await new Promise((r) => setTimeout(r, 50))
  }
}

beforeAll(async () => {
  db = createDb(inject('databaseUrl'))
  audit = createAudit(db)
  backends = await queueBackends()
  // Earlier test files leave unpublished sample rows of other types; publish them so passes here start clean.
  await relayOnce(db, () => [], 10_000)
})
afterAll(async () => {
  await backends?.close()
  await db.$client.end()
})

test('a committed event survives an API crash: the next relay pass enqueues it, then sets publishedAt', async () => {
  const e = event()
  await db.transaction((tx) => publish(tx, sampleEvent, e)) // "API" commits, then dies before any relay
  assert.equal((await outboxRow(e.id)).published_at, null)

  const sink = memorySink()
  const result = await relayOnce(db, (type) => (type === TYPE ? [{ consumer: 'notify', sink }] : []))
  assert.equal(result.published, 1)
  assert.deepEqual(sink.calls, [{ name: TYPE, id: e.id, jobId: `notify__${e.id}` }])
  assert.equal(jobId('notify', e.id), `notify__${e.id}`)
  assert.ok((await outboxRow(e.id)).published_at)
  assert.equal(
    (await relayOnce(db, () => [{ consumer: 'notify', sink }])).published,
    0,
    'published rows are not resent',
  )
})

test('publishedAt is written only after the enqueue succeeded; a failed enqueue leaves the row for the next pass', async () => {
  const e = event()
  await db.transaction((tx) => publish(tx, sampleEvent, e))
  const failing = memorySink(1)
  const first = await relayOnce(db, () => [{ consumer: 'notify', sink: failing }])
  assert.equal(first.stoppedOnError, true)
  assert.equal((await outboxRow(e.id)).published_at, null)
  const ok = memorySink()
  await relayOnce(db, () => [{ consumer: 'notify', sink: ok }])
  assert.ok((await outboxRow(e.id)).published_at)
})

test('two relays in parallel never enqueue the same row twice (FOR UPDATE SKIP LOCKED)', async () => {
  const events = Array.from({ length: 40 }, () => event())
  for (const e of events) await db.transaction((tx) => publish(tx, sampleEvent, e))
  const sink = memorySink()
  const route = () => [{ consumer: 'notify', sink }]
  await Promise.all([relayOnce(db, route, 25), relayOnce(db, route, 25), relayOnce(db, route, 25)])
  await relayOnce(db, route, 100)
  const ids = sink.calls.map((c) => c.id).filter((id) => events.some((e) => e.id === id))
  assert.equal(ids.length, 40)
  assert.equal(new Set(ids).size, 40)
})

test('a relay stuck on a dead Valkey lets its rows go: another one publishes them, nothing crashes (M5-R3, HZ-52)', async () => {
  const e = event()
  await db.transaction((tx) => publish(tx, sampleEvent, e))
  let free
  const dead = { add: () => new Promise((resolve) => (free = resolve)) }
  const stuck = relayOnce(db, () => [{ consumer: 'notify', sink: dead }], 100, 300)
  stuck.catch(() => {})
  await waitFor(() => free)
  const sink = memorySink()
  const second = () => relayOnce(db, () => [{ consumer: 'notify', sink }])
  await second()
  assert.ok(!sink.calls.some((c) => c.id === e.id), 'still locked')
  await waitFor(async () => {
    await second()
    return sink.calls.some((c) => c.id === e.id)
  })
  free()
  await assert.rejects(stuck)
  assert.ok((await outboxRow(e.id)).published_at)
})

test('a broken row is quarantined and the rows after it are still published (HZ-50)', async () => {
  const broken = event()
  const after = event()
  await db.transaction(async (tx) => {
    await publish(tx, sampleEvent, broken)
    await publish(tx, sampleEvent, after)
  })
  // Simulate a corrupt row: envelope no longer matches the envelope schema.
  await q("UPDATE outbox SET envelope = envelope - 'actor' WHERE id = $1", [broken.id])
  const sink = memorySink()
  const result = await relayOnce(db, () => [{ consumer: 'notify', sink }])
  assert.ok(result.quarantined >= 1)
  const row = await outboxRow(broken.id)
  assert.ok(row.quarantined_at)
  assert.equal(row.quarantine_reason, 'invalid_envelope')
  assert.equal(row.published_at, null)
  assert.ok((await outboxRow(after.id)).published_at)
})

/** Runs one consumer on real BullMQ; returns the queue, the worker and the handler's call log. */
const runConsumer = (kind, name, overrides = {}) => {
  const calls = []
  const consumer = {
    name,
    type: TYPE,
    schema: sampleEvent,
    handle: async (e) => {
      calls.push(e.id)
    },
    ...overrides,
  }
  const [worker] = subscribe(db, audit, [consumer], backends[kind])
  const queue = openQueue(backends[kind], queueName(name))
  return { calls, worker, queue, close: async () => Promise.all([worker.close(), queue.close()]) }
}

// Consumers behave the same on both queue backends (ADR-008: Valkey, BullMQ's PostgreSQL backend).
for (const kind of BACKENDS)
  describe(`consumers on ${kind}`, () => {
    test('every worker gets the shared stall settings (ARCHITECTURE 10.2)', async () => {
      const w = openWorker(backends[kind], queueName(`opts${randomUUID().slice(0, 6)}`), async () => {}, {
        onError: () => {},
        onFailed: () => {},
      })
      try {
        assert.equal(w.opts.lockDuration, WORKER_OPTIONS.lockDuration)
        assert.equal(w.opts.stalledInterval, WORKER_OPTIONS.stalledInterval)
      } finally {
        await w.close()
      }
    })

    test('the same event delivered twice runs the handler once (processed_events)', async () => {
      const c = runConsumer(kind, `dup${randomUUID().slice(0, 6)}`)
      try {
        const e = event()
        await c.queue.add(TYPE, e, { jobId: `a__${e.id}` })
        await c.queue.add(TYPE, e, { jobId: `b__${e.id}` }) // redelivery after the first job was removed
        await waitFor(async () => (await c.queue.getJobCounts('completed', 'wait', 'active')).wait === 0)
        await waitFor(async () => (await q('SELECT 1 FROM processed_events WHERE event_id = $1', [e.id])).length === 1)
        await new Promise((r) => setTimeout(r, 300))
        assert.deepEqual(c.calls, [e.id])
      } finally {
        await c.close()
      }
    })

    test('a stale aggregateVersion or a failed precheck is skipped and audited with actor system (HZ-49)', async () => {
      const name = `skip${randomUUID().slice(0, 6)}`
      const c = runConsumer(kind, name, {
        currentVersion: async () => 5,
        precheck: async (e) => e.payload.refId !== '00000000-0000-4000-8000-000000000000',
      })
      try {
        const stale = event({ aggregateVersion: 4 })
        const refused = event({ aggregateVersion: 5, payload: { refId: '00000000-0000-4000-8000-000000000000' } })
        const fine = event({ aggregateVersion: 6 })
        for (const e of [stale, refused, fine]) await c.queue.add(TYPE, e, { jobId: `${name}__${e.id}` })
        await waitFor(async () => c.calls.includes(fine.id))
        await waitFor(async () => (await q('SELECT 1 FROM audit_events WHERE actor_name = $1', [name])).length === 2)
        assert.deepEqual(c.calls, [fine.id])
        const audit = await q(
          'SELECT actor_kind, action, outcome, target_id FROM audit_events WHERE actor_name = $1 ORDER BY action',
          [name],
        )
        assert.deepEqual(audit, [
          { actor_kind: 'system', action: 'event.skipPrecheck', outcome: 'denied', target_id: refused.id },
          { actor_kind: 'system', action: 'event.skipStale', outcome: 'denied', target_id: stale.id },
        ])
      } finally {
        await c.close()
      }
    })

    test('a payload that no longer matches the consumer schema goes to the DLQ at once; later jobs still run (HZ-50)', async () => {
      const c = runConsumer(kind, `skew${randomUUID().slice(0, 6)}`)
      try {
        const skewed = { ...event(), payload: { refId: randomUUID(), addedInV2: true } }
        const next = event()
        const bad = await c.queue.add(TYPE, skewed, { jobId: `x__${skewed.id}`, attempts: 5 })
        await c.queue.add(TYPE, next, { jobId: `x__${next.id}` })
        await waitFor(async () => (await c.queue.getJobState(bad.id)) === 'failed')
        assert.equal((await c.queue.getJob(bad.id)).attemptsMade, 1, 'no retry for an unparsable payload')
        await waitFor(async () => c.calls.includes(next.id))
      } finally {
        await c.close()
      }
    })

    test('a handler that keeps failing is retried, then left in the failed set (DLQ); its claim is rolled back', async () => {
      const c = runConsumer(kind, `boom${randomUUID().slice(0, 6)}`, {
        handle: async () => {
          throw new Error('handler down')
        },
      })
      try {
        const e = event()
        const job = await c.queue.add(TYPE, e, {
          jobId: `y__${e.id}`,
          attempts: 3,
          backoff: { type: 'fixed', delay: 50 },
        })
        await waitFor(async () => (await c.queue.getJobState(job.id)) === 'failed')
        assert.equal((await c.queue.getJob(job.id)).attemptsMade, 3)
        assert.equal((await q('SELECT 1 FROM processed_events WHERE event_id = $1', [e.id])).length, 0)
      } finally {
        await c.close()
      }
    })
  })
