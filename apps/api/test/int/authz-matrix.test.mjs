// M2-L6: every registered route over HTTP — no token → 401 (FR-1006 public list aside), each staff role → allowed or
// 403 SCOPE_DENIED per SRS 6.7 (`grants`, pinned to the SRS by packages/core/src/access-matrix.test.ts). Synthetic only.
// The caregiver role (M2-L8a) signs in with an `active` link to the in-team patient.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { RequestMethod } = require('@nestjs/common')
const { METHOD_METADATA, PATH_METADATA } = require('@nestjs/common/constants')
const { ModulesContainer } = require('@nestjs/core')
const { Test } = require('@nestjs/testing')
const { errorEnvelopeSchema } = require('@liver-care/contracts')
const { grants, PATIENT_SCOPED } = require('@liver-care/core')

const STAFF_ROLES = ['nurse', 'doctor', 'head', 'admin']
const ROLES = [...STAFF_ROLES, 'caregiver']
// @Authenticated() routes that are still staff-only: reauth needs a password + TOTP a caregiver does not have.
const STAFF_ONLY_AUTHENTICATED = ['/v1/auth/reauth']

let app
let url
let db
let tokenService
let routes
let teamId
let patientIn
let patientOut
// M3.8: AI reading on (fake ai-extractor health), so @AiGate() routes reach AuthGuard and the role check.
const extractor = createServer((_req, res) =>
  res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ enabled: true })),
)

const q = async (text, params) => (await db.$client.query(text, params)).rows
const call = async ({ method, path }, token) => {
  const res = await fetch(`${url}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    ...(method !== 'GET' && { body: '{}' }),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : undefined }
}
const withPatient = (route, patientId) => ({ ...route, path: route.path.replace(/:[A-Za-z]+/g, patientId) })

/** Active staff member of `teamId` (nurse/doctor) with a live session; a caregiver linked to `patientIn`. */
const signIn = async (role) => {
  if (role === 'caregiver') {
    const [u] = await q(
      "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, 'active') RETURNING id",
      [`h_${randomUUID()}`],
    )
    await q(
      "INSERT INTO patient_links (user_id, patient_id, relation, basis, level, status) VALUES ($1, $2, 'Mẹ', 'guardian', 'full', 'active')",
      [u.id, patientIn],
    )
    return (await db.transaction((tx) => tokenService.startPatientSession(tx, u.id, new Date()))).accessToken
  }
  const [staff] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`, role],
  )
  if (role === 'nurse' || role === 'doctor')
    await q('INSERT INTO team_members (team_id, staff_id) VALUES ($1, $2)', [teamId, staff.id])
  const tokens = await db.transaction((tx) => tokenService.startSession(tx, staff.id, new Date()))
  return tokens.accessToken
}
const insertPatient = async (team) =>
  (
    await q(
      "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2024-01-01', 'nu', 'Teo đường mật', $2) RETURNING id",
      [`T-${randomUUID()}`, team],
    )
  )[0].id

/** Every controller route with its HTTP method and guard metadata. */
const registeredRoutes = () => {
  const found = []
  for (const mod of app.get(ModulesContainer).values())
    for (const { metatype } of mod.controllers.values()) {
      const base = Reflect.getMetadata(PATH_METADATA, metatype)
      for (const name of Object.getOwnPropertyNames(metatype.prototype)) {
        const handler = metatype.prototype[name]
        const path = name === 'constructor' ? undefined : Reflect.getMetadata(PATH_METADATA, handler)
        if (path === undefined) continue
        const full = `/${[base, path].filter((p) => p && p !== '/').join('/')}`
        const meta = (key) => Reflect.getMetadata(key, handler) ?? Reflect.getMetadata(key, metatype)
        found.push({
          method: RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler)],
          path: full.startsWith('/health') ? full : `/v1${full}`,
          isPublic: !!meta('isPublic'),
          authenticated: !!meta('isAuthenticated'),
          // @RequirePerm stores a list; any one perm passes the guard (M4 D-09).
          perms: meta('requirePerm'),
        })
      }
    }
  return found
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  await new Promise((resolve) => extractor.listen(0, '127.0.0.1', resolve))
  process.env.AI_EXTRACTOR_URL = `http://127.0.0.1:${extractor.address().port}`
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  const { DB } = require('../../dist/platform/db.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile()
  delete process.env.AI_EXTRACTOR_URL
  app = configureApp(moduleRef.createNestApplication({ logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  tokenService = app.get(TokenService)
  routes = registeredRoutes()
  teamId = (await q("INSERT INTO care_teams (name) VALUES ('Nhóm tổng hợp (L6)') RETURNING id"))[0].id
  const otherTeam = (await q("INSERT INTO care_teams (name) VALUES ('Nhóm khác (L6)') RETURNING id"))[0].id
  patientIn = await insertPatient(teamId)
  patientOut = await insertPatient(otherTeam)
  // `/v1/documents/:id` routes take a document id: a pending document sharing the patient's id serves both sweeps.
  await q(
    "INSERT INTO medical_documents (id, patient_id, kind, mime, size, object_key, uploaded_by, uploader_id, idempotency_key) VALUES ($1, $1, 'xetNghiem', 'image/png', 1, $2, 'staff', $3, $3)",
    [patientIn, `documents/${patientIn}/${patientIn}`, randomUUID()],
  )
  // `aiReading` on the in-team patient, so a granted role on the extract route gets past the consent gate too.
  const [guardian] = await q(
    "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Đồng Ý', 'x', $1, 'active') RETURNING id",
    [`h_${randomUUID()}`],
  )
  await q(
    `INSERT INTO consents (patient_id, kind, granted, notice_version, by_user_id, by_basis, channel, at)
     VALUES ($1, 'aiReading', true, 'TB-2026.1', $2, 'guardian', 'app', now())`,
    [patientIn, guardian.id],
  )
})
afterAll(async () => {
  await app?.close()
  extractor.closeAllConnections()
  extractor.close()
})

test('the route table is what this file covers: public, authenticated or one @RequirePerm each', () => {
  assert.ok(routes.length >= 8)
  for (const r of routes) {
    assert.ok(r.method, `${r.path} has an HTTP method`)
    assert.equal([r.isPublic, r.authenticated, !!r.perms].filter(Boolean).length, 1, `${r.method} ${r.path}`)
    if (r.perms) assert.ok(Array.isArray(r.perms) && r.perms.length > 0, `${r.method} ${r.path} perms is a list`)
  }
  // D-09: create and transition are shared by caregivers and staff, so either perm passes the guard.
  for (const path of ['/v1/appointments', '/v1/appointments/:id/status'])
    assert.deepEqual(
      routes.find((r) => r.method === 'POST' && r.path === path)?.perms,
      ['appointment:request', 'appointment:manage'],
      path,
    )
  // M4-L7a: the video token needs `video:join` only (D-35: break-glass and `head` join through `can()`).
  assert.deepEqual(routes.find((r) => r.method === 'POST' && r.path === '/v1/appointments/:id/video-token')?.perms, [
    'video:join',
  ])
})

test('FR-1006: every non-public route answers 401 AUTH_REQUIRED without a token', async () => {
  for (const route of routes.filter((r) => !r.isPublic)) {
    const res = await call(withPatient(route, patientIn))
    assert.equal(res.status, 401, `${route.method} ${route.path}`)
    assert.equal(errorEnvelopeSchema.parse(res.body).code, 'AUTH_REQUIRED', `${route.method} ${route.path}`)
  }
})

// Roles times routes: grows with every new route, so it gets more than the default 5 s.
test('SRS 6.7: each role on each route → past the guard when granted, else 403 SCOPE_DENIED', async () => {
  for (const role of ROLES)
    for (const route of routes.filter((r) => !r.isPublic)) {
      const label = `${role} ${route.method} ${route.path}`
      // A fresh session per call: logout revokes the one it runs on.
      const res = await call(withPatient(route, patientIn), await signIn(role))
      // Granted: anything but 401/403 (an empty body may well be 400 — the guard let it through).
      const staffOnly = role === 'caregiver' && STAFF_ONLY_AUTHENTICATED.includes(route.path)
      if ((route.authenticated && !staffOnly) || route.perms?.some((perm) => grants[role].includes(perm))) {
        assert.ok(![401, 403].includes(res.status), `${label} → ${res.status}`)
        continue
      }
      assert.equal(res.status, 403, label)
      assert.equal(errorEnvelopeSchema.parse(res.body).code, 'SCOPE_DENIED', label)
    }
}, 30_000)

test('FR-1006: admin is denied every clinical (patient-scoped) route', async () => {
  const clinical = routes.filter((r) => r.perms?.some((perm) => PATIENT_SCOPED.includes(perm)))
  assert.ok(clinical.length > 0)
  for (const route of clinical) {
    const res = await call(withPatient(route, patientIn), await signIn('admin'))
    assert.equal(res.status, 403, `${route.method} ${route.path}`)
  }
})

test('FR-903: a patient outside the team is 404 for nurse and doctor (OQ-083 proposal), visible to head', async () => {
  // `/v1/me/...` routes act for the caller's own links (caregivers, M2-L17): staff get 403 there, not a scope 404.
  // `/v1/documents/:id` takes a document id, not a patient id: its scope is covered by labs-upload.test.mjs (M3.3b).
  // Document routes answer 403 SCOPE_DENIED (FR-1104), not the OQ-083 404: covered by labs-view.test.mjs (M3.4).
  // Lab results answer 403 SCOPE_DENIED as documents do: covered by labs-manual.test.mjs (M3.10a, M3.10b).
  // `/v1/appointments/:id` takes an appointment id, not a patient id: its IDOR cases are in appointments-read (M4-L5).
  // `/v1/alerts/:id` takes an alert id: its scope cases are in alerts.test.mjs (M5-L3).
  // `/v1/symptom-reports/:id/review` takes a report id: triage-review.test.mjs (M5-L7b).
  // Only caregivers send symptom reports, so staff get 403 there: triage-submit.test.mjs (M5-L6b).
  const byId = routes.filter(
    (r) =>
      r.perms?.some((perm) => PATIENT_SCOPED.includes(perm)) &&
      /:[A-Za-z]+/.test(r.path) &&
      !r.path.startsWith('/v1/me/') &&
      !r.path.startsWith('/v1/documents/') &&
      !r.path.endsWith('/documents') &&
      !r.path.endsWith('/lab-results') &&
      !r.path.startsWith('/v1/lab-results/') &&
      !r.path.startsWith('/v1/appointments/') &&
      !r.path.startsWith('/v1/alerts/') &&
      !r.path.startsWith('/v1/symptom-reports/') &&
      !(r.method === 'POST' && r.path === '/v1/patients/:id/symptoms'),
  )
  assert.ok(byId.length > 0)
  for (const route of byId) {
    for (const role of ['nurse', 'doctor', 'caregiver']) {
      const res = await call(withPatient(route, patientOut), await signIn(role))
      assert.equal(res.status, 404, `${role} ${route.path}`)
      assert.equal(res.body.code, 'NOT_FOUND')
    }
    assert.equal((await call(withPatient(route, patientOut), await signIn('head'))).status, 200, route.path)
  }
})
