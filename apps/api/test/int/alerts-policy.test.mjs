// M5-L4: escalation policy loader, who can be reached at each level, first deadline of a new alert (FR-1207; D-08, D-09,
// D-11, D-12; HZ-44, HZ-53, HZ-58, HZ-67). T and shifts below are test values, not proposals. Synthetic only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { afterAll, beforeAll, beforeEach, inject, test } from 'vitest'
import { insertReport } from './report-fixture.mjs'

const require = createRequire(import.meta.url)
const { createDb } = require('../../dist/platform/db.js')
const { createAudit } = require('../../dist/platform/audit.js')
const { raiseAlert } = require('../../dist/modules/alerts/index.js')
const { loadPolicy, rotaGaps } = require('../../dist/modules/alerts/load-policy.js')
const { recipientsByLevel } = require('../../dist/modules/alerts/recipients.js')

const MIN = 60_000
const NOW = new Date('2031-03-01T18:00:00Z')
const CHAIN = ['team', 'onDuty', 'head']

let db
let audit
let team
let otherTeam
let patient
let s

const q = async (text, params) => (await db.$client.query(text, params)).rows
const one = async (text, params) => (await q(text, params))[0].id
const staff = async (role, teamId) => {
  const username = `u_${randomUUID()}`
  const id = await one(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Tổng Hợp', 'active') RETURNING id",
    [username, role],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, id])
  return { id, username }
}
const shift = (staffIds, from = '2031-03-01T17:00:00+00:00', to = '2031-03-02T00:00:00+00:00') => ({
  from,
  to,
  staffIds,
})
const levels = (rota, now = NOW) => recipientsByLevel(db, { chain: CHAIN, rota }, patient, now)
const load = (file, extra = {}) =>
  loadPolicy(db, audit, { file, by: s.head.username, reason: 'Thử nghiệm tổng hợp', now: new Date(), ...extra })
const file = (extra = {}) => ({ chain: CHAIN, ackTimeoutMin: 7, rota: [shift([s.doctor.id])], ...extra })
const versions = async () => (await q('SELECT count(*)::int n FROM escalation_policies'))[0].n

beforeAll(() => {
  db = createDb(inject('databaseUrl'))
  audit = createAudit(db)
})
beforeEach(async () => {
  // Other files leave heads in the shared database; only the ones made here may count as level 3.
  await q("UPDATE staff_users SET status = 'deactivated' WHERE role = 'head'")
  team = await one("INSERT INTO care_teams (name) VALUES ('Nhóm (M5-L4)') RETURNING id")
  otherTeam = await one("INSERT INTO care_teams (name) VALUES ('Nhóm khác (M5-L4)') RETURNING id")
  patient = await one(
    "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2023-03-15', 'nu', 'Teo đường mật', $2) RETURNING id",
    [`P-${randomUUID().slice(0, 8)}`, team],
  )
  s = {
    nurse: await staff('nurse', team),
    doctor: await staff('doctor', team),
    outsider: await staff('doctor', otherTeam),
    head: await staff('head'),
  }
})
afterAll(async () => {
  // The next files expect no policy in force.
  const owner = createDb(inject('migrationUrl'))
  await owner.$client.query('TRUNCATE escalation_policies')
  await owner.$client.end()
  await db.$client.end()
})

test('levels: the whole team, the doctor on shift, the head', async () => {
  const [l1, l2, l3] = await levels([shift([s.doctor.id])])
  assert.deepEqual(l1.sort(), [s.nurse.id, s.doctor.id].sort())
  assert.deepEqual([l2, l3], [[s.doctor.id], [s.head.id]])
})

test('a shift counts from its first instant up to, not including, its last', async () => {
  const rota = [shift([s.doctor.id])]
  const at = async (iso) => (await levels(rota, new Date(iso)))[1].length
  assert.equal(await at('2031-03-01T16:59:59.999Z'), 0)
  assert.equal(await at('2031-03-01T17:00:00.000Z'), 1)
  assert.equal(await at('2031-03-01T23:59:59.999Z'), 1)
  assert.equal(await at('2031-03-02T00:00:00.000Z'), 0)
})

test('nobody counts who could not acknowledge: automatic lock, hard lock, locked or deactivated account', async () => {
  const cases = {
    'automatic lock': "locked_until = '2031-03-01T18:10:00Z'",
    'hard lock': 'lock_needs_admin = true',
    'manual lock': "status = 'locked'",
    deactivated: "status = 'deactivated'",
  }
  for (const [label, set] of Object.entries(cases)) {
    const d = await staff('doctor', team)
    await q(`UPDATE staff_users SET ${set} WHERE id = $1`, [d.id])
    const [l1, l2] = await levels([shift([d.id])])
    assert.ok(!l1.includes(d.id), label)
    assert.deepEqual(l2, [], label)
  }
  const free = await staff('doctor', team)
  await q("UPDATE staff_users SET locked_until = '2031-03-01T17:59:00Z' WHERE id = $1", [free.id])
  assert.ok((await levels([]))[0].includes(free.id), 'a lock that ran out no longer counts')
})

test('the on-duty doctor of another team is not a recipient: they could not open the alert (HZ-44)', async () => {
  assert.deepEqual((await levels([shift([s.outsider.id])]))[1], [])
})

test('the patient moves team: the new team is told, the old one is not (HZ-58)', async () => {
  await q('UPDATE patients SET team_id = $1 WHERE id = $2', [otherTeam, patient])
  assert.deepEqual((await levels([]))[0], [s.outsider.id])
})

test('loading: versions grow, who and why are audited, nothing is defaulted', async () => {
  const before = await versions()
  const first = await load(file())
  const second = await load(file({ ackTimeoutMin: 9 }))
  assert.equal(second.version, first.version + 1)
  assert.equal(await versions(), before + 2)
  const [a] = await q('SELECT * FROM audit_events WHERE target_id = $1 AND actor_id = $2', [
    `policy:${second.version}`,
    s.head.id,
  ])
  assert.deepEqual([a.action, a.outcome, a.reason], ['alert.policyLoad', 'ok', 'Thử nghiệm tổng hợp'])
})

test('the runtime role cannot rewrite a loaded policy, only add a version', async () => {
  await load(file())
  await assert.rejects(q('UPDATE escalation_policies SET ack_timeout_min = 999'), /permission denied/)
})

test('two loads at once both succeed with different versions', async () => {
  const both = await Promise.all([load(file()), load(file())])
  assert.notEqual(both[0].version, both[1].version)
})

test('refused files write nothing', async () => {
  const before = await versions()
  const bad = {
    'no T': { chain: CHAIN, rota: [] },
    'T of 0': file({ ackTimeoutMin: 0 }),
    'empty chain': file({ chain: [] }),
    'level twice': file({ chain: ['team', 'team'] }),
    'levels out of order': file({ chain: ['onDuty', 'team', 'head'] }),
    'unknown key': { ...file(), note: 'x' },
    'shift that ends first': file({ rota: [shift([s.doctor.id], '2031-03-02T00:00:00Z', '2031-03-01T00:00:00Z')] }),
    'time without offset': file({ rota: [shift([s.doctor.id], '2031-03-01T00:00:00', '2031-03-02T00:00:00')] }),
    'nurse on the rota': file({ rota: [shift([s.nurse.id])] }),
    'unknown person': file({ rota: [shift([randomUUID()])] }),
    'not an object': null,
  }
  for (const [label, f] of Object.entries(bad)) await assert.rejects(load(f), { name: 'Error' }, label)
  await assert.rejects(load(file(), { by: 'khong-co-ai' }))
  await assert.rejects(load(file(), { reason: '   ' }))
  assert.equal(await versions(), before)
})

test('gaps in the rota are reported, overlaps are not gaps', () => {
  const id = randomUUID()
  const rota = [
    shift([id], '2031-03-01T08:00:00Z', '2031-03-01T12:00:00Z'),
    shift([id], '2031-03-01T00:00:00Z', '2031-03-01T09:00:00Z'),
    shift([id], '2031-03-01T13:00:00Z', '2031-03-01T20:00:00Z'),
  ]
  assert.deepEqual(rotaGaps(rota), [{ from: '2031-03-01T12:00:00Z', to: '2031-03-01T13:00:00Z' }])
  assert.deepEqual(rotaGaps([]), [])
})

test('a rota that covers nothing now is said out loud: empty, past, wrong year (HZ-67)', async () => {
  const past = shift([s.doctor.id], '2020-01-01T00:00:00Z', '2020-01-02T00:00:00Z')
  const nextYear = shift([s.doctor.id], '2032-03-01T17:00:00Z', '2032-03-02T00:00:00Z')
  const said = async (rota, chain = CHAIN) => {
    const { rotaCoversNow, rotaEndsAt } = await load(file({ rota, chain }), { now: NOW })
    return [rotaCoversNow, rotaEndsAt]
  }
  assert.deepEqual(await said([shift([s.doctor.id])]), [true, '2031-03-02T00:00:00+00:00'])
  assert.deepEqual(await said([]), [false, null])
  assert.deepEqual(await said([past]), [false, past.to])
  assert.deepEqual(await said([nextYear]), [false, nextYear.to])
  assert.deepEqual(await said([], ['team', 'head']), [true, null])
})

test('a lookup that fails never costs the alert: it is stored without a deadline (HZ-01)', async () => {
  // A broken row, as a code rollback or a hand edit could leave: the query itself fails inside the transaction.
  await q(
    `INSERT INTO escalation_policies (version, chain, ack_timeout_min, rota, loaded_by, reason)
     SELECT max(version) + 1, '["onDuty"]', 7, $1, $2, 'hỏng' FROM escalation_policies`,
    [JSON.stringify([shift(['khong-phai-uuid'])]), s.head.id],
  )
  const reporter = { id: s.nurse.id, kind: 'staff', name: 'NV', role: 'nurse' }
  const id = await db.transaction(async (tx) => {
    const input = { reportId: await insertReport(q, patient), patientId: patient, receivedAt: NOW, reporter }
    return raiseAlert(tx, audit, input)
  })
  const [alert] = await q('SELECT status, escalate_at FROM danger_alerts WHERE id = $1', [id])
  assert.deepEqual(alert, { status: 'open', escalate_at: null })
  await load(file())
})

test('a new alert waits T from receipt, or is due at once when its team has nobody', async () => {
  const deadline = async () => {
    const reporter = { id: s.nurse.id, kind: 'staff', name: 'NV', role: 'nurse' }
    const input = { reportId: await insertReport(q, patient), patientId: patient, receivedAt: NOW, reporter }
    const id = await db.transaction((tx) => raiseAlert(tx, audit, input))
    return (await q('SELECT escalate_at FROM danger_alerts WHERE id = $1', [id]))[0].escalate_at.getTime()
  }
  await load(file({ ackTimeoutMin: 7 }))
  assert.equal(await deadline(), NOW.getTime() + 7 * MIN)
  await q("UPDATE staff_users SET status = 'deactivated' WHERE id = ANY($1)", [[s.nurse.id, s.doctor.id]])
  assert.equal(await deadline(), NOW.getTime())
})

test('the command line: loads a file, prints the version; a refusal exits 1 and prints no value from the file', async () => {
  const run = promisify(execFile)
  const script = fileURLToPath(new URL('../../dist/modules/alerts/load-policy.js', import.meta.url))
  const dir = mkdtempSync(join(tmpdir(), 'policy-'))
  const env = { ...process.env, DATABASE_URL: inject('databaseUrl') }
  const cli = (name) =>
    run(process.execPath, [script, join(dir, name), '--by', s.head.username, '--reason', 'Thử lệnh'], { env, cwd: dir })
  try {
    writeFileSync(join(dir, 'ok.json'), JSON.stringify(file()))
    writeFileSync(join(dir, 'bad.json'), JSON.stringify({ ...file(), ackTimeoutMin: -98765, 'Bé Nguyễn Văn Mẫu': 1 }))
    assert.equal(JSON.parse((await cli('ok.json')).stdout).version, await versions())
    await assert.rejects(cli('bad.json'), (e) => {
      assert.equal(e.code, 1)
      assert.match(e.stderr, /ackTimeoutMin/)
      assert.ok(!e.stderr.includes('98765') && !e.stderr.includes('Mẫu'))
      return true
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
