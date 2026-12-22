import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common'
import type Redis from 'ioredis'
import { createDb, DB, type Db } from './db'
import { ENV, type Env, parseEnv } from './env'
import { closeRedis, createRedis, REDIS } from './redis'

/** Shared infra for every module: validated env, Drizzle handle, Valkey client. Bad env throws at boot (ARC-09). */
@Global()
@Module({
  providers: [
    { provide: ENV, useFactory: () => parseEnv(process.env) },
    { provide: DB, inject: [ENV], useFactory: (env: Env) => createDb(env.DATABASE_URL) },
    { provide: REDIS, inject: [ENV], useFactory: (env: Env) => createRedis(env.REDIS_URL) },
  ],
  exports: [ENV, DB, REDIS],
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
