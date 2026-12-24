// M3.11: per-value review of an AI read over HTTP (FR-404, FR-405, FR-409; HZ-04, HZ-05, HZ-18, HZ-20, HZ-37).
// Approved values land in lab_results `source: ocr` with `lab.approved.v1` in one transaction; partial review keeps the
// rest pending; stale version 409; server-side identity check: mismatched name/DOB/code 409 IDENTITY_MISMATCH (no
// override, D21), mother-name-only ("CON BÀ …") counted hospital-wide per D26. Out-of-range with a filled D5 table is
// unit-tested in test/labs-review.test.mjs (the shipped table is empty — OQ-025). Synthetic data only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, describe, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { NestFactory } = require('@nestjs/core')
const { documentExtractionSchema, errorEnvelopeSchema, medicalDocumentSchema } = require('@liver-care/contracts')

let app
let url
let db
let crypto
let tokenService
let teamA
let teamB
let doctor
let audit
let applyAiReadingWithdrawal

const q = async (text, params) => (await db.$client.query(text, params)).rows
const send = async (method, path, token, body) => {
  const res = await fetch(`${url}/v1${path}`, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    ...(body && { body: JSON.stringify(body) }),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : undefined }
}
const decide = (token, id, body) => send('POST', `/documents/${id}/decisions`, token, body)
const extraction = async (token, id) => {
  const res = await send('GET', `/documents/${id}/extraction`, token)
  assert.equal(res.status, 200, JSON.stringify(res.body))
  return documentExtractionSchema.parse(res.body)
}
const codeOf = (res) => errorEnvelopeSchema.parse(res.body).code
const uniq = () => randomUUID().slice(0, 8)

const DOB = '2024-01-01'
const insertPatient = async (team, { name = `Bé ${uniq()}`, dob = DOB, contact, code = `T-${randomUUID()}` } = {}) => {
  const id = randomUUID()
  const enc = contact
    ? crypto.encrypt(
        JSON.stringify({ name: contact, relation: 'Mẹ', phone: '0900000000' }),
        `patients.emergency_contact_enc:${id}`,
      )
    : null
  await q(
    "INSERT INTO patients (id, code, name, dob, sex, diagnosis, team_id, emergency_contact_enc) VALUES ($1, $2, $3, $4, 'nu', 'Teo đường mật', $5, $6)",
    [id, code, name, dob, team, enc],
  )
  return { id, name, dob }
}
const staffUser = async (role, teamId) => {
  const [s] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`, role],
  )
  if (teamId) await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, s.id])
  const { accessToken } = await db.transaction((tx) => tokenService.startSession(tx, s.id, new Date()))
  return { id: s.id, token: accessToken }
}
/** A caregiver account named `name` linked to each record. */
const account = async (name, patientIds, status = 'active') => {
  const [u] = await q(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ($1, 'x', $2, 'active') RETURNING id",
    [name, `h_${randomUUID()}`],
  )
  for (const patientId of patientIds)
    await q(
      "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, 'Mẹ', 'guardian', 'full', $3)",
      [u.id, patientId, status],
    )
  return u.id
}
/** A guardian's `aiReading` consent: the read below could only exist with one (FR-407). */
const consent = async (patientId) => {
  const [g] = await q(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Người Đồng Ý', 'x', $1, 'active') RETURNING id",
    [`h_${randomUUID()}`],
  )
  await q(
    `INSERT INTO consents (patient_id, kind, granted, notice_version, by_user_id, by_basis, channel, at)
     VALUES ($1, 'aiReading', true, 'TB-2026.1', $2, 'guardian', 'app', now())`,
    [patientId, g.id],
  )
}
const withdraw = (patientId) =>
  q("UPDATE consents SET withdrawn_at = now() WHERE patient_id = $1 AND kind = 'aiReading'", [patientId])
/** An `extracted` document with its read as the M3.7 consumer leaves it: bilirubin, creatinine, alt. */
const sheet = async (patientId, identity, sheetDate = '2026-12-01') => {
  await consent(patientId)
  const id = randomUUID()
  await q(
    "INSERT INTO medical_documents (id, patient_id, kind, mime, size, object_key, uploaded_by, uploader_id, idempotency_key, scan_status, ai) VALUES ($1, $2, 'xetNghiem', 'image/png', 16, $3, 'staff', $4, $4, 'clean', 'extracted')",
    [id, patientId, `documents/${patientId}/${id}`, randomUUID()],
  )
  await q('INSERT INTO document_extractions (document_id, identity, sheet_date) VALUES ($1, $2, $3)', [
    id,
    identity && JSON.stringify({ name: null, dob: null, birthYear: null, code: null, sourceText: null, ...identity }),
    sheetDate,
  ])
  const values = await q(
    `INSERT INTO extracted_values (document_id, key, value, unit, source_text, confidence, flags) VALUES
       ($1, 'bilirubin', 2, 'mg/dL', 'Bilirubin 2 mg/dL', 0.97, '{scoreInput}'),
       ($1, 'creatinine', 1, 'mg/dL', 'Creatinine 1 mg/dL', 0.95, '{scoreInput}'),
       ($1, 'alt', 40, 'U/L', 'ALT 40 U/L', 0.79, '{lowConfidence}')
     RETURNING id, key`,
    [id],
  )
  return { id, v: Object.fromEntries(values.map((r) => [r.key, r.id])) }
}
const approveBili = (doc, extra = {}) => ({
  version: 1,
  sampledAt: '2026-12-01',
  decisions: [{ valueId: doc.v.bilirubin, action: 'approve', unit: 'mg/dL' }],
  ...extra,
})
const labsOf = (documentId) =>
  q(
    'SELECT code, value, unit, source, status, approved_by, sampled_at::text AS sampled_at FROM lab_results WHERE document_id = $1 ORDER BY code',
    [documentId],
  )
const eventsOf = (documentId) =>
  q("SELECT envelope FROM outbox WHERE type = 'lab.approved.v1' AND envelope->'payload'->>'documentId' = $1", [
    documentId,
  ])
const docOf = async (id) => (await q('SELECT ai, version FROM medical_documents WHERE id = $1', [id]))[0]
const refused = async (doc, body, token = doctor.token) => {
  const res = await decide(token, doc.id, body)
  assert.equal(res.status, 409, JSON.stringify(res.body))
  assert.equal(codeOf(res), 'IDENTITY_MISMATCH')
  assert.deepEqual(await labsOf(doc.id), [])
  assert.deepEqual(await docOf(doc.id), { ai: 'extracted', version: 1 })
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  process.env.AI_EXTRACTOR_URL = ''
  process.env.PATIENT_CODE_PREFIX = 'ND2-' // not the default: proves the env value reaches identityCheck (AF-02)
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB } = require('../../dist/platform/db.js')
  const { FIELD_CRYPTO } = require('../../dist/platform/crypto.js')
  const { AUDIT } = require('../../dist/platform/audit.js')
  ;({ applyAiReadingWithdrawal } = require('../../dist/modules/labs/index.js'))
  const { TokenService } = require('../../dist/modules/identity/index.js')
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  crypto = app.get(FIELD_CRYPTO)
  audit = app.get(AUDIT)
  tokenService = app.get(TokenService)
  ;[{ id: teamA }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm M3.11') RETURNING id")
  ;[{ id: teamB }] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm M3.11 khác') RETURNING id")
  doctor = await staffUser('doctor', teamA)
})

afterAll(() => app?.close())

describe('decisions (FR-404, SRS 4.1c)', () => {
  test('partial approve → lab_results source ocr + lab.approved.v1; rest pending; last decision → approved', async () => {
    const p = await insertPatient(teamA)
    const doc = await sheet(p.id, { name: p.name.toUpperCase(), dob: DOB })
    assert.deepEqual(await labsOf(doc.id), []) // 0 values in the record before approval
    const first = await decide(doctor.token, doc.id, approveBili(doc))
    assert.equal(first.status, 200, JSON.stringify(first.body))
    assert.deepEqual((({ ai, version }) => ({ ai, version }))(medicalDocumentSchema.parse(first.body)), {
      ai: 'extracted',
      version: 2,
    })
    assert.deepEqual(await labsOf(doc.id), [
      {
        code: 'bilirubin',
        value: 34.2,
        unit: 'µmol/L',
        source: 'ocr',
        status: 'approved',
        approved_by: doctor.id,
        sampled_at: '2026-12-01',
      },
    ])
    const [{ envelope }] = await eventsOf(doc.id)
    const [{ id: labId }] = await q('SELECT id FROM lab_results WHERE document_id = $1', [doc.id])
    assert.deepEqual(
      [envelope.aggregateId, envelope.patientId, envelope.payload.labResultIds, envelope.actor],
      [doc.id, p.id, [labId], { kind: 'staff', id: doctor.id }],
    )
    const read = await extraction(doctor.token, doc.id)
    assert.deepEqual(Object.fromEntries(read.values.map((v) => [v.key, v.decision])), {
      alt: 'pending',
      bilirubin: 'approved',
      creatinine: 'pending',
    })

    const stale = await decide(doctor.token, doc.id, {
      version: 1,
      sampledAt: '2026-12-01',
      decisions: [{ valueId: doc.v.alt, action: 'reject' }],
    })
    assert.equal(stale.status, 409)
    assert.equal(codeOf(stale), 'VERSION_CONFLICT')

    const last = await decide(doctor.token, doc.id, {
      version: 2,
      sampledAt: '2026-12-01',
      decisions: [
        { valueId: doc.v.alt, action: 'reject' },
        { valueId: doc.v.creatinine, action: 'reject' },
      ],
    })
    assert.equal(last.status, 200, JSON.stringify(last.body))
    assert.deepEqual([last.body.ai, last.body.version], ['approved', 3])
    assert.equal((await labsOf(doc.id)).length, 1)
    assert.equal((await eventsOf(doc.id)).length, 1)
    const audit = await q(
      "SELECT outcome, actor_id, actor_role FROM audit_events WHERE action = 'document.review' AND target_id = $1",
      [doc.id],
    )
    assert.deepEqual(audit, [
      { outcome: 'ok', actor_id: doctor.id, actor_role: 'doctor' },
      { outcome: 'ok', actor_id: doctor.id, actor_role: 'doctor' },
    ])
    const again = await decide(doctor.token, doc.id, approveBili(doc, { version: 3 }))
    assert.equal(codeOf(again), 'INVALID_TRANSITION')
  })

  test('every value rejected → document rejected, nothing in the record, no event', async () => {
    const p = await insertPatient(teamA)
    const doc = await sheet(p.id, { name: p.name, dob: '1999-01-01' }) // a wrong sheet can still be rejected
    const res = await decide(doctor.token, doc.id, {
      version: 1,
      sampledAt: '2026-12-01',
      decisions: Object.values(doc.v).map((valueId) => ({ valueId, action: 'reject' })),
    })
    assert.equal(res.status, 200, JSON.stringify(res.body))
    assert.equal(res.body.ai, 'rejected')
    assert.deepEqual(await labsOf(doc.id), [])
    assert.deepEqual(await eventsOf(doc.id), [])
  })

  test('unit missing, sampledAt missing → 400 VALIDATION_FAILED; sampledAt is the reviewer’s, not the sheet’s', async () => {
    const p = await insertPatient(teamA)
    const doc = await sheet(p.id, { name: p.name, dob: DOB })
    const { sampledAt: _s, ...noDate } = approveBili(doc)
    for (const body of [
      noDate,
      approveBili(doc, { decisions: [{ valueId: doc.v.bilirubin, action: 'approve' }] }),
      approveBili(doc, { decisions: [{ valueId: doc.v.bilirubin, action: 'approve', unit: 'U/L' }] }),
    ]) {
      const res = await decide(doctor.token, doc.id, body)
      assert.equal(res.status, 400, JSON.stringify(body))
      assert.equal(codeOf(res), 'VALIDATION_FAILED')
    }
    assert.deepEqual(await labsOf(doc.id), [])
    assert.equal((await decide(doctor.token, doc.id, approveBili(doc, { sampledAt: '2026-11-30' }))).status, 200)
    assert.equal((await labsOf(doc.id))[0].sampled_at, '2026-11-30')
  })

  test('MELD-group creatinine needs dialysis (HZ-20)', async () => {
    const p = await insertPatient(teamA, { dob: '2000-01-01' })
    const doc = await sheet(p.id, { name: p.name, dob: '2000-01-01' })
    const cre = { valueId: doc.v.creatinine, action: 'approve', unit: 'mg/dL' }
    const res = await decide(doctor.token, doc.id, approveBili(doc, { decisions: [cre] }))
    assert.equal(res.status, 400)
    assert.equal(res.body.details[0].path, 'decisions.0.dialysis')
    const ok = await decide(doctor.token, doc.id, approveBili(doc, { decisions: [{ ...cre, dialysis: true }] }))
    assert.equal(ok.status, 200, JSON.stringify(ok.body))
    const [row] = await q('SELECT value, dialysis FROM lab_results WHERE document_id = $1', [doc.id])
    assert.deepEqual(row, { value: 88.4, dialysis: true })
  })

  test('caregiver, nurse of another team, unknown document → 403 SCOPE_DENIED', async () => {
    const p = await insertPatient(teamA)
    const doc = await sheet(p.id, { name: p.name, dob: DOB })
    await account(`Mẹ ${uniq()}`, [p.id])
    const [{ id: userId }] = await q('SELECT user_id AS id FROM patient_links WHERE patient_id = $1', [p.id])
    const caregiver = (await db.transaction((tx) => tokenService.startPatientSession(tx, userId, new Date())))
      .accessToken
    const nurseB = (await staffUser('nurse', teamB)).token
    for (const [token, id] of [
      [caregiver, doc.id],
      [nurseB, doc.id],
      [doctor.token, randomUUID()],
    ]) {
      const res = await decide(token, id, approveBili(doc))
      assert.equal(res.status, 403)
      assert.equal(codeOf(res), 'SCOPE_DENIED')
    }
    assert.deepEqual(await labsOf(doc.id), [])
  })
})

describe('identity check (HZ-18, D21)', () => {
  test('mismatched name, DOB or code → 409 IDENTITY_MISMATCH even when ticked; nothing written', async () => {
    const p = await insertPatient(teamA)
    for (const identity of [
      { name: 'LÊ VĂN KHÁC', dob: DOB },
      { name: p.name, dob: '2023-05-05' },
      { name: p.name, code: 'GN-0001' },
    ]) {
      const doc = await sheet(p.id, identity)
      await refused(doc, approveBili(doc, { identityConfirmed: true }))
      const read = await extraction(doctor.token, doc.id)
      assert.equal(read.identityCheck.blocked, true)
    }
    const denied = await q(
      "SELECT count(*)::int AS n FROM audit_events WHERE action = 'document.review' AND outcome = 'denied' AND patient_id = $1",
      [p.id],
    )
    assert.equal(denied[0].n, 3)
  })

  test('server-made codes (AF-02): another record’s code → 409; this record’s code → approved without a tick', async () => {
    const p = await insertPatient(teamA, { code: 'ND2-900001' })
    const other = await sheet(p.id, { name: p.name, code: 'ND2-900002' })
    const wrong = (await extraction(doctor.token, other.id)).identityCheck
    assert.deepEqual([wrong.code, wrong.codeOutside, wrong.blocked], ['mismatch', false, true])
    await refused(other, approveBili(other, { identityConfirmed: true }))
    const own = await sheet(p.id, { name: p.name, code: 'nd2-900001' })
    const right = (await extraction(doctor.token, own.id)).identityCheck
    assert.deepEqual([right.code, right.blocked, right.needsTick], ['match', false, false])
    assert.equal((await decide(doctor.token, own.id, approveBili(own))).status, 200)
  })

  test('name only (DOB/code not printed) → needs the identity tick', async () => {
    const p = await insertPatient(teamA)
    const doc = await sheet(p.id, { name: p.name })
    assert.equal((await extraction(doctor.token, doc.id)).identityCheck.needsTick, true)
    const res = await decide(doctor.token, doc.id, approveBili(doc))
    assert.equal(res.status, 400)
    assert.equal(res.body.details[0].path, 'identityConfirmed')
    assert.equal((await decide(doctor.token, doc.id, approveBili(doc, { identityConfirmed: true }))).status, 200)
  })
})

describe('mother name only, DOB/code unsure (D26)', () => {
  test('caregiver with 1 record → tick required, then approved', async () => {
    const mother = `Nguyễn Thị ${uniq()}`
    const p = await insertPatient(teamA)
    await account(mother, [p.id])
    const doc = await sheet(p.id, { name: `CON BÀ ${mother.toUpperCase()}` })
    const read = await extraction(doctor.token, doc.id)
    assert.deepEqual(
      (({ nameVia, blocked, needsTick, parentOnly }) => ({ nameVia, blocked, needsTick, parentOnly }))(
        read.identityCheck,
      ),
      {
        nameVia: 'parent',
        blocked: false,
        needsTick: true,
        parentOnly: { siblings: [], othersOutOfScope: 0, undetermined: false },
      },
    )
    assert.equal((await decide(doctor.token, doc.id, approveBili(doc))).status, 400)
    assert.equal((await decide(doctor.token, doc.id, approveBili(doc, { identityConfirmed: true }))).status, 200)
  })

  test('sibling linked to the same account, in the reviewer scope → refused; read names the sibling', async () => {
    const mother = `Nguyễn Thị ${uniq()}`
    const p = await insertPatient(teamA)
    const sibling = await insertPatient(teamA)
    await account(mother, [p.id, sibling.id])
    const doc = await sheet(p.id, { name: `CON BÀ ${mother}` })
    await refused(doc, approveBili(doc, { identityConfirmed: true }))
    const { identityCheck } = await extraction(doctor.token, doc.id)
    assert.equal(identityCheck.blocked, true)
    assert.deepEqual(identityCheck.parentOnly, {
      siblings: [{ id: sibling.id, code: identityCheck.parentOnly.siblings[0].code, name: sibling.name, dob: DOB }],
      othersOutOfScope: 0,
      undetermined: false,
    })
  })

  test('sibling linked via another account with the same name, outside the reviewer scope → refused, only counted', async () => {
    const mother = `Nguyễn Thị ${uniq()}`
    const p = await insertPatient(teamA)
    await account(mother, [p.id])
    const sibling = await insertPatient(teamB)
    await account(mother.toUpperCase(), [sibling.id], 'revoked')
    const doc = await sheet(p.id, { name: `CON BA ${mother}`, birthYear: null })
    await refused(doc, approveBili(doc, { identityConfirmed: true }))
    const { identityCheck } = await extraction(doctor.token, doc.id)
    assert.deepEqual(identityCheck.parentOnly, { siblings: [], othersOutOfScope: 1, undetermined: false })
  })

  test('sibling known only by its emergency contact name → counted, refused', async () => {
    const mother = `Nguyễn Thị ${uniq()}`
    const p = await insertPatient(teamA)
    await account(mother, [p.id])
    await insertPatient(teamB, { contact: mother })
    const doc = await sheet(p.id, { name: `CON BÀ ${mother}` })
    await refused(doc, approveBili(doc, { identityConfirmed: true }))
  })

  test('DOB printed and matching → the count does not apply (only DOB/code unsure is counted)', async () => {
    const mother = `Nguyễn Thị ${uniq()}`
    const p = await insertPatient(teamA)
    const sibling = await insertPatient(teamA)
    await account(mother, [p.id, sibling.id])
    const doc = await sheet(p.id, { name: `CON BÀ ${mother}`, dob: DOB })
    const res = await decide(doctor.token, doc.id, approveBili(doc))
    assert.equal(res.status, 200, JSON.stringify(res.body))
  })

  test('count cannot be made (unreadable emergency contact anywhere) → treated as ≥ 2, refused', async () => {
    const mother = `Nguyễn Thị ${uniq()}`
    const p = await insertPatient(teamA)
    await account(mother, [p.id])
    const broken = await insertPatient(teamB)
    await q("UPDATE patients SET emergency_contact_enc = 'not-a-ciphertext' WHERE id = $1", [broken.id])
    try {
      const doc = await sheet(p.id, { name: `CON BÀ ${mother}` })
      await refused(doc, approveBili(doc, { identityConfirmed: true }))
      assert.equal((await extraction(doctor.token, doc.id)).identityCheck.parentOnly.undetermined, true)
    } finally {
      await q('UPDATE patients SET emergency_contact_enc = NULL WHERE id = $1', [broken.id])
    }
  })
})

describe('aiReading withdrawn (FR-1604, SRS 4.1d, D7 — đề xuất, chờ pháp chế + khoa, OQ-027; HZ-51)', () => {
  const valuesOf = async (id) =>
    Object.fromEntries(
      (await q('SELECT key, decision FROM extracted_values WHERE document_id = $1', [id])).map((v) => [
        v.key,
        v.decision,
      ]),
    )
  const withdrawalAudit = (id) =>
    q(
      "SELECT actor_kind, actor_name, outcome, reason, detail FROM audit_events WHERE action = 'document.aiWithdrawal' AND target_id = $1",
      [id],
    )
  const apply = (patientId, at) => db.transaction((tx) => applyAiReadingWithdrawal(tx, audit, patientId, at))

  test('facade: unapproved values discarded, ai none, approved lab_results untouched, withdrawal time audited', async () => {
    const p = await insertPatient(teamA)
    const doc = await sheet(p.id, { name: p.name, dob: DOB })
    assert.equal((await decide(doctor.token, doc.id, approveBili(doc))).status, 200)
    const before = await labsOf(doc.id)
    // Consent still valid → no-op.
    assert.equal(await apply(p.id, new Date()), 0)
    assert.deepEqual(await docOf(doc.id), { ai: 'extracted', version: 2 })
    await withdraw(p.id)
    const at = new Date('2026-12-20T03:00:00.000Z')
    assert.equal(await apply(p.id, at), 1)
    assert.deepEqual(await docOf(doc.id), { ai: 'none', version: 3 })
    assert.deepEqual(await valuesOf(doc.id), { bilirubin: 'approved' })
    assert.deepEqual(await labsOf(doc.id), before)
    assert.deepEqual(await withdrawalAudit(doc.id), [
      {
        actor_kind: 'system',
        actor_name: 'labs.aiReadingWithdrawal',
        outcome: 'ok',
        reason: 'aiReading withdrawn at 2026-12-20T03:00:00.000Z: ai extracted -> none, 2 unapproved values discarded',
        detail: { count: 2 },
      },
    ])
    // Applied once: a second call finds nothing left.
    assert.equal(await apply(p.id, at), 0)
  })

  test('nothing decided yet → the whole read is removed', async () => {
    const p = await insertPatient(teamA)
    const doc = await sheet(p.id, { name: p.name, dob: DOB })
    await withdraw(p.id)
    await apply(p.id, new Date())
    assert.deepEqual(await valuesOf(doc.id), {})
    assert.deepEqual(await q('SELECT 1 FROM document_extractions WHERE document_id = $1', [doc.id]), [])
  })

  test('decisions after withdrawal → 403 CONSENT_REQUIRED; the unapproved values are discarded, nothing approved', async () => {
    const p = await insertPatient(teamA)
    const doc = await sheet(p.id, { name: p.name, dob: DOB })
    await withdraw(p.id)
    const res = await decide(doctor.token, doc.id, approveBili(doc))
    assert.equal(res.status, 403)
    assert.equal(codeOf(res), 'CONSENT_REQUIRED')
    assert.deepEqual(await labsOf(doc.id), [])
    assert.deepEqual(await eventsOf(doc.id), [])
    assert.equal((await docOf(doc.id)).ai, 'none')
    assert.deepEqual(await valuesOf(doc.id), {})
    assert.equal((await withdrawalAudit(doc.id)).length, 1)
    const [denied] = await q(
      "SELECT outcome, reason FROM audit_events WHERE action = 'document.review' AND target_id = $1",
      [doc.id],
    )
    assert.deepEqual(denied, { outcome: 'denied', reason: 'no aiReading consent' })
  })

  test('extraction read after withdrawal → ai none, no values', async () => {
    const p = await insertPatient(teamA)
    const doc = await sheet(p.id, { name: p.name, dob: DOB })
    await withdraw(p.id)
    const read = await extraction(doctor.token, doc.id)
    assert.equal(read.ai, 'none')
    assert.deepEqual(read.values, [])
    assert.equal(read.identity, null)
    assert.deepEqual(await valuesOf(doc.id), {})
  })
})
