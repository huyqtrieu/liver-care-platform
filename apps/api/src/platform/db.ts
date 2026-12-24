import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'

/** Drizzle handle (ADR-017: shared infra, not a module). Tables come with the module schemas (T4a+). */
export type Db = NodePgDatabase & { $client: Pool }
/** The handle a `db.transaction` callback gets. */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
export const DB = Symbol('DB')

// shortcut: the pool connects on first query, so boot does not check DB reachability; add a readiness probe with terminus.
// casing must match drizzle.config.ts: schemas are camelCase, columns snake_case.
export const createDb = (url: string): Db =>
  drizzle({
    // Without a timeout a request waits for ever when every connection is taken. 5 s is a proposal, check it at M7 load.
    client: new Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 5000 }),
    casing: 'snake_case',
  })
