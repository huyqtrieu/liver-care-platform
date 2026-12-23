// M4-L2: SRS 4.1a appointment state machine — every from × to × role, plus time edges (HZ-66).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { grants } from './access.ts'
import {
  type AppointmentStatusValue,
  allowedTransitions,
  appointmentTransition,
  type TransitionInput,
} from './appointment-status.ts'

const AT = Date.parse('2027-01-05T02:00:00.000Z')
const BEFORE = AT - 3_600_000
const AFTER = AT + 60_000
const FROMS: (AppointmentStatusValue | null)[] = [null, 'choXacNhan', 'daXacNhan', 'hoanTat', 'huy']
const TOS: AppointmentStatusValue[] = ['choXacNhan', 'daXacNhan', 'hoanTat', 'huy']
const ACTORS = {
  booker: { perms: grants.caregiver, isBooker: true },
  otherCaregiver: { perms: grants.caregiver, isBooker: false },
  nurse: { perms: grants.nurse, isBooker: false },
  doctor: { perms: grants.doctor, isBooker: false },
  head: { perms: grants.head, isBooker: false },
  admin: { perms: grants.admin, isBooker: false },
} as const

// Expected, written from SRS 4.1a; checked well before and after the appointment time with a reason.
const ALLOWED: Record<keyof typeof ACTORS, string[]> = {
  booker: ['null>choXacNhan', 'choXacNhan>huy', 'daXacNhan>huy@before'],
  otherCaregiver: ['null>choXacNhan', 'daXacNhan>huy@before'],
  nurse: ['null>choXacNhan', 'choXacNhan>daXacNhan', 'choXacNhan>huy', 'daXacNhan>huy', 'daXacNhan>hoanTat@after'],
  doctor: ['null>choXacNhan', 'choXacNhan>daXacNhan', 'choXacNhan>huy', 'daXacNhan>huy', 'daXacNhan>hoanTat@after'],
  head: ['null>choXacNhan', 'choXacNhan>daXacNhan', 'choXacNhan>huy', 'daXacNhan>huy', 'daXacNhan>hoanTat@after'],
  admin: [],
}

const run = (actor: keyof typeof ACTORS, rest: Partial<TransitionInput> & Pick<TransitionInput, 'from' | 'to'>) =>
  appointmentTransition({ ...ACTORS[actor], at: AT, now: BEFORE, reason: 'Trùng lịch', ...rest })

test('full matrix: from × to × role, before and after the appointment time', () => {
  for (const actor of Object.keys(ACTORS) as (keyof typeof ACTORS)[]) {
    for (const from of FROMS) {
      for (const to of TOS) {
        for (const [when, now] of [
          ['before', BEFORE],
          ['after', AFTER],
        ] as const) {
          const key = `${from}>${to}`
          const want = ALLOWED[actor].some((a) => a === key || a === `${key}@${when}`)
          assert.equal(run(actor, { from, to, now }).ok, want, `${actor} ${key} ${when}`)
        }
      }
    }
  }
})

test('terminal states refuse every transition as notAllowed, whatever the role', () => {
  for (const from of ['hoanTat', 'huy'] as const) {
    for (const to of TOS) assert.deepEqual(run('doctor', { from, to }), { ok: false, denial: 'notAllowed' })
  }
})

test('daXacNhan → hoanTat: refused 1 s before the time, allowed exactly at it', () => {
  assert.deepEqual(run('doctor', { from: 'daXacNhan', to: 'hoanTat', now: AT - 1000 }), {
    ok: false,
    denial: 'beforeAppointment',
  })
  assert.ok(run('doctor', { from: 'daXacNhan', to: 'hoanTat', now: AT }).ok)
})

test('staff cancel without a reason (or only spaces) → reasonRequired', () => {
  for (const reason of [undefined, '', '   ']) {
    assert.deepEqual(run('nurse', { from: 'choXacNhan', to: 'huy', reason }), { ok: false, denial: 'reasonRequired' })
    assert.deepEqual(run('nurse', { from: 'daXacNhan', to: 'huy', reason }), { ok: false, denial: 'reasonRequired' })
  }
})

test('caregiver cancel of daXacNhan: allowed at at − D − 1 s, refused at at − D (D configured, OQ-030)', () => {
  for (const lead of [0, 2 * 3_600_000]) {
    const rules = { caregiverCancelLeadMs: lead, caregiverCancelPendingBookerOnly: true }
    assert.ok(run('booker', { from: 'daXacNhan', to: 'huy', now: AT - lead - 1000, rules }).ok, `lead ${lead}`)
    assert.deepEqual(run('booker', { from: 'daXacNhan', to: 'huy', now: AT - lead, rules }), {
      ok: false,
      denial: 'pastCancelDeadline',
    })
  }
})

test('caregiver cancel of choXacNhan: only the booker by default; any caregiver when configured (D-22)', () => {
  assert.deepEqual(run('otherCaregiver', { from: 'choXacNhan', to: 'huy' }), { ok: false, denial: 'notBooker' })
  const rules = { caregiverCancelLeadMs: 0, caregiverCancelPendingBookerOnly: false }
  assert.ok(run('otherCaregiver', { from: 'choXacNhan', to: 'huy', rules }).ok)
})

test('caregiver confirming or completing → noPermission; admin booking → noPermission', () => {
  assert.deepEqual(run('booker', { from: 'choXacNhan', to: 'daXacNhan' }), { ok: false, denial: 'noPermission' })
  assert.deepEqual(run('booker', { from: 'daXacNhan', to: 'hoanTat', now: AFTER }), {
    ok: false,
    denial: 'noPermission',
  })
  assert.deepEqual(run('admin', { from: null, to: 'choXacNhan' }), { ok: false, denial: 'noPermission' })
})

test('allowedTransitions offers buttons from the same rules', () => {
  const base = { ...ACTORS.doctor, at: AT }
  assert.deepEqual(allowedTransitions({ ...base, from: 'choXacNhan', now: BEFORE }), ['daXacNhan', 'huy'])
  assert.deepEqual(allowedTransitions({ ...base, from: 'daXacNhan', now: BEFORE }), ['huy'])
  assert.deepEqual(allowedTransitions({ ...base, from: 'daXacNhan', now: AFTER }), ['hoanTat', 'huy'])
  assert.deepEqual(allowedTransitions({ ...base, from: 'huy', now: AFTER }), [])
})
