import Redis from 'ioredis'

/** Valkey client for cache/counters (BullMQ opens its own connections). AUTH comes from REDIS_URL (env enforces it). */
export const REDIS = Symbol('REDIS')

// shortcut: lazyConnect defers the first connection to the first command; add a readiness probe with terminus.
export const createRedis = (url: string): Redis => new Redis(url, { lazyConnect: true })

export async function closeRedis(redis: Redis): Promise<void> {
  if (redis.status === 'ready') await redis.quit()
  else redis.disconnect()
}
