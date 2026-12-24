// M1-L9 / HZ-54: scopeFilter (SQL) must agree with can(me, 'record:read', p, now) from @liver-care/core for every
// role, account status and grant boundary (SRS 6.7, FR-1006, FR-903, FR-1007); M2-L8a adds the caregiver role with
// every link status, `view` level and `validUntil` boundary. Synthetic values only.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'
import { insertReport } from './report-fixture.mjs'

const require = createRequire(import.meta.url)
const { can } = require('@liver-care/core')
const { and, inArray } = require('drizzle-orm')
const { createDb } = require('../../dist/platform/db.js')
const { patients } = require('../../dist/modules/patients/schema.js')
const { loadLinks, loadMe, scopeFilter } = require('../../dist/modules/access/index.js')

const ROLES = ['nurse', 'doctor', 'head', 'admin']
const STATUSES = ['active', 'locked', 'invited', 'deactivated']
const NOW = new Date('2026-12-23T10:00:00.000Z')
const at = (ms) => new Date(NOW.getTime() + ms)

let db
const q = async (text, params) => (await db.$client.query(text, params)).rows
const one = async (text, params) => (await q(text, params))[0].id

/** Fixture patients: two in team A, the rest in team B reachable only by grant (or not at all). */
let fixture
let teamA

beforeAll(async () => {
  db = createDb(inject('databaseUrl'))
  teamA = await one("INSERT INTO care_teams (name) VALUES ('Nhóm A đối chiếu') RETURNING id")
  const teamB = await one("INSERT INTO care_teams (name) VALUES ('Nhóm B đối chiếu') RETURNING id")
  const patient = (teamId) =>
    one(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2024-01-01', 'nam', 'Teo đường mật', $2) RETURNING id",
      [`S-${randomUUID()}`, teamId],
    )
  fixture = {
    teamA1: { id: await patient(teamA), teamId: teamA },
    teamA2: { id: await patient(teamA), teamId: teamA },
    grantValid: { id: await patient(teamB), teamId: teamB },
    grantExpiresAtNow: { id: await patient(teamB), teamId: teamB },
    grantExpiredJustBefore: { id: await patient(teamB), teamId: teamB },
    grantExpiresJustAfter: { id: await patient(teamB), teamId: teamB },
    grantRevoked: { id: await patient(teamB), teamId: teamB },
    onCallValid: { id: await patient(teamB), teamId: teamB },
    onCallExpired: { id: await patient(teamB), teamId: teamB },
    onCallEnded: { id: await patient(teamB), teamId: teamB },
    noAccess: { id: await patient(teamB), teamId: teamB },
    linkFull: { id: await patient(teamB), teamId: teamB },
    linkView: { id: await patient(teamB), teamId: teamB },
    linkValidJustAfter: { id: await patient(teamB), teamId: teamB },
    linkValidUntilNow: { id: await patient(teamB), teamId: teamB },
    linkInvited: { id: await patient(teamB), teamId: teamB },
    linkPending: { id: await patient(teamB), teamId: teamB },
    linkReconfirm: { id: await patient(teamB), teamId: teamB },
    linkRevoked: { id: await patient(teamB), teamId: teamB },
    linkExpired: { id: await patient(teamB), teamId: teamB },
  }
})
afterAll(() => db.$client.end())

/** A staff member in team A with one grant per boundary case. */
const makeStaff = async (role, status) => {
  const id = await one('INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, $3, $4) RETURNING id', [
    `u_${randomUUID()}`,
    role,
    'Nhân viên Tổng Hợp',
    status,
  ])
  await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamA, id])
  const grant = (p, expiresAt, revokedAt = null) =>
    q(
      "INSERT INTO access_grants (staff_id, patient_id, kind, reason, expires_at, revoked_at) VALUES ($1, $2, 'breakGlass', 'Cấp cứu ngoài giờ, cần xem hồ sơ', $3, $4)",
      [id, p.id, expiresAt, revokedAt],
    )
  await grant(fixture.grantValid, at(4 * 3_600_000))
  await grant(fixture.grantExpiresAtNow, NOW)
  await grant(fixture.grantExpiredJustBefore, at(-1))
  await grant(fixture.grantExpiresJustAfter, at(1))
  await grant(fixture.grantRevoked, at(3_600_000), at(-60_000))
  // M5-L12: given by a danger alert, same boundaries.
  const onCall = async (p, expiresAt, revokedAt = null) => {
    const reportId = await insertReport(q, p.id)
    const alertId = await one(
      'INSERT INTO danger_alerts (report_id, patient_id, received_at) VALUES ($1, $2, now()) RETURNING id',
      [reportId, p.id],
    )
    // Not left open for the sweep tests of other files.
    await q("UPDATE danger_alerts SET status = 'acknowledged', ack_by = $2, ack_at = now() WHERE id = $1", [
      alertId,
      id,
    ])
    await q(
      "INSERT INTO access_grants (staff_id, patient_id, alert_id, kind, reason, expires_at, revoked_at) VALUES ($1, $2, $3, 'onCall', 'Trực: cảnh báo Nguy hiểm', $4, $5)",
      [id, p.id, alertId, expiresAt, revokedAt],
    )
  }
  await onCall(fixture.onCallValid, at(3_600_000))
  await onCall(fixture.onCallExpired, NOW)
  await onCall(fixture.onCallEnded, at(3_600_000), at(-1))
  return id
}

const viaSql = async (me) => {
  const ids = Object.values(fixture).map((p) => p.id)
  const rows = await db
    .select({ id: patients.id })
    .from(patients)
    .where(and(inArray(patients.id, ids), scopeFilter(me, NOW, patients.id)))
  return new Set(rows.map((r) => r.id))
}
const viaCan = (me) =>
  new Set(
    Object.values(fixture)
      .filter((p) => can(me, 'record:read', p, NOW))
      .map((p) => p.id),
  )
const names = (ids) =>
  Object.entries(fixture)
    .filter(([, p]) => ids.has(p.id))
    .map(([name]) => name)
    .sort()

for (const role of ROLES)
  for (const status of STATUSES)
    test(`scopeFilter matches can() for ${role}/${status}`, async () => {
      const id = await makeStaff(role, status)
      const me = {
        id,
        kind: 'staff',
        name: 'Nhân viên Tổng Hợp',
        role,
        status,
        links: [],
        ...(await loadMe(db, id, NOW)),
      }
      const sqlSide = await viaSql(me)
      assert.deepEqual(names(sqlSide), names(viaCan(me)))

      const expected =
        status !== 'active' || role === 'admin'
          ? []
          : role === 'head'
            ? Object.keys(fixture)
            : ['grantExpiresJustAfter', 'grantValid', 'onCallValid', 'teamA1', 'teamA2']
      assert.deepEqual(names(sqlSide), [...expected].sort())
    })

test('loadMe reads grants from the DB on every call: a revoked grant is gone on the next call', async () => {
  const id = await makeStaff('doctor', 'active')
  const before = await loadMe(db, id, NOW)
  assert.deepEqual(before.teamIds, [teamA])
  assert.deepEqual(
    before.grants.map((g) => g.patientId).sort(),
    [fixture.grantExpiresJustAfter.id, fixture.grantValid.id, fixture.onCallValid.id].sort(),
  )
  await q('UPDATE access_grants SET revoked_at = $1 WHERE staff_id = $2 AND patient_id = $3', [
    at(-1),
    id,
    fixture.grantValid.id,
  ])
  const after = await loadMe(db, id, NOW)
  assert.deepEqual(
    after.grants.map((g) => g.patientId).sort(),
    [fixture.grantExpiresJustAfter.id, fixture.onCallValid.id].sort(),
  )
  assert.ok(!(await viaSql({ id, role: 'doctor', status: 'active' })).has(fixture.grantValid.id))
})

/** A caregiver account with one link per status / level / `validUntil` boundary (M2-L8a). */
const makeCaregiver = async (status) => {
  const id = await one(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, $2) RETURNING id",
    [`h_${randomUUID()}`, status],
  )
  const link = (p, linkStatus, extra = {}) =>
    q(
      `INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status, valid_until)
       VALUES ($1, $2, 'Mẹ', $3, $4, $5, $6)`,
      [id, p.id, extra.basis ?? 'guardian', extra.level ?? 'full', linkStatus, extra.validUntil ?? null],
    )
  await link(fixture.linkFull, 'active')
  await link(fixture.linkView, 'active', { level: 'view', basis: 'authorised' })
  await link(fixture.linkValidJustAfter, 'active', { basis: 'authorised', validUntil: at(1) })
  await link(fixture.linkValidUntilNow, 'active', { basis: 'authorised', validUntil: NOW })
  for (const [p, s] of [
    [fixture.linkInvited, 'invited'],
    [fixture.linkPending, 'pending'],
    [fixture.linkReconfirm, 'reconfirm'],
    [fixture.linkRevoked, 'revoked'],
    [fixture.linkExpired, 'expired'],
  ])
    await link(p, s)
  return id
}

for (const status of STATUSES)
  test(`scopeFilter matches can() for caregiver/${status} (links: every status, view level, validUntil)`, async () => {
    const id = await makeCaregiver(status)
    const me = {
      id,
      kind: 'patient',
      name: 'Mẹ Tổng Hợp',
      role: 'caregiver',
      status,
      teamIds: [],
      grants: [],
      links: await loadLinks(db, id, NOW),
    }
    const sqlSide = await viaSql(me)
    assert.deepEqual(names(sqlSide), names(viaCan(me)))
    const expected = status === 'active' ? ['linkFull', 'linkValidJustAfter', 'linkView'] : []
    assert.deepEqual(names(sqlSide), expected)
  })

test('loadLinks reads links from the DB on every call: a revoked link is gone on the next call', async () => {
  const id = await makeCaregiver('active')
  assert.ok((await loadLinks(db, id, NOW)).some((l) => l.patientId === fixture.linkFull.id))
  await q("UPDATE patient_links SET status = 'revoked', revoked_at = $1 WHERE user_id = $2 AND patient_id = $3", [
    at(-1),
    id,
    fixture.linkFull.id,
  ])
  assert.ok(!(await loadLinks(db, id, NOW)).some((l) => l.patientId === fixture.linkFull.id))
  assert.ok(!(await viaSql({ id, role: 'caregiver', status: 'active' })).has(fixture.linkFull.id))
})
