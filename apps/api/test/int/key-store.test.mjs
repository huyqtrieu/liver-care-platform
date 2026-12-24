// ADR-019: both key stores behave the same, so tests that run on the in-memory one say something about Valkey.

import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { setTimeout as sleep } from 'node:timers/promises'
import { afterAll, describe, test } from 'vitest'
import { TEST_ENV } from '../env.mjs'

const require = createRequire(import.meta.url)
const { createKeyStore } = require('../../dist/platform/key-store.js')

const MIN = 60_000

for (const KEY_STORE_BACKEND of ['valkey', 'memory'])
  describe(KEY_STORE_BACKEND, () => {
    const store = createKeyStore({ KEY_STORE_BACKEND, REDIS_URL: TEST_ENV.REDIS_URL })
    const key = () => `test:key-store:${randomUUID()}`
    afterAll(() => store.close())

    test('set, get, remove: a removed or unknown key is null and counts 0', async () => {
      const [a, b] = [key(), key()]
      await store.set(a, 'one', MIN)
      await store.set(a, 'two', MIN)
      await store.set(b, 'x', MIN)
      assert.equal(await store.get(a), 'two')
      assert.equal(await store.remove(a, b, key()), 2)
      assert.equal(await store.get(a), null)
      assert.equal(await store.remove(a), 0)
    })

    test('every kind of key is gone after its TTL', async () => {
      const [value, once, count, times] = [key(), key(), key(), key()]
      await store.set(value, 'x', 60)
      await store.setIfAbsent(once, 'x', 60)
      await store.increment(count, 60)
      await store.addTime(times, 1000, 0, 60)
      await sleep(120)
      assert.equal(await store.get(value), null)
      assert.equal(await store.setIfAbsent(once, 'x', MIN), true)
      assert.equal(await store.increment(count, MIN), 1)
      assert.deepEqual(await store.timesSince(times, 0), [])
    })

    test('increment renews the TTL', async () => {
      const k = key()
      await store.increment(k, 60)
      await store.increment(k, MIN)
      await sleep(120)
      assert.equal(await store.increment(k, MIN), 3)
    })

    test('parallel callers: one setIfAbsent wins, one remove wins, no increment is lost', async () => {
      const [once, single, count] = [key(), key(), key()]
      const all = (call) => Promise.all(Array.from({ length: 20 }, call))
      await store.set(single, 'x', MIN)
      assert.equal((await all(() => store.setIfAbsent(once, 'x', MIN))).filter(Boolean).length, 1)
      assert.equal((await all(() => store.remove(single))).filter(Boolean).length, 1)
      assert.deepEqual(
        (await all(() => store.increment(count, MIN))).sort((a, b) => a - b),
        Array.from({ length: 20 }, (_, i) => i + 1),
      )
    })

    test('window: a time equal to `since` is out, one later is in; undo takes back only its own entry', async () => {
      const k = key()
      await store.addTime(k, 1000, 0, MIN)
      await store.addTime(k, 1001, 0, MIN)
      assert.deepEqual(await store.timesSince(k, 1000), [1001])
      const same = await store.addTime(k, 1001, 1000, MIN)
      assert.deepEqual(same.others, [1001])
      assert.deepEqual(await store.timesSince(k, 0), [1001, 1001])
      await same.undo()
      assert.deepEqual(await store.timesSince(k, 0), [1001])
      assert.equal(await store.remove(k), 1)
    })
  })

test('valkey: a command that fails inside a step throws, so no limit passes on a missing count', async () => {
  const store = createKeyStore({ KEY_STORE_BACKEND: 'valkey', REDIS_URL: TEST_ENV.REDIS_URL })
  try {
    const k = `test:key-store:${randomUUID()}`
    await store.set(k, 'not a number', MIN)
    await assert.rejects(store.increment(k, MIN))
    await assert.rejects(store.addTime(k, 1, 0, MIN))
  } finally {
    await store.close()
  }
})
