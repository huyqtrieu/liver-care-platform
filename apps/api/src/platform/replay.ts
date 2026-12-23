import { existsSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { and, gte, isNotNull, isNull, lte } from 'drizzle-orm'
import { z } from 'zod'
import { createDb, type Db } from './db'
import { parseEnv } from './env'
import { describeError } from './logging'
import { outbox } from './schema'

/**
 * Re-publishes outbox events created in [from, to] (RA-03, DEPLOYMENT runbook #5): clears publishedAt so the relay
 * sends them again. Safe because consumers skip events already in processed_events. Quarantined and still pending
 * rows are left alone. Returns how many rows were re-armed.
 */
export async function replay(db: Db, from: Date, to: Date): Promise<number> {
  const rows = await db
    .update(outbox)
    .set({ publishedAt: null })
    .where(
      and(
        gte(outbox.createdAt, from),
        lte(outbox.createdAt, to),
        isNotNull(outbox.publishedAt),
        isNull(outbox.quarantinedAt),
      ),
    )
    .returning({ id: outbox.id })
  return rows.length
}

// `pnpm --filter @liver-care/api ops:replay --from <ISO> --to <ISO>` (after `build`); prints a count, never payloads.
if (require.main === module) {
  if (existsSync('.env')) process.loadEnvFile('.env')
  const { values } = parseArgs({ options: { from: { type: 'string' }, to: { type: 'string' } } })
  const args = z
    .object({ from: z.iso.datetime({ offset: true }), to: z.iso.datetime({ offset: true }) })
    .safeParse(values)
  if (!args.success) {
    console.error('usage: ops:replay --from <ISO 8601> --to <ISO 8601>')
    process.exit(2)
  }
  const window = args.data
  const db = createDb(parseEnv(process.env).DATABASE_URL)
  replay(db, new Date(window.from), new Date(window.to))
    .then((n) => console.log(JSON.stringify({ replayed: n, from: window.from, to: window.to })))
    .catch((err: unknown) => {
      console.error(`replay failed: ${describeError(err)}`)
      process.exitCode = 1
    })
    .finally(() => db.$client.end())
}
