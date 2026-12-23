// Test env (dev-only values, no real secrets). Import first in any test that boots the app: AppModule parses env at boot.
// DB/Valkey clients connect lazily, so `pnpm test` needs no running infra.
// Host ports follow docker-compose.yml overrides (POSTGRES_PORT, VALKEY_PORT, MINIO_PORT).
const PG = `127.0.0.1:${process.env.POSTGRES_PORT ?? 5432}`
export const TEST_ENV = {
  NODE_ENV: 'test',
  DATABASE_URL: `postgres://liver_care_app:liver_care_app@${PG}/liver_care`,
  MIGRATION_DATABASE_URL: `postgres://liver_care_owner:liver_care_owner@${PG}/liver_care`,
  // `test:int` only: superuser from docker-compose that creates and drops one throwaway database per run.
  TEST_PG_BOOTSTRAP_URL: `postgres://liver_care:liver_care@${PG}/postgres`,
  REDIS_URL: `redis://:liver_care_dev@127.0.0.1:${process.env.VALKEY_PORT ?? 6379}`,
  JWT_ACCESS_SECRET: 'test-only-jwt-secret-0123456789abcdef',
  AES_KEY_CURRENT: Buffer.alloc(32, 7).toString('base64'),
  PHONE_HMAC_KEY: Buffer.alloc(32, 8).toString('base64'),
  TOKEN_HASH_PEPPER: Buffer.alloc(32, 9).toString('base64'),
  // Two host names for one MinIO: presigned URLs must carry the public one (M3.3a).
  S3_ENDPOINT: `http://127.0.0.1:${process.env.MINIO_PORT ?? 9000}`,
  S3_PUBLIC_ENDPOINT: `http://localhost:${process.env.MINIO_PORT ?? 9000}`,
  LOG_LEVEL: 'silent',
}
Object.assign(process.env, TEST_ENV)
