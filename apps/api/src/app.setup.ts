import { RequestMethod } from '@nestjs/common'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { Logger } from 'nestjs-pino'
import { ENV, type Env } from './platform/env'

/** HTTP setup shared by main.ts and tests (TL-12): JSON logger, `/v1` prefix (except `/health…`), CORS, shutdown hooks. */
export function configureApp<T extends NestExpressApplication>(app: T): T {
  app.useLogger(app.get(Logger))
  // M4-L7b: the LiveKit webhook signs the exact bytes (claim `sha256`), so its content type stays a raw Buffer.
  app.useBodyParser('raw', { type: 'application/webhook+json' })
  const env = app.get<Env>(ENV)
  app.setGlobalPrefix('v1', {
    exclude: ['health', 'health/alerts'].map((path) => ({ path, method: RequestMethod.GET })),
  })
  // CORS_ORIGIN: comma list of allowed origins; unset = no cross-origin access in production.
  const devDefault = env.NODE_ENV === 'production' ? '' : 'http://localhost:3100'
  const origins = (env.CORS_ORIGIN ?? devDefault)
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
  // `Date` exposed so the Expo web app can read server time for the video window (M4-L9, D-31).
  app.enableCors({ origin: origins.length > 0 ? origins : false, exposedHeaders: ['Date'] })
  app.enableShutdownHooks()
  return app
}
