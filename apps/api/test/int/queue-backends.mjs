// Both BullMQ backends for integration tests (ADR-008): Valkey under a per-run key prefix, and BullMQ's PostgreSQL
// backend in the throwaway test DB (schema migrated as the owner role, used by liver_care_app like in production).

import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import pg from 'pg'
import { inject } from 'vitest'
import { TEST_ENV } from '../env.mjs'

const require = createRequire(import.meta.url)
const IORedis = require('ioredis')
const { migrateQueueSchema } = require('../../dist/platform/queue-migrate.js')

export const BACKENDS = ['valkey', 'postgres']

export async function queueBackends() {
  const owner = new pg.Client({ connectionString: inject('migrationUrl') })
  await owner.connect()
  try {
    await migrateQueueSchema(owner)
  } finally {
    await owner.end()
  }
  const redis = new IORedis(TEST_ENV.REDIS_URL, { maxRetriesPerRequest: null })
  return {
    valkey: { kind: 'valkey', redis, prefix: `bull-test-${randomUUID().slice(0, 8)}` },
    postgres: { kind: 'postgres', connectionString: inject('databaseUrl'), schema: 'bullmq' },
    close: () => redis.quit(),
  }
}
