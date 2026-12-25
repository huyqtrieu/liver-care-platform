import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common'
import { LoggerModule } from 'nestjs-pino'
import { AUDIT, createAudit } from './audit'
import { createClamd, VIRUS_SCANNER } from './clamd'
import { FIELD_CRYPTO, fieldCrypto } from './crypto'
import { createDb, DB, type Db } from './db'
import { ENV, type Env, parseEnv } from './env'
import { createKeyStore, KEY_STORE, type KeyStore } from './key-store'
import { loggerParams } from './logging'
import { createMessages, MESSAGE_SENDER } from './messages'
import { createPush, PUSH_SENDER } from './push'
import { createStorage, STORAGE, type Storage } from './storage'
import { createVideo, VIDEO } from './video'

/** Shared infra for every module: validated env, Drizzle handle, key store, field crypto, audit writer, object storage, virus scanner, video platform, JSON logger. Bad env throws at boot (ARC-09). */
@Global()
@Module({
  imports: [LoggerModule.forRootAsync({ inject: [ENV], useFactory: loggerParams })],
  providers: [
    { provide: ENV, useFactory: () => parseEnv(process.env) },
    { provide: DB, inject: [ENV], useFactory: (env: Env) => createDb(env.DATABASE_URL) },
    { provide: KEY_STORE, inject: [ENV], useFactory: (env: Env) => createKeyStore(env) },
    { provide: FIELD_CRYPTO, inject: [ENV], useFactory: (env: Env) => fieldCrypto(env) },
    { provide: AUDIT, inject: [DB], useFactory: (db: Db) => createAudit(db) },
    { provide: MESSAGE_SENDER, inject: [ENV], useFactory: (env: Env) => createMessages(env) },
    { provide: PUSH_SENDER, inject: [ENV], useFactory: (env: Env) => createPush(env) },
    { provide: STORAGE, inject: [ENV], useFactory: (env: Env) => createStorage(env) },
    { provide: VIRUS_SCANNER, inject: [ENV], useFactory: (env: Env) => createClamd(env) },
    { provide: VIDEO, inject: [ENV], useFactory: (env: Env) => createVideo(env) },
  ],
  exports: [ENV, DB, KEY_STORE, FIELD_CRYPTO, AUDIT, MESSAGE_SENDER, PUSH_SENDER, STORAGE, VIRUS_SCANNER, VIDEO],
})
export class PlatformModule implements OnApplicationShutdown {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(KEY_STORE) private readonly store: KeyStore,
    @Inject(STORAGE) private readonly storage: Storage,
  ) {}

  async onApplicationShutdown(): Promise<void> {
    this.storage.destroy()
    await Promise.all([this.db.$client.end(), this.store.close()])
  }
}
