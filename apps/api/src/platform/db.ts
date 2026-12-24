import { Logger } from '@nestjs/common'
import { sql } from 'drizzle-orm'
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool, type PoolConfig } from 'pg'
import { describeError } from './logging'

/** Drizzle handle (ADR-017: shared infra, not a module). Tables come with the module schemas (T4a+). */
export type Db = NodePgDatabase & { $client: Pool }
/** The handle a `db.transaction` callback gets. */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
export const DB = Symbol('DB')

// shortcut: the pool connects on first query, so boot does not check DB reachability; add a readiness probe with terminus.
// casing must match drizzle.config.ts: schemas are camelCase, columns snake_case.
export function createDb(url: string, more: PoolConfig = {}): Db {
  // Without a timeout a request waits for ever when every connection is taken. 5 s is a proposal, check it at M7 load.
  const client = new Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 5000, ...more })
  // A connection the server ends is an `error` event, and one nobody listens to ends the process. The query that needed
  // the connection fails by itself; the pool opens a new one (M5-R3, HZ-52).
  const lost = (err: unknown) => new Logger('db').error(`connection lost: ${describeError(err)}`)
  client.on('error', lost)
  client.on('connect', (c) => c.on('error', lost))
  return drizzle({ client, casing: 'snake_case' })
}

/**
 * First in a transaction whose locks others skip (`SKIP LOCKED`): when its machine dies PostgreSQL keeps the rows locked
 * until TCP gives up, so another worker would pass over a danger alert in silence (M5-R3, HZ-52). Only here, never for
 * the whole connection: a virus scan holds its transaction longer. 60 s is a proposal, check it at M7 load.
 */
export const releaseWhenIdle = (tx: Tx, ms = 60_000) =>
  tx.execute(sql`select set_config('idle_in_transaction_session_timeout', ${String(ms)}, true)`)
