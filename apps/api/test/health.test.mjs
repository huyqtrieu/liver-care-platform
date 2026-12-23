// Smoke test: boots the compiled Nest app (no DB) on a random port and checks GET /health.
// Run via `pnpm --filter @liver-care/api test` (nest build, then Vitest against dist/ — Nest DI needs tsc decorator metadata).
import './env.mjs'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { AppModule } = require('../dist/app.module.js')
const { configureApp } = require('../dist/app.setup.js')

async function withApp(fn) {
  const app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  try {
    await fn(await app.getUrl())
  } finally {
    await app.close()
  }
}

test('GET /health returns status ok', () =>
  withApp(async (url) => {
    const res = await fetch(`${url}/health`)
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.status, 'ok')
    assert.equal(typeof body.uptime, 'number')
  }))

test('GET /v1/patients is denied by default with AUTH_REQUIRED envelope', () =>
  withApp(async (url) => {
    const res = await fetch(`${url}/v1/patients`)
    assert.equal(res.status, 401)
    const body = await res.json()
    assert.deepEqual(
      { statusCode: body.statusCode, code: body.code, error: body.error },
      { statusCode: 401, code: 'AUTH_REQUIRED', error: 'Unauthorized' },
    )
    assert.equal(typeof body.message, 'string')
  }))

test('unknown route returns 404 with NOT_FOUND envelope', () =>
  withApp(async (url) => {
    const res = await fetch(`${url}/no-such-route`)
    assert.equal(res.status, 404)
    const body = await res.json()
    assert.equal(body.statusCode, 404)
    assert.equal(body.code, 'NOT_FOUND')
    assert.equal(body.error, 'Not Found')
  }))

test('unhandled error returns 500 INTERNAL_ERROR without leaking the message', () => {
  const { HttpExceptionFilter } = require('../dist/common/http-exception.filter.js')
  const filter = new HttpExceptionFilter()
  filter.logger = { error() {} } // keep test output clean
  let status
  let body
  const res = {
    status(s) {
      status = s
      return this
    },
    json(b) {
      body = b
    },
  }
  const host = { switchToHttp: () => ({ getResponse: () => res }) }
  filter.catch(new Error('db password=hunter2'), host)
  assert.equal(status, 500)
  assert.deepEqual(body, {
    statusCode: 500,
    code: 'INTERNAL_ERROR',
    message: 'Internal server error',
    error: 'Internal Server Error',
  })
})

test('apps/api resolves @liver-care/core (CJS dist) — one source of clinical logic', () => {
  const core = require('@liver-care/core')
  for (const fn of ['can', 'triage', 'peld', 'meld3']) assert.equal(typeof core[fn], 'function', fn)
})

test('X-Request-ID: a well-formed client id is echoed, anything else gets a server UUID (NFR-060)', () =>
  withApp(async (url) => {
    const kept = await fetch(`${url}/health`, { headers: { 'x-request-id': 'bff-trace.42' } })
    assert.equal(kept.headers.get('x-request-id'), 'bff-trace.42')
    const replaced = await fetch(`${url}/v1/patients`, { headers: { 'x-request-id': 'bad id\u00e9' } })
    assert.match(replaced.headers.get('x-request-id') ?? '', /^[0-9a-f-]{36}$/)
  }))

test('request log serializers keep no URL, query or headers (NFR-060)', () => {
  const { loggerParams } = require('../dist/platform/logging.js')
  const { serializers } = loggerParams({ LOG_LEVEL: 'info' }).pinoHttp
  const req = { id: 'r1', method: 'GET', url: '/v1/patients/BN-123?q=nguyen', headers: { authorization: 'Bearer x' } }
  assert.deepEqual(serializers.req(req), { id: 'r1', method: 'GET' })
  const err = Object.assign(new Error('insert failed: params ($1) = BN-123'), { code: '23505' })
  assert.deepEqual(serializers.err({ raw: err, message: err.message }), { type: 'Error 23505' })
})

test('request completion objects keep req id, status and timing, plus the route pattern (NFR-060)', () => {
  const { pinoHttp } = require('../dist/platform/logging.js').loggerParams({ LOG_LEVEL: 'info' })
  const req = { route: { path: '/v1/patients/:id' } }
  const val = { req: { id: 'r1' }, res: { statusCode: 500 }, responseTime: 3 }
  const failure = Object.assign(new Error('failed'), { detail: 'Key (mrn)=(BN-123)' })
  const expected = { ...val, route: '/v1/patients/:id' }
  assert.deepEqual(pinoHttp.customErrorObject(req, {}, failure, val), expected)
  assert.deepEqual(pinoHttp.customSuccessObject(req, {}, val), expected)
})

test('fatal process errors log name + code only, then exit 1 (NFR-060)', () => {
  const script = `require('reflect-metadata')
    require('./dist/platform/logging.js').exitOnFatal()
    Promise.reject(Object.assign(new Error('insert failed: BN-123'), { code: '23505' }))`
  const run = spawnSync(process.execPath, ['-e', script], { cwd: new URL('..', import.meta.url), encoding: 'utf8' })
  const out = run.stdout + run.stderr
  assert.equal(run.status, 1)
  assert.match(out, /unhandledRejection: Error 23505/)
  assert.doesNotMatch(out, /BN-123/)
})
