// Domain event envelope (ADR-017) from @liver-care/contracts (dist — run `pnpm contracts:build` first).
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { defineEvent } = require('@liver-care/contracts/events');
const { z } = require('zod');

const alertRaised = defineEvent('alert.raised', 1, z.object({ alertId: z.string() }).strict());
const valid = {
  id: '0b7f3e5c-2a71-4f0e-9a3b-6c1d2e4f5a6b',
  type: 'alert.raised.v1',
  version: 1,
  occurredAt: '2026-12-22T08:00:00.000Z',
  aggregateId: 'a1',
  aggregateVersion: 1,
  patientId: 'p1',
  actor: { kind: 'system' },
  correlationId: 'req-1',
  payload: { alertId: 'a1' },
};

test('defineEvent parses a matching envelope', () => {
  assert.deepEqual(alertRaised.parse(valid), valid);
});

test('domain events are not exported from the client package root', () => {
  assert.equal(require('@liver-care/contracts').defineEvent, undefined);
});

test('defineEvent rejects wrong type, wrong version, missing aggregateVersion and extra payload fields', () => {
  const { aggregateVersion, ...noAggVersion } = valid;
  assert.equal(alertRaised.safeParse(noAggVersion).success, false);
  assert.equal(alertRaised.safeParse({ ...valid, type: 'alert.raised.v2' }).success, false);
  assert.equal(alertRaised.safeParse({ ...valid, version: 2 }).success, false);
  assert.equal(alertRaised.safeParse({ ...valid, payload: { alertId: 'a1', temp: 39.5 } }).success, false);
});

test('defineEvent refuses a malformed event name', () => {
  assert.throws(() => defineEvent('AlertRaised', 1, z.object({})), /Invalid event type/);
  assert.throws(() => defineEvent('alert', 1, z.object({})), /Invalid event type/);
});
