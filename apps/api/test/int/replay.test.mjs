// M1-L13: outbox replay after queue data loss (RA-03, runbook #5) and queue stats (runbook #5, #19). Real BullMQ on
// the compose Valkey under a per-run prefix. Synthetic only.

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
const { replay } = require('../../dist/platform/replay.js')
const { queueStats } = require('../../dist/platform/queue-stats.js')
const { queueName, subscribe } = require('../../dist/platform/subscribe.js')
const { openQueue } = require('../../dist/platform/queue.js')

const letters = [...randomUUID().slice(0, 6)]
  .map((c) => String.fromCharCode(97 + (Number.parseInt(c, 16) % 26)))
  .join('')
const TYPE = `replay${letters}.happened.v1`
const sampleEvent = defineEvent(TYPE.replace(/\.v1$/, ''), 1, z.strictObject({ refId: z.uuid() }))
const event = () => ({
  id: randomUUID(),
  type: TYPE,
  version: 1,
  occurredAt: new Date().toISOString(),
  aggregateId: randomUUID(),
  aggregateVersion: 1,
  actor: { kind: 'system' },
  correlationId: `test-${randomUUID()}`,
  payload: { refId: randomUUID() },
})

let db
let audit
let backends
const q = async (text, params) => (await db.$client.query(text, params)).rows
const waitFor = async (cond, ms = 15_000) => {
  const t0 = Date.now()
  while (!(await cond())) {
    if (Date.now() - t0 > ms) throw new Error('timeout')
    await new Promise((r) => setTimeout(r, 50))
  }
}
const idle = async (queue) => {
  const c = await queue.getJobCounts('wait', 'active', 'delayed', 'prioritized')
  return c.wait + c.active + c.delayed + c.prioritized === 0
}

beforeAll(async () => {
  db = createDb(inject('databaseUrl'))
  audit = createAudit(db)
  backends = await queueBackends()
  await relayOnce(db, () => [], 10_000) // rows left by earlier files
})
afterAll(async () => {
  await backends?.close()
  await db.$client.end()
})

// Replay and stats on both queue backends: replay is also step 4 of the Valkey → PostgreSQL switch (runbook #4).
for (const kind of BACKENDS)
  describe(`on ${kind}`, () => {
    test('queue data wiped after the relay published: replaying the window re-sends, consumers do not run twice (RA-03)', async () => {
      const name = `rep${kind.slice(0, 2)}${letters}`
      const calls = []
      const consumer = { name, type: TYPE, schema: sampleEvent, handle: async (e) => calls.push(e.id) }
      const [worker] = subscribe(db, audit, [consumer], backends[kind])
      const queue = openQueue(backends[kind], queueName(name))
      const routes = (type) => (type === TYPE ? [{ consumer: name, sink: queue }] : [])
      try {
        const from = (await q('SELECT now() AS t'))[0].t // DB clock, as created_at uses
        const events = [event(), event(), event()]
        for (const e of events) await db.transaction((tx) => publish(tx, sampleEvent, e))
        const outside = event()
        await db.transaction((tx) => publish(tx, sampleEvent, outside))
        await q("UPDATE outbox SET created_at = now() - interval '2 days' WHERE id = $1", [outside.id])

        await relayOnce(db, routes)
        await waitFor(async () => calls.length === 4) // the 3 in the window + the old one

        await queue.obliterate({ force: true }) // every job, completed or not, is gone
        const replayed = await replay(db, from, new Date(Date.now() + 1000))
        assert.equal(replayed, 3, 'only rows created in the window are re-armed')
        assert.equal(
          (await q('SELECT published_at FROM outbox WHERE id = $1', [outside.id]))[0].published_at !== null,
          true,
        )

        const again = await relayOnce(db, routes)
        assert.equal(again.published, 3)
        await waitFor(() => idle(queue))
        await new Promise((r) => setTimeout(r, 300))
        assert.deepEqual(calls.sort(), [...events, outside].map((e) => e.id).sort(), 'handled exactly once each')
      } finally {
        await Promise.all([worker.close(), queue.close()])
      }
    })

    test('job out of attempts, handler repaired: replay clears it from the DLQ and it runs exactly once (AF-07)', async () => {
      const name = `dead${kind.slice(0, 2)}${letters}`
      let broken = true
      const ok = []
      const consumer = {
        name,
        type: TYPE,
        schema: sampleEvent,
        handle: async (e) => {
          if (broken) throw new Error('broken handler')
          ok.push(e.id)
        },
      }
      const [worker] = subscribe(db, audit, [consumer], backends[kind])
      const queue = openQueue(backends[kind], queueName(name))
      const routes = (type) => (type === TYPE ? [{ consumer: name, sink: queue, attempts: 2 }] : [])
      const failed = async () => (await queue.getJobCounts('failed')).failed
      try {
        const from = (await q('SELECT now() AS t'))[0].t
        const inside = event()
        const outside = event()
        for (const e of [inside, outside]) await db.transaction((tx) => publish(tx, sampleEvent, e))
        await q("UPDATE outbox SET created_at = now() - interval '2 days' WHERE id = $1", [outside.id])
        await relayOnce(db, routes)
        await waitFor(async () => (await failed()) === 2)

        broken = false
        const again = () => replay(db, from, new Date(Date.now() + 1000), [{ name, queue }])
        assert.equal(await again(), 1)
        assert.equal(await failed(), 1, 'the failed job outside the window stays')
        await relayOnce(db, routes)
        await waitFor(async () => ok.length === 1)
        await waitFor(() => idle(queue))

        await again() // already processed: the re-sent event is a no-op
        await relayOnce(db, routes)
        await waitFor(() => idle(queue))
        assert.deepEqual(ok, [inside.id])
        assert.equal(await failed(), 1)
      } finally {
        await Promise.all([worker.close(), queue.close()])
      }
    })

    test('replay never removes a job that is still waiting (AF-07)', async () => {
      const name = `wait${kind.slice(0, 2)}${letters}`
      const queue = openQueue(backends[kind], queueName(name)) // no worker: the job stays in `wait`
      try {
        const from = (await q('SELECT now() AS t'))[0].t
        const e = event()
        await db.transaction((tx) => publish(tx, sampleEvent, e))
        await relayOnce(db, (type) => (type === TYPE ? [{ consumer: name, sink: queue }] : []))
        assert.equal(await replay(db, from, new Date(Date.now() + 1000), [{ name, queue }]), 1)
        assert.equal(await queue.getJobState(jobId(name, e.id)), 'waiting')
      } finally {
        await queue.obliterate({ force: true })
        await queue.close()
        await relayOnce(db, () => [], 10_000)
      }
    })

    test('queue stats: outbox lag, quarantined rows and DLQ length per consumer, counts only', async () => {
      const name = `stat${kind.slice(0, 2)}${letters}`
      const queue = openQueue(backends[kind], queueName(name))
      const [worker] = subscribe(
        db,
        audit,
        [{ name, type: TYPE, schema: sampleEvent, handle: async () => {} }],
        backends[kind],
      )
      try {
        const pending = event()
        const broken = event()
        await db.transaction(async (tx) => {
          await publish(tx, sampleEvent, pending)
          await publish(tx, sampleEvent, broken)
        })
        await q("UPDATE outbox SET created_at = now() - interval '10 minutes' WHERE id = $1", [pending.id])
        await q("UPDATE outbox SET quarantined_at = now(), quarantine_reason = 'invalid_envelope' WHERE id = $1", [
          broken.id,
        ])
        const poison = await queue.add(TYPE, { not: 'an event' }, { jobId: `p__${randomUUID()}` })
        await waitFor(async () => (await queue.getJobState(poison.id)) === 'failed')

        const stats = await queueStats(db, [{ name, queue }], new Date())
        assert.ok(stats.pending >= 1)
        assert.ok(stats.oldestPendingSeconds >= 600)
        assert.ok(stats.quarantined >= 1)
        assert.deepEqual(stats.dlq, { [name]: 1 })
        assert.ok(!JSON.stringify(stats).includes(pending.id), 'no event ids or payloads')
      } finally {
        await Promise.all([worker.close(), queue.close()])
        await relayOnce(db, () => [], 10_000)
      }
    })
  })
