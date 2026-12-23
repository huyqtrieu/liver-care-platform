// GAP-18 (M2-L4): demo shortcuts never reach a production build, except a Vercel preview.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { demoBuildError, mobileDemoBuildError } from './demo-guard.ts'

test('production + NEXT_PUBLIC_DEMO=1 → error', () => {
  assert.match(demoBuildError({ NODE_ENV: 'production', NEXT_PUBLIC_DEMO: '1' }) ?? '', /GAP-18/)
  assert.ok(demoBuildError({ NODE_ENV: 'production', NEXT_PUBLIC_DEMO: '1', VERCEL_ENV: 'production' }))
})

test('production without the demo flag, or with another value → allowed', () => {
  assert.equal(demoBuildError({ NODE_ENV: 'production' }), undefined)
  assert.equal(demoBuildError({ NODE_ENV: 'production', NEXT_PUBLIC_DEMO: '' }), undefined)
  assert.equal(demoBuildError({ NODE_ENV: 'production', NEXT_PUBLIC_DEMO: '0' }), undefined)
})

test('development or test with the demo flag → allowed', () => {
  assert.equal(demoBuildError({ NODE_ENV: 'development', NEXT_PUBLIC_DEMO: '1' }), undefined)
  assert.equal(demoBuildError({ NODE_ENV: 'test', NEXT_PUBLIC_DEMO: '1' }), undefined)
})

test('Vercel preview may show the demo in a production build', () => {
  assert.equal(demoBuildError({ NODE_ENV: 'production', NEXT_PUBLIC_DEMO: '1', VERCEL_ENV: 'preview' }), undefined)
})

test('mobile: EXPO_PUBLIC_DEMO=1 fails a production build; dev builds and builds without the flag pass', () => {
  assert.match(mobileDemoBuildError({ EXPO_PUBLIC_DEMO: '1', NODE_ENV: 'production' }) ?? '', /GAP-18/)
  assert.equal(mobileDemoBuildError({ EXPO_PUBLIC_DEMO: '1', NODE_ENV: 'development' }), undefined)
  assert.equal(mobileDemoBuildError({ NODE_ENV: 'production' }), undefined)
})
