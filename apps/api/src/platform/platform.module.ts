import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common'
import type Redis from 'ioredis'
import { FIELD_CRYPTO, fieldCrypto } from './crypto'
import { createDb, DB, type Db } from './db'
import { ENV, type Env, parseEnv } from './env'
import { closeRedis, createRedis, REDIS } from './redis'

/** Shared infra for every module: validated env, Drizzle handle, Valkey client, field crypto. Bad env throws at boot (ARC-09). */
@Global()
@Module({
  providers: [
    { provide: ENV, useFactory: () => parseEnv(process.env) },
    { provide: DB, inject: [ENV], useFactory: (env: Env) => createDb(env.DATABASE_URL) },
    { provide: REDIS, inject: [ENV], useFactory: (env: Env) => createRedis(env.REDIS_URL) },
    { provide: FIELD_CRYPTO, inject: [ENV], useFactory: (env: Env) => fieldCrypto(env) },
  ],
  exports: [ENV, DB, REDIS, FIELD_CRYPTO],
})
export class PlatformModule implements OnApplicationShutdown {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  async onApplicationShutdown(): Promise<void> {
    await Promise.all([this.db.$client.end(), closeRedis(this.redis)])
  }
}
