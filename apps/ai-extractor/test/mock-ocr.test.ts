// M1-L14 (S1): MockOcrAdapter output matches the contracts schema (FR-403, ADR-015); the app stays standalone.
// Runs on Node type stripping: `node --test test/*.test.ts` (build @liver-care/contracts first).
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { docKindSchema, extractedLabSchema, extractionResultSchema } from '@liver-care/contracts'
import { MOCK_ADAPTER_VERSION, mockOcrAdapter } from '../src/mock-ocr.adapter.ts'

const APP = join(import.meta.dirname, '..')
const REPO = join(APP, '../..')
const PDF = { bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]), mimeType: 'application/pdf' }

test('lab sheet: every value parses, keeps its printed unit and verbatim source text', async () => {
  const { labs } = extractionResultSchema.parse(await mockOcrAdapter.extract(PDF, 'xetNghiem'))
  assert.ok(labs.length > 0)
  for (const lab of labs) {
    assert.ok(lab.sourceText.length > 0)
    if (lab.unit) assert.ok(lab.sourceText.includes(lab.unit), `${lab.key}: unit not as printed`)
    if (lab.value !== null) assert.ok(lab.sourceText.includes(String(lab.value)), `${lab.key}: value not as printed`)
  }
  const alt = labs.find((l) => l.key === 'alt')
  assert.equal(alt?.value, null, 'an unreadable number stays null, never guessed (FR-403)')
  assert.equal(labs.find((l) => l.key === 'hbsag')?.text, 'Âm tính')
  for (const lab of labs) if (lab.ref) assert.ok(lab.sourceText.includes(lab.ref), `${lab.key}: ref not as printed`)
})

test('every FR-402 field is emitted, with the adapter version (NFR-071)', async () => {
  const lab = extractionResultSchema.parse(await mockOcrAdapter.extract(PDF, 'xetNghiem'))
  assert.equal(lab.adapterVersion, MOCK_ADAPTER_VERSION)
  for (const k of ['identity', 'sheetDate', 'quality'] as const) assert.notEqual(lab[k], null, k)
  for (const k of ['ref', 'flag', 'page'] as const)
    assert.ok(
      lab.labs.some((l) => l[k] !== null),
      k,
    )
  const other = extractionResultSchema.parse(await mockOcrAdapter.extract(PDF, 'sieuAm'))
  assert.ok(other.findings)
  assert.equal(other.adapterVersion, MOCK_ADAPTER_VERSION)
})

test('non-lab kinds return no labs; every DocKind is accepted', async () => {
  for (const kind of docKindSchema.options.filter((k) => k !== 'xetNghiem'))
    assert.deepEqual((await mockOcrAdapter.extract(PDF, kind)).labs, [])
})

test('the schema has no room for a diagnosis or any other extra field (FR-403)', () => {
  const lab = { key: 'alt', value: 40, text: null, unit: 'U/L', sourceText: 'ALT 40 U/L', confidence: 0.9 }
  assert.ok(extractedLabSchema.safeParse(lab).success)
  assert.ok(!extractedLabSchema.safeParse({ ...lab, diagnosis: 'viêm gan' }).success)
  assert.ok(!extractionResultSchema.safeParse({ labs: [], diagnosis: 'viêm gan' }).success)
  assert.ok(!extractedLabSchema.safeParse({ ...lab, confidence: 1.2 }).success)
  assert.ok(!extractedLabSchema.safeParse({ ...lab, sourceText: '' }).success)
})

test('the mock never touches the network', async (t) => {
  t.mock.method(globalThis, 'fetch', () => {
    throw new Error('network call')
  })
  await mockOcrAdapter.extract(PDF, 'xetNghiem')
  // server.ts listens on node:http (M3.6); the adapter and its port must not open any connection.
  const sources = ['mock-ocr.adapter.ts', 'ocr-provider.ts'].map((f) => readFileSync(join(APP, 'src', f), 'utf8'))
  assert.ok(sources.every((s) => !/node:(http|https|net|dgram)|\bfetch\(/.test(s)))
})

test('standalone (ADR-015): depends only on contracts, and nothing in the workspace depends on it', () => {
  const pkg = JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8'))
  assert.deepEqual(Object.keys(pkg.dependencies).sort(), ['@liver-care/contracts', 'zod'])
  for (const dir of ['apps', 'packages'])
    for (const name of readdirSync(join(REPO, dir))) {
      if (dir === 'apps' && name === 'ai-extractor') continue
      const manifest = join(REPO, dir, name, 'package.json')
      let text: string
      try {
        text = readFileSync(manifest, 'utf8')
      } catch {
        continue
      }
      assert.ok(!text.includes('@liver-care/ai-extractor'), `${dir}/${name} depends on ai-extractor`)
    }
  for (const f of readdirSync(join(APP, 'src')))
    for (const [, spec] of readFileSync(join(APP, 'src', f), 'utf8').matchAll(/from '([^']+)'/g))
      assert.ok(/^(\.\/|node:|@liver-care\/contracts$|zod$)/.test(spec), `${f} imports ${spec}`)
})
