// Smoke test: boots the compiled Nest app (no DB) on a random port and checks GET /health.
// Run via `pnpm --filter @liver-care/api test` (nest build, then Vitest against dist/ — Nest DI needs tsc decorator metadata).
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('reflect-metadata');
const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('../dist/app.module.js');

test('GET /health returns status ok', async () => {
  const app = await NestFactory.create(AppModule, { logger: false });
  await app.listen(0, '127.0.0.1');
  try {
    const res = await fetch(`${await app.getUrl()}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(typeof body.uptime, 'number');
  } finally {
    await app.close();
  }
});

async function withApp(fn) {
  const app = await NestFactory.create(AppModule, { logger: false });
  await app.listen(0, '127.0.0.1');
  try {
    await fn(await app.getUrl());
  } finally {
    await app.close();
  }
}

test('GET /patients is denied by default with AUTH_REQUIRED envelope', () =>
  withApp(async (url) => {
    const res = await fetch(`${url}/patients`);
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.deepEqual(
      { statusCode: body.statusCode, code: body.code, error: body.error },
      { statusCode: 401, code: 'AUTH_REQUIRED', error: 'Unauthorized' },
    );
    assert.equal(typeof body.message, 'string');
  }));

test('unknown route returns 404 with NOT_FOUND envelope', () =>
  withApp(async (url) => {
    const res = await fetch(`${url}/no-such-route`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.statusCode, 404);
    assert.equal(body.code, 'NOT_FOUND');
    assert.equal(body.error, 'Not Found');
  }));

test('unhandled error returns 500 INTERNAL_ERROR without leaking the message', () => {
  const { HttpExceptionFilter } = require('../dist/common/http-exception.filter.js');
  const filter = new HttpExceptionFilter();
  filter.logger = { error() {} }; // keep test output clean
  let status;
  let body;
  const res = { status(s) { status = s; return this; }, json(b) { body = b; } };
  const host = { switchToHttp: () => ({ getResponse: () => res }) };
  filter.catch(new Error('db password=hunter2'), host);
  assert.equal(status, 500);
  assert.deepEqual(body, {
    statusCode: 500,
    code: 'INTERNAL_ERROR',
    message: 'Internal server error',
    error: 'Internal Server Error',
  });
});

test('apps/api resolves @liver-care/core (CJS dist) — one source of clinical logic', () => {
  const core = require('@liver-care/core');
  for (const fn of ['can', 'triage', 'peld', 'meld3']) assert.equal(typeof core[fn], 'function', fn);
});
