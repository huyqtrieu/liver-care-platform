// Role split (ADR-017 G6): owner runs DDL; the runtime role gets DML through default privileges but no DDL.
import assert from 'node:assert/strict'
import pg from 'pg'
import { inject, test } from 'vitest'

const connect = async (url) => {
  const client = new pg.Client({ connectionString: url })
  await client.connect()
  return client
}

test('owner creates a table; liver_care_app can write and read it but cannot create tables', async () => {
  const owner = await connect(inject('migrationUrl'))
  const app = await connect(inject('databaseUrl'))
  try {
    await owner.query('CREATE TABLE it_role_probe (id int)')
    await app.query('INSERT INTO it_role_probe VALUES (1)')
    const { rows } = await app.query('SELECT id FROM it_role_probe')
    assert.deepEqual(rows, [{ id: 1 }])
    await assert.rejects(app.query('CREATE TABLE it_role_denied (id int)'), /permission denied/)
  } finally {
    await owner.query('DROP TABLE IF EXISTS it_role_probe')
    await Promise.all([owner.end(), app.end()])
  }
})
