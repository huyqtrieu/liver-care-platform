// Audit 2026-12-23: a rejected sheet never reaches the record; re-approving replaces, never adds; profile edits stay
// within the four FR-108 fields. Runs the mock API as the trust boundary the backend must mirror.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEMO_IDS } from './demoIds.ts'

/** Present, or the test fails here (instead of a non-null assertion). */
const must = <T>(v: T | undefined | null): T => {
  assert.ok(v)
  return v
}

let loaded: Promise<typeof import('./api.ts')> | undefined
const load = () =>
  (loaded ??= (async () => {
    const { registerHooks } = await import('node:module')
    registerHooks({ resolve: (s, c, next) => next(s.startsWith('./') && !/\.[cm]?[jt]s$/.test(s) ? `${s}.ts` : s, c) })
    const m = await import('./api.ts')
    m.setMockLatency(0)
    return m
  })())

test('a document rejected with purge cannot be approved from a stale screen', async () => {
  const { api } = await load()
  await api.demoLogin(DEMO_IDS.n1)
  await api.rejectDocument('doc5', 'Phiếu của người khác, không phải bệnh nhân này', { purge: true })
  await assert.rejects(api.approveDocument('doc5', [], '', { verified: true }), /từ chối/)
})

test('re-approving with a corrected value replaces the earlier point of that document', async () => {
  const { api } = await load()
  await api.demoLogin(DEMO_IDS.n1)
  const labs = must(must(await api.document('doc1')).extracted).labs
  await api.approveDocument('doc1', labs, '')
  const bili = must(labs.find((l) => l.key === 'bilirubin'))
  const corrected = labs.map((l) => (l.key === 'bilirubin' ? { ...l, value: bili.value + 1 } : l))
  await api.approveDocument('doc1', corrected, '')
  const points = must(must(await api.patient(DEMO_IDS.p1)).labs.bilirubin).filter((x) => x.docId === 'doc1')
  assert.deepEqual(
    points.map((x) => x.value),
    [bili.value + 1],
  )
})

test('updateProfile copies only address, insuranceNo, caregiver and emergencyContact', async () => {
  const { api } = await load()
  await api.demoLogin('u1')
  const before = must(await api.patient(DEMO_IDS.p1))
  const patch = { address: 'Địa chỉ tổng hợp mới', teamId: 'team-khac', diagnosis: 'Sửa trái phép' }
  await api.updateProfile(DEMO_IDS.p1, patch as unknown as { address: string })
  const after = must(await api.patient(DEMO_IDS.p1))
  assert.equal(after.address, 'Địa chỉ tổng hợp mới')
  assert.equal(after.teamId, before.teamId)
  assert.equal(after.diagnosis, before.diagnosis)
})
