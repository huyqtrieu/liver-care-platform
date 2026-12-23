// Vitest globalSetup for `test:int`: one throwaway database per run, same per-database grants as Docker init,
// migrated as the owner role, dropped at the end even when tests fail. Needs the compose Postgres (`pnpm infra:up`).
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'
import { TEST_ENV } from '../env.mjs'

const PER_DB_SQL = new URL('../../../../infra/postgres/init/02-database.sql', import.meta.url)

export const MIGRATIONS = fileURLToPath(new URL('../../drizzle', import.meta.url))

/** Applies apps/api/drizzle as the schema owner, as `pnpm db:migrate` does. */
export async function migrateAsOwner(url) {
  const pool = new pg.Pool({ connectionString: url, max: 1 })
  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder: MIGRATIONS })
  } finally {
    await pool.end()
  }
}

const withDb = (url, name) => {
  const u = new URL(url)
  u.pathname = `/${name}`
  return u.href
}

const run = async (url, sql) => {
  const client = new pg.Client({ connectionString: url })
  await client.connect()
  try {
    await client.query(sql)
  } finally {
    await client.end()
  }
}

export async function setup(project) {
  const name = `liver_care_it_${randomBytes(4).toString('hex')}`
  const drop = () => run(TEST_ENV.TEST_PG_BOOTSTRAP_URL, `DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
  await run(TEST_ENV.TEST_PG_BOOTSTRAP_URL, `CREATE DATABASE ${name}`)
  try {
    await run(withDb(TEST_ENV.TEST_PG_BOOTSTRAP_URL, name), readFileSync(PER_DB_SQL, 'utf8'))
    await migrateAsOwner(withDb(TEST_ENV.MIGRATION_DATABASE_URL, name))
  } catch (err) {
    await drop()
    throw err
  }
  project.provide('databaseUrl', withDb(TEST_ENV.DATABASE_URL, name))
  project.provide('migrationUrl', withDb(TEST_ENV.MIGRATION_DATABASE_URL, name))
  return drop
}
