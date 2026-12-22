import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule)
  // CORS_ORIGIN: comma list of allowed origins; unset = no cross-origin access in production.
  const devDefault = process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3100'
  const origins = (process.env.CORS_ORIGIN ?? devDefault)
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
  app.enableCors({ origin: origins.length > 0 ? origins : false })
  app.enableShutdownHooks()
  await app.listen(process.env.PORT ?? 3200)
}

void bootstrap()
