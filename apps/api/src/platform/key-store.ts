import { randomUUID } from 'node:crypto'
import Redis, { type ChainableCommander } from 'ioredis'
import type { Env } from './env'

/**
 * Short-lived keys shared by every api process: attempt counters, one-time codes, sliding windows (ADR-019). A key
 * expires in real time after its TTL; decisions compare stored times against platform/clock. Every call throws when
 * the store fails, so a limit never passes on a missing count.
 */
export type KeyStore = {
  get(key: string): Promise<string | null>
  set(key: string, value: string, ttlMs: number): Promise<void>
  /** False when the key already exists: a mutex, or a code that works once. */
  setIfAbsent(key: string, value: string, ttlMs: number): Promise<boolean>
  /** How many of the keys existed: of several parallel callers only one gets 1. */
  remove(...keys: string[]): Promise<number>
  /** Adds 1 and renews the TTL in one step; the new count. */
  increment(key: string, ttlMs: number): Promise<number>
  /** Times recorded under `key` later than `since`. */
  timesSince(key: string, since: number): Promise<number[]>
  /** In one step: drops times up to `since`, records `at`, renews the TTL. `others` = the times left besides this one. */
  addTime(
    key: string,
    at: number,
    since: number,
    ttlMs: number,
  ): Promise<{ others: number[]; undo: () => Promise<void> }>
  close(): Promise<void>
}

/** MULTI/EXEC that throws when any command in it failed. */
const run = async (tx: ChainableCommander): Promise<unknown[]> => {
  const replies = await tx.exec()
  if (!replies) throw new Error('key store: transaction aborted')
  return replies.map(([err, value]) => {
    if (err) throw err
    return value
  })
}

/** Valkey/Redis. AUTH comes from REDIS_URL (env enforces it); BullMQ opens its own connections. */
function valkeyKeyStore(url: string): KeyStore {
  // shortcut: lazyConnect defers the first connection to the first command; add a readiness probe with terminus.
  const redis = new Redis(url, { lazyConnect: true })
  return {
    get: (key) => redis.get(key),
    async set(key, value, ttlMs) {
      await redis.set(key, value, 'PX', ttlMs)
    },
    setIfAbsent: async (key, value, ttlMs) => (await redis.set(key, value, 'PX', ttlMs, 'NX')) === 'OK',
    remove: (...keys) => redis.del(...keys),
    async increment(key, ttlMs) {
      const [count] = await run(redis.multi().incr(key).pexpire(key, ttlMs))
      return count as number
    },
    timesSince: async (key, since) => scores(await redis.zrangebyscore(key, `(${since}`, '+inf', 'WITHSCORES')),
    async addTime(key, at, since, ttlMs) {
      const member = randomUUID()
      const replies = await run(
        redis
          .multi()
          .zremrangebyscore(key, '-inf', since)
          .zadd(key, at, member)
          .zrange(key, 0, -1, 'WITHSCORES')
          .pexpire(key, ttlMs),
      )
      return {
        others: scores(replies[2] as string[], member),
        undo: async () => {
          await redis.zrem(key, member)
        },
      }
    },
    async close() {
      if (redis.status === 'ready') await redis.quit()
      else redis.disconnect()
    },
  }
}

/** Scores of a flat WITHSCORES reply, without the one of `except`. */
const scores = (flat: string[], except?: string): number[] =>
  flat.flatMap((v, i) => (i % 2 === 0 && v !== except ? [Number(flat[i + 1])] : []))

/** One process only: for tests and local runs without Valkey (env refuses it in production). */
function memoryKeyStore(): KeyStore {
  const values = new Map<string, { value: string; expiresAt: number }>()
  const windows = new Map<string, { times: { at: number }[]; expiresAt: number }>()
  const live = <T extends { expiresAt: number }>(map: Map<string, T>, key: string): T | undefined => {
    const entry = map.get(key)
    if (entry && entry.expiresAt <= Date.now()) map.delete(key)
    return map.get(key)
  }
  const put = (key: string, value: string, ttlMs: number) => values.set(key, { value, expiresAt: Date.now() + ttlMs })
  return {
    get: async (key) => live(values, key)?.value ?? null,
    async set(key, value, ttlMs) {
      put(key, value, ttlMs)
    },
    async setIfAbsent(key, value, ttlMs) {
      if (live(values, key)) return false
      put(key, value, ttlMs)
      return true
    },
    async remove(...keys) {
      const existing = keys.filter((key) => live(values, key) || live(windows, key))
      for (const key of existing) {
        values.delete(key)
        windows.delete(key)
      }
      return existing.length
    },
    async increment(key, ttlMs) {
      const count = Number(live(values, key)?.value ?? 0) + 1
      put(key, String(count), ttlMs)
      return count
    },
    timesSince: async (key, since) => (live(windows, key)?.times ?? []).map((t) => t.at).filter((at) => at > since),
    async addTime(key, at, since, ttlMs) {
      const kept = (live(windows, key)?.times ?? []).filter((t) => t.at > since)
      const added = { at }
      windows.set(key, { times: [...kept, added], expiresAt: Date.now() + ttlMs })
      return {
        others: kept.map((t) => t.at),
        async undo() {
          const entry = live(windows, key)
          if (entry) entry.times = entry.times.filter((t) => t !== added)
        },
      }
    },
    async close() {},
  }
}

export const createKeyStore = (env: Pick<Env, 'KEY_STORE_BACKEND' | 'REDIS_URL'>): KeyStore =>
  env.KEY_STORE_BACKEND === 'memory' ? memoryKeyStore() : valkeyKeyStore(env.REDIS_URL)

export const KEY_STORE = Symbol('KEY_STORE')
