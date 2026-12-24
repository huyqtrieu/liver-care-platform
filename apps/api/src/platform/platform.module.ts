import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common'
import type Redis from 'ioredis'
import { LoggerModule } from 'nestjs-pino'
import { AUDIT, createAudit } from './audit'
import { createClamd, VIRUS_SCANNER } from './clamd'
import { FIELD_CRYPTO, fieldCrypto } from './crypto'
import { createDb, DB, type Db } from './db'
import { ENV, type Env, parseEnv } from './env'
import { loggerParams } from './logging'
import { createPush, PUSH_SENDER } from './push'
import { closeRedis, createRedis, REDIS } from './redis'
import { createSms, SMS_SENDER } from './sms'
import { createStorage, STORAGE, type Storage } from './storage'

/** Shared infra for every module: validated env, Drizzle handle, Valkey client, field crypto, audit writer, object storage, virus scanner, JSON logger. Bad env throws at boot (ARC-09). */
@Global()
@Module({
  imports: [LoggerModule.forRootAsync({ inject: [ENV], useFactory: loggerParams })],
  providers: [
    { provide: ENV, useFactory: () => parseEnv(process.env) },
    { provide: DB, inject: [ENV], useFactory: (env: Env) => createDb(env.DATABASE_URL) },
    { provide: REDIS, inject: [ENV], useFactory: (env: Env) => createRedis(env.REDIS_URL) },
    { provide: FIELD_CRYPTO, inject: [ENV], useFactory: (env: Env) => fieldCrypto(env) },
    { provide: AUDIT, inject: [DB], useFactory: (db: Db) => createAudit(db) },
    { provide: SMS_SENDER, inject: [ENV], useFactory: (env: Env) => createSms(env) },
    { provide: PUSH_SENDER, inject: [ENV], useFactory: (env: Env) => createPush(env) },
    { provide: STORAGE, inject: [ENV], useFactory: (env: Env) => createStorage(env) },
    { provide: VIRUS_SCANNER, inject: [ENV], useFactory: (env: Env) => createClamd(env) },
  ],
  exports: [ENV, DB, REDIS, FIELD_CRYPTO, AUDIT, SMS_SENDER, PUSH_SENDER, STORAGE, VIRUS_SCANNER],
})
export class PlatformModule implements OnApplicationShutdown {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(STORAGE) private readonly storage: Storage,
  ) {}

  async onApplicationShutdown(): Promise<void> {
    this.storage.destroy()
    await Promise.all([this.db.$client.end(), closeRedis(this.redis)])
  }
}
