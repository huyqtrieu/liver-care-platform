import { existsSync } from 'node:fs'
import { runMigrations } from 'bullmq'
import { Client } from 'pg'
import { describeError } from './logging'
import { QUEUE_PG_SCHEMA } from './queue'

const IDENT = /^[a-z_][a-z0-9_]{0,62}$/

/**
 * Prepares BullMQ's PostgreSQL backend ahead of a switch (DEPLOYMENT runbook #4, step 1): runs BullMQ's own
 * migrations as the schema owner, then lets the runtime role use them. Idempotent; run before any incident.
 */
export async function migrateQueueSchema(
  client: Client,
  schema = QUEUE_PG_SCHEMA,
  appRole = 'liver_care_app',
): Promise<void> {
  if (!IDENT.test(schema) || !IDENT.test(appRole)) throw new Error('Invalid schema or role name')
  await runMigrations(client, schema)
  // Identifiers checked above; GRANT takes no bind parameters.
  await client.query(`
    GRANT USAGE ON SCHEMA "${schema}" TO "${appRole}";
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA "${schema}" TO "${appRole}";
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA "${schema}" TO "${appRole}";
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA "${schema}" TO "${appRole}";
  `)
}

// `pnpm --filter @liver-care/api ops:queue-migrate` (after `build`), with MIGRATION_DATABASE_URL (owner role).
if (require.main === module) {
  if (existsSync('.env')) process.loadEnvFile('.env')
  const url = process.env.MIGRATION_DATABASE_URL
  if (!url) {
    console.error('MIGRATION_DATABASE_URL is required (schema owner role)')
    process.exit(2)
  }
  const client = new Client({ connectionString: url })
  client
    .connect()
    .then(() => migrateQueueSchema(client))
    .then(() => console.log(JSON.stringify({ queueSchema: QUEUE_PG_SCHEMA, migrated: true })))
    .catch((err: unknown) => {
      console.error(`queue-migrate failed: ${describeError(err)}`)
      process.exitCode = 1
    })
    .finally(() => client.end())
}
