// M3.12 (FR-1103, SRS 4.1c, HZ-62): every scan and AI state has its label, tone and allowed actions.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { documentStatus } from './documentStatus.ts'

const SCANS = ['pending', 'clean', 'infected', 'failed'] as const
const AIS = ['none', 'reading', 'extracted', 'approved', 'rejected', 'failed'] as const

test('view only when clean, rescan only when the scan failed', () => {
  for (const scanStatus of SCANS)
    for (const ai of AIS) {
      const s = documentStatus({ scanStatus, ai })
      assert.equal(s.canView, scanStatus === 'clean', `${scanStatus}/${ai}`)
      assert.equal(s.canRescan, scanStatus === 'failed', `${scanStatus}/${ai}`)
    }
})

test('scan states say what happened to the file', () => {
  assert.deepEqual(documentStatus({ scanStatus: 'pending', ai: 'none' }), {
    label: 'Đang quét virus',
    tone: 'neutral',
    canView: false,
    canRescan: false,
    manualEntry: false,
    busy: true,
  })
  const infected = documentStatus({ scanStatus: 'infected', ai: 'none' })
  assert.equal(infected.tone, 'danger')
  assert.match(infected.label, /nhiễm virus.*đã xóa/)
  assert.equal(infected.busy, false)
  const failed = documentStatus({ scanStatus: 'failed', ai: 'none' })
  assert.equal(failed.tone, 'warn')
  assert.match(failed.label, /quét lại/)
})

test('each AI state on a clean file has its own Vietnamese label', () => {
  const labels = AIS.map((ai) => documentStatus({ scanStatus: 'clean', ai }).label)
  assert.equal(new Set(labels).size, AIS.length)
  assert.equal(documentStatus({ scanStatus: 'clean', ai: 'approved' }).tone, 'ok')
  assert.equal(documentStatus({ scanStatus: 'clean', ai: 'extracted' }).tone, 'warn')
})

test('HZ-62: AI failure points to manual entry; only pending scan and AI reading keep the screen polling', () => {
  const failed = documentStatus({ scanStatus: 'clean', ai: 'failed' })
  assert.equal(failed.manualEntry, true)
  assert.match(failed.label, /nhập tay/)
  for (const scanStatus of SCANS)
    for (const ai of AIS) {
      const s = documentStatus({ scanStatus, ai })
      assert.equal(s.manualEntry, scanStatus === 'clean' && ai === 'failed')
      assert.equal(s.busy, scanStatus === 'pending' || (scanStatus === 'clean' && ai === 'reading'))
    }
})
