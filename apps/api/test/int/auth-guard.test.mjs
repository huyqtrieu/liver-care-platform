// M1-L7: JWT guard + @RequirePerm fail-closed (FR-1006, FR-1002, FR-1008, NFR-014, SEC-02). Synthetic accounts only.
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, afterEach, beforeAll, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { Controller, Get } = require('@nestjs/common')
const { PATH_METADATA } = require('@nestjs/common/constants')
const { ModulesContainer } = require('@nestjs/core')
const { JwtService } = require('@nestjs/jwt')
const { Test } = require('@nestjs/testing')
const { errorEnvelopeSchema } = require('@liver-care/contracts')

// FR-1006: the only routes reachable without a token.
const PUBLIC_ROUTES = [
  '/health',
  // M5-R4: for the hospital's monitoring; the WAF lets only its address in (FR-1006, NFR-061).
  '/health/alerts',
  '/v1/auth/staff/login',
  '/v1/auth/staff/mfa',
  '/v1/auth/refresh',
  // M2-L8b: caregiver sign-in by SMS code (FR-1005).
  '/v1/auth/patient/otp',
  '/v1/auth/patient/otp/verify',
  // M2-L14: the staff activation link (FR-1004), GET + POST.
  '/v1/auth/activation/:token',
  '/v1/auth/activation/:token',
  // M4-L7b: chữ ký của nền tảng video — SRS deviation FR-1006 (C-20).
  '/v1/video/webhook',
  // M5-L17a: takes a phone off the push list after a sign-out without a network; a random key, removes only (D-27).
  '/v1/push-tokens/remove',
]
// M2-L4a: self-service routes that need a valid token but no role permission (@Authenticated(), metadata
// `isAuthenticated`). Owner decision at approve-trd, an exception to the @RequirePerm convention (ARC-03).
const AUTHENTICATED_ROUTES = ['/v1/me', '/v1/me/push-token', '/v1/auth/logout', '/v1/auth/reauth']
// M2-L3: the only route whose guard waives access expiry and idle (@Reauth(), metadata `isReauth`).
const REAUTH_ROUTES = ['/v1/auth/reauth']
// M3.8a: routes behind the AI gate (@AiGate(), metadata `isAiGate`) — 503 before auth (FR-407).
const AI_GATE_ROUTES = ['/v1/documents/:id/extract']
const T0 = new Date('2026-12-23T09:00:00.000Z').getTime()

/** A route that forgot @RequirePerm: must answer 403 even with a valid token. */
class BareController {
  get() {
    return { leaked: true }
  }
}
Controller('bare')(BareController)
Get()(BareController.prototype, 'get', Object.getOwnPropertyDescriptor(BareController.prototype, 'get'))

let app
let url
let clock
let db
let tokenService

const q = async (text, params) => (await db.$client.query(text, params)).rows
const get = async (path, token) => {
  const res = await fetch(`${url}${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} })
  return { status: res.status, body: await res.json() }
}
const reasonOf = (body) => body.details?.find((d) => d.path === 'reason')?.code

/** Staff member + live session; returns ids and the issued tokens (signed at the current fake clock). */
const signIn = async (role = 'doctor') => {
  const [staff] = await q(
    "INSERT INTO staff_users (username, role, name, status) VALUES ($1, $2, 'NV Tổng Hợp', 'active') RETURNING id",
    [`u_${randomUUID()}`, role],
  )
  const tokens = await db.transaction((tx) => tokenService.startSession(tx, staff.id, clock.now()))
  const [session] = await q('SELECT id FROM staff_sessions WHERE staff_id = $1', [staff.id])
  return { staffId: staff.id, sessionId: session.id, ...tokens }
}

beforeAll(async () => {
  process.env.DATABASE_URL = inject('databaseUrl')
  const { AppModule } = require('../../dist/app.module.js')
  const { configureApp } = require('../../dist/app.setup.js')
  ;({ clock } = require('../../dist/platform/clock.js'))
  const { DB } = require('../../dist/platform/db.js')
  const { TokenService } = require('../../dist/modules/identity/index.js')
  const moduleRef = await Test.createTestingModule({ imports: [AppModule], controllers: [BareController] }).compile()
  app = configureApp(moduleRef.createNestApplication({ logger: false }))
  await app.listen(0, '127.0.0.1')
  url = await app.getUrl()
  db = app.get(DB)
  tokenService = app.get(TokenService)
})
afterEach(() => {
  clock.now = () => new Date()
})
afterAll(() => app?.close())

test('a valid staff token with the route permission passes; without a token or with a bad signature → 401', async () => {
  const { accessToken } = await signIn('doctor')
  assert.equal((await get('/v1/patients', accessToken)).status, 200)
  for (const token of [undefined, `${accessToken.slice(0, -2)}xx`, 'not-a-jwt']) {
    const res = await get('/v1/patients', token)
    assert.equal(res.status, 401)
    assert.equal(errorEnvelopeSchema.parse(res.body).code, 'AUTH_REQUIRED')
  }
})

test('the role permission is checked: admin has no record:read → 403 SCOPE_DENIED, audited', async () => {
  const admin = await signIn('admin')
  const res = await get('/v1/patients', admin.accessToken)
  assert.equal(res.status, 403)
  assert.equal(res.body.code, 'SCOPE_DENIED')
  const audit = await q("SELECT outcome FROM audit_events WHERE action = 'access.denied' AND actor_id = $1", [
    admin.staffId,
  ])
  assert.deepEqual(audit, [{ outcome: 'denied' }])
})

test('a token whose kind is not staff → 401', async () => {
  const { staffId, sessionId } = await signIn('doctor')
  const iat = Math.floor(Date.now() / 1000)
  const forged = await app
    .get(JwtService)
    .signAsync({ sub: staffId, kind: 'patient', jti: sessionId, iat, exp: iat + 900 })
  assert.equal((await get('/v1/patients', forged)).status, 401)
})

test('an expired access token → 401 accessExpired (15 minutes, server clock)', async () => {
  clock.now = () => new Date(T0)
  const { accessToken } = await signIn('doctor')
  clock.now = () => new Date(T0 + 15 * 60_000 - 1)
  assert.equal((await get('/v1/patients', accessToken)).status, 200)
  clock.now = () => new Date(T0 + 15 * 60_000)
  const res = await get('/v1/patients', accessToken)
  assert.equal(res.status, 401)
  assert.equal(reasonOf(res.body), 'accessExpired')
})

test('a revoked session → 401 on the next request, even with an unexpired token', async () => {
  const { accessToken, sessionId } = await signIn('doctor')
  await tokenService.revokeFamily(db, sessionId, new Date())
  assert.equal((await get('/v1/patients', accessToken)).status, 401)
})

test('a locked, invited or deactivated account → 401 and its refresh family is revoked (FR-1008)', async () => {
  for (const status of ['locked', 'invited', 'deactivated']) {
    const s = await signIn('doctor')
    await q('UPDATE staff_users SET status = $1 WHERE id = $2', [status, s.staffId])
    assert.equal((await get('/v1/patients', s.accessToken)).status, 401, status)
    const live = await q('SELECT count(*)::int AS n FROM refresh_tokens WHERE staff_id = $1 AND revoked_at IS NULL', [
      s.staffId,
    ])
    assert.equal(live[0].n, 0, status)
    const [session] = await q('SELECT revoked_at FROM staff_sessions WHERE id = $1', [s.sessionId])
    assert.ok(session.revoked_at, status)
  }
})

test('Me is rebuilt from the DB on every request: a role change applies to the next request', async () => {
  const s = await signIn('doctor')
  assert.equal((await get('/v1/patients', s.accessToken)).status, 200)
  await q("UPDATE staff_users SET role = 'admin' WHERE id = $1", [s.staffId])
  assert.equal((await get('/v1/patients', s.accessToken)).status, 403)
})

test('fail-closed: a route with neither @Public nor @RequirePerm answers 403 to a valid token', async () => {
  const head = await signIn('head')
  const res = await get('/v1/bare', head.accessToken)
  assert.equal(res.status, 403)
  assert.equal(res.body.code, 'SCOPE_DENIED')
})

test('every route is @Public, @RequirePerm or @Authenticated; public, authenticated and AI-gated ones are exactly the lists', () => {
  const routes = []
  for (const mod of app.get(ModulesContainer).values())
    for (const { metatype } of mod.controllers.values()) {
      if (metatype === BareController) continue
      const base = Reflect.getMetadata(PATH_METADATA, metatype)
      for (const name of Object.getOwnPropertyNames(metatype.prototype)) {
        const handler = metatype.prototype[name]
        const path = name === 'constructor' ? undefined : Reflect.getMetadata(PATH_METADATA, handler)
        if (path === undefined) continue
        const full = `/${[base, path].filter((p) => p && p !== '/').join('/')}`
        routes.push({
          path: full.startsWith('/health') ? full : `/v1${full}`,
          isPublic: Reflect.getMetadata('isPublic', handler) ?? Reflect.getMetadata('isPublic', metatype),
          perm: Reflect.getMetadata('requirePerm', handler) ?? Reflect.getMetadata('requirePerm', metatype),
          authenticated:
            Reflect.getMetadata('isAuthenticated', handler) ?? Reflect.getMetadata('isAuthenticated', metatype),
          reauth: Reflect.getMetadata('isReauth', handler) ?? Reflect.getMetadata('isReauth', metatype),
          aiGate: Reflect.getMetadata('isAiGate', handler) ?? Reflect.getMetadata('isAiGate', metatype),
        })
      }
    }
  assert.ok(routes.length >= 6)
  for (const r of routes)
    assert.ok(r.isPublic || r.perm || r.authenticated, `${r.path} has none of @Public, @RequirePerm, @Authenticated`)
  const pathsWhere = (key) =>
    routes
      .filter((r) => r[key])
      .map((r) => r.path)
      .sort()
  assert.deepEqual(pathsWhere('isPublic'), [...PUBLIC_ROUTES].sort())
  assert.deepEqual(pathsWhere('authenticated'), [...AUTHENTICATED_ROUTES].sort())
  assert.deepEqual(pathsWhere('reauth'), REAUTH_ROUTES)
  assert.deepEqual(pathsWhere('aiGate'), AI_GATE_ROUTES)
})
