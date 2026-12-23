// M2-L17 (GAP-05, HZ-59): the consent gate asks per record and never blocks emergency help or a symptom report.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CONSENT_FREE_PATHS, consentGate, consentPolicy } from './consent-gate.ts'

test('nothing pending → open; a record still pending → ask, that record first', () => {
  assert.deepEqual(consentGate({ pending: [] }), { kind: 'open' })
  assert.deepEqual(consentGate({ pending: ['a', 'b'] }), { kind: 'ask', queue: ['a', 'b'] })
  assert.deepEqual(consentGate({ pending: ['a', 'b'], selectedId: 'b' }), { kind: 'ask', queue: ['b', 'a'] })
})

test('emergency screen and symptom report stay open for a record with no consent yet', () => {
  for (const path of [...CONSENT_FREE_PATHS, '/patient/symptoms/new'])
    assert.deepEqual(consentGate({ pending: ['a'], selectedId: 'a', path }), { kind: 'open' }, path)
  assert.equal(consentGate({ pending: ['a'], selectedId: 'a', path: '/patient/record' }).kind, 'ask')
})

test('one record failing or waiting never blocks a record already consented', () => {
  assert.deepEqual(consentGate({ pending: ['b'], selectedId: 'a', path: '/patient' }), { kind: 'open' })
})

test('an interrupted loop resumes with what is left (state comes from the server, not the screen)', () => {
  const before = consentGate({ pending: ['a', 'b', 'c'] })
  assert.deepEqual(before, { kind: 'ask', queue: ['a', 'b', 'c'] })
  // "a" was saved, then the app closed: the next start asks only b and c.
  assert.deepEqual(consentGate({ pending: ['b', 'c'] }), { kind: 'ask', queue: ['b', 'c'] })
})

test('child opinion age comes from the config (prototype value 84 months, not approved)', () => {
  assert.equal(consentPolicy.childOpinionMinMonths, 84)
})
