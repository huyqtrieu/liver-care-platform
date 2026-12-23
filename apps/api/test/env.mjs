// Test env (dev-only values, no real secrets). Import first in any test that boots the app: AppModule parses env at boot.
// DB/Valkey clients connect lazily, so `pnpm test` needs no running infra.
export const TEST_ENV = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgres://liver_care_app:liver_care_app@127.0.0.1:5432/liver_care',
  REDIS_URL: 'redis://:liver_care_dev@127.0.0.1:6379',
  JWT_ACCESS_SECRET: 'test-only-jwt-secret-0123456789abcdef',
  AES_KEY_CURRENT: Buffer.alloc(32, 7).toString('base64'),
  PHONE_HMAC_KEY: Buffer.alloc(32, 8).toString('base64'),
  TOKEN_HASH_PEPPER: Buffer.alloc(32, 9).toString('base64'),
}
Object.assign(process.env, TEST_ENV)
