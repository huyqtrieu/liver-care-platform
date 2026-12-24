// M1-L1b: access tables (FR-902, FR-903, FR-1007). Synthetic values only.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { afterAll, beforeAll, inject, test } from 'vitest'

let app
let staffId
let teamId
let patientId

beforeAll(async () => {
  app = new pg.Client({ connectionString: inject('databaseUrl') })
  await app.connect()
  staffId = (
    await app.query(
      "INSERT INTO staff_users (username, role, name) VALUES ($1, 'doctor', 'Bác sĩ Tổng Hợp') RETURNING id",
      [`u_${randomUUID()}`],
    )
  ).rows[0].id
  teamId = (await app.query("INSERT INTO care_teams (name) VALUES ('Nhóm A') RETURNING id")).rows[0].id
  patientId = (
    await app.query(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2024-01-01', 'nu', 'Teo đường mật', $2) RETURNING id",
      [`T-${randomUUID()}`, teamId],
    )
  ).rows[0].id
})
afterAll(() => app.end())

const grant = (fields = {}) => {
  const row = {
    staff_id: staffId,
    patient_id: patientId,
    kind: 'breakGlass',
    reason: 'Cấp cứu ngoài giờ, cần xem hồ sơ',
    expires_at: new Date(Date.now() + 4 * 3_600_000),
    ...fields,
  }
  const keys = Object.keys(row)
  return app.query(
    `INSERT INTO access_grants (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
    Object.values(row),
  )
}

test('a break-glass grant stores its review fields', async () => {
  const { rows } = await grant()
  assert.equal(rows[0].revoked_at, null)
  assert.equal(rows[0].reviewed_by, null)
  const reviewed = await app.query(
    "UPDATE access_grants SET reviewed_by = $1, reviewed_at = now(), review_note = 'ok' WHERE id = $2 RETURNING reviewed_by",
    [staffId, rows[0].id],
  )
  assert.equal(reviewed.rows[0].reviewed_by, staffId)
})

test('an onCall grant needs its alert (M5-L12), and the reason needs 15 non-blank characters', async () => {
  await assert.rejects(grant({ kind: 'onCall' }), /access_grants_alert_check/)
  await assert.rejects(grant({ kind: 'khac' }), /access_grants_kind_check/)
  await assert.rejects(grant({ reason: 'quá ngắn' }), /access_grants_reason_check/)
  await assert.rejects(grant({ reason: ` ${' '.repeat(20)}x ` }), /access_grants_reason_check/)
})

test('team membership is unique per pair and needs an existing team and staff', async () => {
  const add = (team, staff) => app.query('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [team, staff])
  await add(teamId, staffId)
  await assert.rejects(add(teamId, staffId), /team_members_team_id_staff_id_pk/)
  await assert.rejects(add(randomUUID(), staffId), /team_members_team_id_care_teams_id_fk/)
})

test('a grant must point at an existing patient (M1-L4)', async () => {
  await assert.rejects(grant({ patient_id: randomUUID() }), /access_grants_patient_id_patients_id_fk/)
})

test('a staff user referenced by a grant cannot be deleted (no cascade erases access history)', async () => {
  await grant()
  await assert.rejects(app.query('DELETE FROM staff_users WHERE id = $1', [staffId]), /violates foreign key constraint/)
})
