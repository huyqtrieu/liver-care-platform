// M3.10a: manual lab entry and the per-patient lab list over HTTP (FR-408, FR-409, D23; HZ-04, HZ-05, HZ-19, HZ-20).
// Roles per SRS 6.7 `record:edit` / `record:read`; scope; unit/date/value boundaries; dual control on and off;
// pending never in the default list. AI reading is off (no AI_EXTRACTOR_URL): manual entry must still work (FR-406).
// No api path feeds PELD/MELD or charts from `lab_results` yet (core FR-102/FR-301/FR-302 slice): the default list is
// that input, so "pending is never a score/chart input" is pinned here at the query level. Synthetic data only.
// M3.10b: two-person approval (FR-408, D23, HZ-07): approvers per SRS 6.7 `document:approve`, self-approval refused,
// double approval / stale version 409, pending list scoped by team, audit rows.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, describe, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const {
  errorEnvelopeSchema,
  labResultListSchema,
  labResultSchema,
  pendingLabResultListSchema,
} = require('@liver-care/contracts')

let app
let url
let db
let tokenService
let teamA
let patientA
let patientB
let adultA

const q = async (text, params) => (await db.$client.query(text, params)).rows
const send = async (base, method, path, token, body) => {
  const res = await fetch(`${base}/v1${path}`, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    ...(body && { body: JSON.stringify(body) }),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : undefined }
}
const post = (token, patientId, body, base = url) =>
  send(base, 'POST', `/patients/${patientId}/lab-results`, token, body)
const list = (token, patientId, query = '') => send(url, 'GET', `/patients/${patientId}/lab-results${query}`, token)
const approve = (token, id, version = 1, base = url) =>
  send(base, 'POST', `/lab-results/${id}/approve`, token, { version })
const pendingList = (token, query = '') => send(url, 'GET', `/lab-results/pending${query}`, token)
const codeOf = (res) => errorEnvelopeSchema.parse(res.body).code

const insertPatient = async (team, dob = '2024-01-01') =>
  (
    await q(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', $2, 'nu', 'Teo đường mật', $3) RETURNING id",
      [`T-${randomUUID()}`, dob, team],
    )
  )[0].id
const staffUser = async (role, teamId) => {
  const [s] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`, role],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, s.id])
  const { accessToken } = await db.transaction((tx) => tokenService.startSession(tx, s.id, new Date()))
  return { id: s.id, token: accessToken }
}
const staff = async (role, teamId) => (await staffUser(role, teamId)).token
const caregiver = async (patientId) => {
  const [u] = await q(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, 'active') RETURNING id",
    [`h_${randomUUID()}`],
  )
  await q(
    "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, 'Mẹ', 'guardian', 'full', 'active')",
    [u.id, patientId],
  )
  return (await db.transaction((tx) => tokenService.startPatientSession(tx, u.id, new Date()))).accessToken
}
const EDITORS = {
  nurse: () => staffUser('nurse', teamA),
  doctor: () => staffUser('doctor', teamA),
  head: () => staffUser('head'),
}
const ENTRY = { code: 'bilirubin', value: 2, unit: 'mg/dL', sampledAt: '2026-12-01' }
const approvedEvents = (labId) =>
  q("SELECT envelope FROM outbox WHERE type = 'lab.approved.v1' AND envelope->>'aggregateId' = $1", [labId])
const auditOf = (id) =>
  q(
    "SELECT category, outcome, patient_id, actor_id FROM audit_events WHERE action = 'lab.manualEntry' AND target_id = $1",
    [id],
  )

const boot = async () => {
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const instance = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await instance.listen(0, '127.0.0.1')
  return instance
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  process.env.AI_EXTRACTOR_URL = ''
  delete process.env.LAB_DUAL_CONTROL
  const { DB } = require('../../dist/platform/db.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  app = await boot()
  url = await app.getUrl()
  db = app.get(DB)
  tokenService = app.get(TokenService)
  ;[{ id: teamA }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm M3.10a') RETURNING id")
  const [{ id: teamB }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm M3.10a khác') RETURNING id")
  patientA = await insertPatient(teamA)
  patientB = await insertPatient(teamB)
  adultA = await insertPatient(teamA, '2000-01-01')
})

afterAll(() => app?.close())

describe('manual entry by role (FR-408, SRS 6.7 record:edit)', () => {
  for (const [role, make] of Object.entries(EDITORS))
    test(`${role}: stored manual + normalized + pending (dual control default on) + audit`, async () => {
      const me = await make()
      const res = await post(me.token, patientA, ENTRY)
      assert.equal(res.status, 201, JSON.stringify(res.body))
      const lab = labResultSchema.parse(res.body)
      assert.deepEqual(
        { ...lab, id: undefined },
        {
          id: undefined,
          patientId: patientA,
          code: 'bilirubin',
          value: 34.2,
          unit: 'µmol/L',
          sampledAt: '2026-12-01',
          source: 'manual',
          documentId: null,
          dialysis: null,
          status: 'pending',
          enteredBy: me.id,
          approvedBy: null,
          approvedAt: null,
          version: 1,
        },
      )
      assert.deepEqual(await auditOf(lab.id), [
        { category: 'edit', outcome: 'ok', patient_id: patientA, actor_id: me.id },
      ])
    })

  for (const [role, tokenFor] of [
    ['caregiver', () => caregiver(patientA)],
    ['admin', () => staff('admin')],
  ])
    test(`${role} → 403 SCOPE_DENIED, nothing stored`, async () => {
      const before = await q('SELECT count(*)::int AS n FROM lab_results')
      const res = await post(await tokenFor(), patientA, ENTRY)
      assert.equal(res.status, 403)
      assert.equal(codeOf(res), 'SCOPE_DENIED')
      assert.deepEqual(await q('SELECT count(*)::int AS n FROM lab_results'), before)
    })

  test('nurse/doctor outside the team or unknown patient → 403 SCOPE_DENIED + denied audit', async () => {
    for (const role of ['nurse', 'doctor']) {
      const token = await staff(role, teamA)
      for (const patientId of [patientB, randomUUID()]) {
        const res = await post(token, patientId, ENTRY)
        assert.equal(res.status, 403, `${role} ${patientId}`)
        assert.equal(codeOf(res), 'SCOPE_DENIED')
      }
    }
    const denied = await q(
      "SELECT count(*)::int AS n FROM audit_events WHERE action = 'lab.manualEntry' AND outcome = 'denied' AND patient_id = $1",
      [patientB],
    )
    assert.equal(denied[0].n, 2)
  })
})

describe('validation (FR-408, FR-409, HZ-04, HZ-05, HZ-20)', () => {
  const rejects = async (body, patientId = patientA) => {
    const res = await post(await staff('nurse', teamA), patientId, body)
    assert.equal(res.status, 400, JSON.stringify(body))
    assert.equal(codeOf(res), 'VALIDATION_FAILED')
  }

  test('missing unit or sampledAt → 400 (sampledAt never defaults)', async () => {
    const { unit: _u, ...noUnit } = ENTRY
    const { sampledAt: _s, ...noDate } = ENTRY
    await rejects(noUnit)
    await rejects(noDate)
    await rejects({ ...ENTRY, sampledAt: '' })
  })

  test('value 0 / negative → 400; smallest positive double stored as is', async () => {
    await rejects({ ...ENTRY, value: 0 })
    await rejects({ ...ENTRY, value: -1 })
    const res = await post(await staff('nurse', teamA), patientA, { ...ENTRY, value: 5e-324, unit: 'µmol/L' })
    assert.equal(res.status, 201, JSON.stringify(res.body))
    assert.equal(res.body.value, 5e-324)
  })

  test('unknown unit, a unit that does not fit the key, or an uncatalogued key → 400, never guessed', async () => {
    await rejects({ ...ENTRY, unit: 'mg%' })
    await rejects({ ...ENTRY, unit: 'U/L' })
    await rejects({ ...ENTRY, code: 'notALab' })
  })

  test('MELD-group creatinine needs dialysis; stored when given; PELD creatinine stores null', async () => {
    const cre = { code: 'creatinine', value: 1, unit: 'mg/dL', sampledAt: '2026-12-01' }
    await rejects(cre, adultA)
    const token = await staff('doctor', teamA)
    const adult = await post(token, adultA, { ...cre, dialysis: true })
    assert.equal(adult.status, 201, JSON.stringify(adult.body))
    assert.deepEqual([adult.body.value, adult.body.unit, adult.body.dialysis], [88.4, 'µmol/L', true])
    const child = await post(token, patientA, cre)
    assert.equal(child.status, 201)
    assert.equal(child.body.dialysis, null)
  })

  test('reference document must belong to the same patient', async () => {
    const docId = randomUUID()
    await q(
      "INSERT INTO medical_documents (id, patient_id, kind, mime, size, object_key, uploaded_by, uploader_id, idempotency_key) VALUES ($1, $2, 'xetNghiem', 'image/png', 1, $3, 'staff', $4, $4)",
      [docId, patientB, `documents/${patientB}/${docId}`, randomUUID()],
    )
    await rejects({ ...ENTRY, documentId: docId })
  })
})

describe('list (ADR-014, D23): approved by default, pending only when asked', () => {
  test('pending entries never appear in the default list; status=pending shows them with their status', async () => {
    const patient = await insertPatient(teamA)
    const nurse = await staff('nurse', teamA)
    const created = await post(nurse, patient, ENTRY)
    assert.equal(created.body.status, 'pending')
    const byDefault = labResultListSchema.parse((await list(nurse, patient)).body)
    assert.deepEqual(byDefault.data, [])
    assert.equal(byDefault.pagination.totalItems, 0)
    const pending = labResultListSchema.parse((await list(nurse, patient, '?status=pending')).body)
    assert.deepEqual(
      pending.data.map((r) => [r.id, r.status]),
      [[created.body.id, 'pending']],
    )
  })

  test('caregiver reads approved values only: status=pending → 403; admin → 403', async () => {
    const res = await list(await caregiver(patientA), patientA)
    assert.equal(res.status, 200)
    assert.ok(labResultListSchema.parse(res.body).data.every((r) => r.status === 'approved'))
    assert.equal((await list(await caregiver(patientA), patientA, '?status=pending')).status, 403)
    assert.equal((await list(await staff('admin'), patientA)).status, 403)
    assert.equal((await list(await staff('nurse', teamA), patientB)).status, 403)
  })
})

describe('two-person approval (FR-408, D23, HZ-07; SRS 6.7 document:approve)', () => {
  const approveAudit = (id) =>
    q(
      "SELECT outcome, actor_id, actor_role, patient_id FROM audit_events WHERE action = 'lab.approve' AND target_id = $1 ORDER BY at",
      [id],
    )
  const entered = async (patientId = patientA, by) => {
    const res = await post(by ?? (await staff('nurse', teamA)), patientId, ENTRY)
    assert.equal(res.status, 201, JSON.stringify(res.body))
    assert.equal(res.body.status, 'pending')
    return res.body
  }

  for (const [role, make] of Object.entries(EDITORS))
    test(`${role}: approves someone else's entry → approved, approvedBy/At, version + 1, audit`, async () => {
      const lab = await entered()
      const me = await make()
      const res = await approve(me.token, lab.id)
      assert.equal(res.status, 200, JSON.stringify(res.body))
      const out = labResultSchema.parse(res.body)
      assert.deepEqual([out.status, out.approvedBy, out.enteredBy, out.version], ['approved', me.id, lab.enteredBy, 2])
      assert.ok(out.approvedAt)
      assert.deepEqual(await approveAudit(lab.id), [
        { outcome: 'ok', actor_id: me.id, actor_role: role, patient_id: patientA },
      ])
      // M3.11: approval publishes lab.approved.v1; a pending entry never did.
      const [{ envelope }] = await approvedEvents(lab.id)
      assert.deepEqual(envelope.payload, { labResultIds: [lab.id], documentId: null })
      const listed = labResultListSchema.parse((await list(me.token, patientA, '?pageSize=100')).body)
      assert.ok(listed.data.some((r) => r.id === lab.id))
    })

  for (const [role, tokenFor] of [
    ['caregiver', () => caregiver(patientA)],
    ['admin', () => staff('admin')],
  ])
    test(`${role} → 403 SCOPE_DENIED on approve and on the pending list`, async () => {
      const lab = await entered()
      const token = await tokenFor()
      const res = await approve(token, lab.id)
      assert.equal(res.status, 403)
      assert.equal(codeOf(res), 'SCOPE_DENIED')
      assert.equal((await pendingList(token)).status, 403)
      const [row] = await q('SELECT status FROM lab_results WHERE id = $1', [lab.id])
      assert.equal(row.status, 'pending')
    })

  test('the person who entered the value cannot approve it → 403 SCOPE_DENIED, still pending, denied audit', async () => {
    const me = await staffUser('doctor', teamA)
    const lab = await entered(patientA, me.token)
    const res = await approve(me.token, lab.id)
    assert.equal(res.status, 403)
    assert.equal(codeOf(res), 'SCOPE_DENIED')
    const [row] = await q('SELECT status, approved_by FROM lab_results WHERE id = $1', [lab.id])
    assert.deepEqual(row, { status: 'pending', approved_by: null })
    assert.deepEqual(await approvedEvents(lab.id), [])
    assert.deepEqual(await approveAudit(lab.id), [
      { outcome: 'denied', actor_id: me.id, actor_role: 'doctor', patient_id: patientA },
    ])
  })

  test('already approved → 409 INVALID_TRANSITION; stale version → 409 VERSION_CONFLICT', async () => {
    const lab = await entered()
    const first = await staffUser('doctor', teamA)
    assert.equal((await approve(first.token, lab.id)).status, 200)
    const twice = await approve(await staff('head'), lab.id, 2)
    assert.equal(twice.status, 409)
    assert.equal(codeOf(twice), 'INVALID_TRANSITION')
    const stale = await approve(first.token, (await entered()).id, 7)
    assert.equal(stale.status, 409)
    assert.equal(codeOf(stale), 'VERSION_CONFLICT')
    const [row] = await q('SELECT approved_by FROM lab_results WHERE id = $1', [lab.id])
    assert.equal(row.approved_by, first.id)
  })

  test('outside the team or unknown id → 403 SCOPE_DENIED', async () => {
    const other = await entered(patientB, await staff('head'))
    for (const id of [other.id, randomUUID()]) {
      const res = await approve(await staff('nurse', teamA), id)
      assert.equal(res.status, 403, id)
      assert.equal(codeOf(res), 'SCOPE_DENIED')
    }
  })

  test('pending list: only pending manual entries of patients in the caller scope, paginated', async () => {
    const [{ id: teamC }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm M3.10b') RETURNING id")
    const [{ id: teamD }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm M3.10b khác') RETURNING id")
    const inC = await insertPatient(teamC)
    const inD = await insertPatient(teamD)
    const nurseC = await staffUser('nurse', teamC)
    const a = await entered(inC, await staff('doctor', teamC))
    const b = await entered(inC, nurseC.token)
    const done = await entered(inC, nurseC.token)
    assert.equal((await approve(await staff('doctor', teamC), done.id)).status, 200)
    const d = await entered(inD, await staff('nurse', teamD))

    const page1 = pendingLabResultListSchema.parse((await pendingList(nurseC.token, '?pageSize=1')).body)
    assert.deepEqual(
      page1.data.map((r) => r.id),
      [a.id],
    )
    assert.deepEqual(page1.pagination, { page: 1, pageSize: 1, totalItems: 2, totalPages: 2 })
    const all = pendingLabResultListSchema.parse((await pendingList(nurseC.token)).body)
    assert.deepEqual(
      all.data.map((r) => [r.id, r.status, r.source]),
      [
        [a.id, 'pending', 'manual'],
        [b.id, 'pending', 'manual'],
      ],
    )
    const [card] = await q('SELECT code, name, dob::text FROM patients WHERE id = $1', [inC])
    assert.deepEqual(
      all.data.map((r) => r.patient),
      [card, card],
    )
    const doctorD = pendingLabResultListSchema.parse((await pendingList(await staff('doctor', teamD))).body)
    assert.deepEqual(
      doctorD.data.map((r) => r.id),
      [d.id],
    )
    const head = pendingLabResultListSchema.parse((await pendingList(await staff('head'))).body)
    assert.ok(head.pagination.totalItems >= 3)
    const audited = await q(
      "SELECT count(*)::int AS n FROM audit_events WHERE action = 'lab.pendingList' AND actor_id = $1 AND outcome = 'ok'",
      [nurseC.id],
    )
    assert.equal(audited[0].n, 2)
  })
})

describe('dual control off (LAB_DUAL_CONTROL=false)', () => {
  let offApp
  let offUrl
  beforeAll(async () => {
    process.env.LAB_DUAL_CONTROL = 'false'
    offApp = await boot()
    offUrl = await offApp.getUrl()
  })
  afterAll(async () => {
    delete process.env.LAB_DUAL_CONTROL
    await offApp?.close()
  })

  test('entry is approved by the person who entered it and shows in the default list', async () => {
    const patient = await insertPatient(teamA)
    const me = await staffUser('doctor', teamA)
    const res = await post(me.token, patient, { ...ENTRY, code: 'albumin', value: 3.5, unit: 'g/dL' }, offUrl)
    assert.equal(res.status, 201, JSON.stringify(res.body))
    assert.deepEqual(
      [res.body.status, res.body.approvedBy, res.body.value, res.body.unit],
      ['approved', me.id, 35, 'g/L'],
    )
    assert.ok(res.body.approvedAt)
    assert.equal((await approvedEvents(res.body.id)).length, 1) // M3.11: stored approved → lab.approved.v1
    const listed = labResultListSchema.parse((await list(me.token, patient)).body)
    assert.deepEqual(
      listed.data.map((r) => r.id),
      [res.body.id],
    )
    assert.deepEqual((await list(me.token, patient, '?status=pending')).body.data, [])
    for (const who of [me.token, await staff('nurse', teamA)]) {
      const again = await approve(who, res.body.id, 1, offUrl)
      assert.equal(again.status, 409)
      assert.equal(codeOf(again), 'INVALID_TRANSITION')
    }
  })
})
