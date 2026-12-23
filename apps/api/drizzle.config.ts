import { existsSync } from 'node:fs'
import { defineConfig } from 'drizzle-kit'

// Migrations run as the schema owner (MIGRATION_DATABASE_URL, G6); the app connects as liver_care_app (DATABASE_URL).
if (existsSync('.env')) process.loadEnvFile('.env')

export default defineConfig({
  dialect: 'postgresql',
  // Module-owned tables (ADR-017 §7) plus platform tables (outbox, M1-L11); the platform file may not exist yet.
  schema: './src/{modules/*,platform}/schema.ts',
  out: './drizzle',
  casing: 'snake_case',
  dbCredentials: { url: process.env.MIGRATION_DATABASE_URL ?? '' },
})
