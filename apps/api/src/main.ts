import 'reflect-metadata'
import { existsSync } from 'node:fs'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'
import { configureApp } from './app.setup'
import { ENV, type Env } from './platform/env'
import { exitOnFatal } from './platform/logging'

async function bootstrap(): Promise<void> {
  // Local dev reads apps/api/.env (copy from .env.example); deployed envs inject real variables.
  if (existsSync('.env')) process.loadEnvFile('.env')
  const app = configureApp(await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true }))
  exitOnFatal()
  await app.listen(app.get<Env>(ENV).PORT)
}

void bootstrap()
