// M5-L13: which reminders the phone keeps (D-31, FR-1203, NFR-019). Synthetic ids and times.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { planReminders, REMIND_BEFORE_MIN, reminderText } from './appointment-reminders.ts'

const NOW = Date.parse('2026-12-24T08:00:00Z')
const DAY = 86_400_000
const visit = (id: string, days: number, status: 'choXacNhan' | 'daXacNhan' | 'hoanTat' | 'huy' = 'daXacNhan') => ({
  id,
  at: new Date(NOW + days * DAY).toISOString(),
  status,
})
const plan = (appointments: ReturnType<typeof visit>[], scheduled: string[] = []) =>
  planReminders({ appointments, scheduled, now: NOW })
const idsOf = (appointments: ReturnType<typeof visit>[]) => plan(appointments).add.map((r) => r.id)

test('confirmed visits of every child, at the set time before; others get none', () => {
  const { add, cancel } = plan([
    visit('an', 3),
    visit('binh', 2),
    visit('cho', 3, 'choXacNhan'),
    visit('huy', 3, 'huy'),
  ])
  assert.deepEqual(
    add.map((r) => r.at),
    [2, 3].map((d) => NOW + d * DAY - REMIND_BEFORE_MIN * 60_000),
  )
  assert.ok(add[0].id.includes('binh') && add[1].id.includes('an'))
  assert.deepEqual(cancel, [])
})

test('nothing to do when the phone already has them', () => {
  const visits = [visit('an', 3)]
  assert.deepEqual(plan(visits, idsOf(visits)), { add: [], cancel: [] })
})

test('cancelled, moved or no longer reachable → the old one goes; a moved visit gets a new one', () => {
  const old = idsOf([visit('an', 3)])
  assert.deepEqual(plan([visit('an', 3, 'huy')], old), { add: [], cancel: old })
  const moved = plan([visit('an', 5)], old)
  assert.deepEqual(moved.cancel, old)
  assert.equal(moved.add.length, 1)
  // Link lost, or another account signed in: the visit is not in the list any more.
  assert.deepEqual(plan([], old).cancel, old)
})

test('the time to remind has passed → none, not one that fires at once', () => {
  assert.deepEqual(plan([visit('an', 0.5), visit('binh', 1)]).add, [])
})

test('notifications of other features stay; never more than the phone keeps', () => {
  assert.deepEqual(plan([], ['push.other']).cancel, [])
  assert.equal(plan(Array.from({ length: 80 }, (_, i) => visit(`a${i}`, 2 + i))).add.length, 50)
})

test('the text names nobody and nothing medical (NFR-019)', () => {
  assert.doesNotMatch(Object.values(reminderText).join(' '), /gan|ghép|bé|khám|xét nghiệm|video|bệnh/i)
})
