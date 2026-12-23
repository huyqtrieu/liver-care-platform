import {
  type PageQuery,
  type PatientDetail,
  type PatientList,
  type PatientSummary,
  pageQuerySchema,
  patientDetailSchema,
  patientListSchema,
} from '@liver-care/contracts'
import { authPolicy, can, canManageUser, hasPerm, type Perm } from './access'
import { ageMonths, maskPhone } from './format'
import { type IdentityCheck, identityCheck, normName } from './identity'
import { auditGroupOf } from './labels'
import { isDuplicate, labMeta } from './labs'
import { meld3 } from './meld'
import * as seed from './mock'
import { peld } from './peld'
import { AccountStatusError, AuthError, auth, ForbiddenError, RateLimitedError } from './session'
import type { LinkStatus } from './signInNotice'
import { severityRank, triage } from './triage'
import type {
  AccessGrant,
  AccountStatus,
  Appointment,
  Assessment,
  AuditEvent,
  AuditGroup,
  CareTeam,
  ClinicalNote,
  Complication,
  Consent,
  ConsentKind,
  Donor,
  DoseLog,
  ExtractedLab,
  GrowthEntry,
  LabKey,
  LinkBasis,
  Me,
  MedicalDocument,
  MedicalHistory,
  Medication,
  Message,
  Patient,
  PatientLink,
  PatientUser,
  ScoreKind,
  Severity,
  StaffRole,
  StaffUser,
  SymptomReport,
  TransplantStep,
} from './types'

// shortcut: in-memory mock backend with fake latency; swap for a real HTTP client when the API exists.

const db = {
  patients: structuredClone(seed.patients),
  reports: structuredClone(seed.reports),
  meds: structuredClone(seed.medications),
  doses: [] as DoseLog[],
  messages: structuredClone(seed.messages),
  staff: structuredClone(seed.staff),
  teams: structuredClone(seed.teams),
  patientUsers: structuredClone(seed.patientUsers),
  links: structuredClone(seed.links),
  consents: structuredClone(seed.consents),
  invites: structuredClone(seed.invites),
  grants: structuredClone(seed.accessGrants),
  audit: structuredClone(seed.audit),
  notes: structuredClone(seed.notes),
  documents: structuredClone(seed.documents),
  appointments: structuredClone(seed.appointments),
  /** [mock] failed sign-ins per staff id. [backend] per account and per IP, server-side. */
  fails: new Map<string, number>(),
  // Lock-until for usernames that do not exist, so lockout looks the same as for real accounts.
  ghostLocks: new Map<string, string>(),
  /** [mock] pending OTP per normalised phone. [backend] hashed code with a 5-min TTL. */
  otp: new Map<string, { tries: number }>(),
  /** [mock] send times per normalised phone (60 s gap, 5 an hour, as the API of M2-L8b). */
  otpSends: new Map<string, number[]>(),
  /** Password passed, waiting for the TOTP code: challengeId → staff id. */
  challenges: new Map<string, string>(),
}

// [mock] demo secrets shown in a dev hint; [backend] argon2id hashes, encrypted TOTP secrets, SMS gateway.
export const demo = { password: 'Demo@2026', totp: '123456', otp: '000000', inviteKey: 'DEMO-KEY' }

let failNext = false
/** Demo hook: make the next write fail so optimistic rollback can be seen. */
export const simulateFailureOnce = () => (failNext = true)

let latency: number | undefined
/** Tests only: fixed latency (0 = none). Not exported from index. */
export const setMockLatency = (ms: number) => (latency = ms)

const wait = (ms = 500 + Math.random() * 500) => new Promise((r) => setTimeout(r, latency ?? ms))
async function write<T>(fn: () => T): Promise<T> {
  await wait(700)
  if (failNext) {
    failNext = false
    throw new Error('Mất kết nối. Thay đổi chưa được lưu.')
  }
  return fn()
}

let seq = 0
// Mock only (Math.random): staff and team ids are UUIDs like the API's (M1-L17); other entities keep short ids.
const uuidV4 = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
const id = (prefix: string) =>
  prefix === 's' || prefix === 't' ? uuidV4() : `${prefix}${Date.now().toString(36)}${++seq}`
const last = <T>(xs: T[] | undefined) => xs?.[xs.length - 1]
const nowIso = () => new Date().toISOString()
// Prototype Patient → contract shape (FR-1406, M1-L17); missing optional fields become null, version is always 1.
const toSummary = (p: Patient): PatientSummary => ({
  id: p.id,
  code: p.code,
  name: p.name,
  dob: p.dob,
  sex: p.sex,
  bloodGroup: p.bloodGroup ?? null,
  diagnosis: p.diagnosis,
  teamId: p.teamId,
  hospitalCode: null,
  doctorId: p.doctorId ?? null,
  transplantedAt: p.transplantedAt ?? null,
})
const toDetail = (p: Patient): PatientDetail => ({
  ...toSummary(p),
  address: p.address ?? null,
  insuranceNo: p.insuranceNo ?? null,
  kasaiDate: p.kasaiDate ?? null,
  weightKg: p.weightKg ?? null,
  heightCm: p.heightCm ?? null,
  growthZ: p.growthZ ?? null,
  caregiver: p.caregiver ?? null,
  emergencyContact: p.emergencyContact ?? null,
  version: 1,
})
const findPatient = (pid: string) => {
  const p = db.patients.find((x) => x.id === pid)
  if (!p) throw new Error('Không tìm thấy hồ sơ bệnh nhân.')
  return p
}
const findStaff = (sid: string) => {
  const s = db.staff.find((x) => x.id === sid)
  if (!s) throw new Error('Không tìm thấy tài khoản.')
  return s
}
const findDoc = (docId: string) => {
  const d = db.documents.find((x) => x.id === docId)
  if (!d) throw new Error('Không tìm thấy tài liệu.')
  return d
}
const needReason = (reason: string) => {
  if (!reason.trim()) throw new Error('Nhập lý do.')
}

/* ---------- Principal, guard and audit ---------- */

/** Builds the signed-in principal. [backend] derives the same from the access token on every request. */
function toMe(u: StaffUser | PatientUser): Me {
  if ('role' in u) {
    const now = new Date()
    const grants = db.grants.filter((g) => g.userId === u.id && new Date(g.expiresAt) > now)
    return {
      id: u.id,
      kind: 'staff',
      name: u.name,
      role: u.role,
      title: u.title,
      status: u.status,
      teamIds: [...u.teamIds],
      links: [],
      grants: structuredClone(grants),
    }
  }
  const links = structuredClone(db.links.filter((l) => l.userId === u.id && l.status === 'active'))
  const me: Me = {
    id: u.id,
    kind: 'patient',
    name: u.name,
    role: 'caregiver',
    status: u.status,
    teamIds: [],
    links,
    grants: [],
    patientId: links.length === 1 ? links[0].patientId : undefined,
  }
  // GAP-05 (M2-L17): consent per record, from the person who decides for it; before the notice, every such record.
  me.consentPending = links
    .filter((l) => can(me, 'consent:manage', findPatient(l.patientId)))
    .filter(
      (l) =>
        !u.noticeAcceptedAt ||
        !db.consents.some((c) => c.patientId === l.patientId && c.kind === 'care' && c.byUserId === u.id && c.granted),
    )
    .map((l) => l.patientId)
  return me
}

const account = (uid: string): StaffUser | PatientUser | undefined =>
  db.staff.find((s) => s.id === uid) ?? db.patientUsers.find((u) => u.id === uid)

/*
 * Permission + scope check, one line at the top of every api function.
 * [backend] the same can() on every request, scope in the DB query itself; never trust author, role or scope from the client.
 */
function guard(perm: Perm | Perm[], pid?: string): Me {
  const me = auth.get()
  if (!me) throw new AuthError('Phiên đăng nhập đã hết hạn.')
  // [mock] Locking or deactivating ends sessions: the next call of that account signs it out. [backend] revoke refresh tokens.
  const acct = account(me.id)
  if (acct && acct.status !== 'active') {
    auth.set(undefined)
    throw new AuthError('Phiên đăng nhập đã hết hạn.')
  }
  const perms = Array.isArray(perm) ? perm : [perm]
  const p = pid ? findPatient(pid) : undefined
  // No pid: list endpoints that filter rows with inScope afterwards, so the role grant is enough here.
  if (!perms.some((x) => (pid ? can(me, x, p) : hasPerm(me, x)))) {
    log('access.denied', { patientId: pid, detail: { perm: perms.join(',') } }, 'denied')
    const read = pid && perms.every((x) => x === 'record:read' || x === 'note:read')
    throw new ForbiddenError(read ? 'Bạn không có quyền xem hồ sơ này.' : 'Bạn không có quyền thực hiện thao tác này.')
  }
  return me
}

/** Lists filter silently; single records throw (guard). */
const inScope = <T extends { patientId: string }>(rows: T[], perm: Perm = 'record:read') => {
  const me = auth.get()
  return rows.filter((r) => can(me, perm, findPatient(r.patientId)))
}

/*
 * [mock] db.audit array, client clock.
 * [backend] append-only table written in the same transaction as the action, server clock, no UPDATE/DELETE grant,
 * kept ≥ 10 years; hash chain (prevHash) is P1.
 */
function log(action: string, e: Partial<AuditEvent> = {}, outcome: AuditEvent['outcome'] = 'ok'): void {
  const me = auth.get()
  const actorId = e.actorId ?? me?.id ?? ''
  const isStaff = db.staff.some((s) => s.id === actorId)
  db.audit.push({
    id: id('e'),
    at: nowIso(),
    outcome,
    action,
    actorId,
    actorName: me?.name ?? '',
    actorRole: me?.role ?? 'caregiver',
    patientCode: e.patientId ? db.patients.find((p) => p.id === e.patientId)?.code : undefined,
    device: isStaff ? 'Chrome · Windows' : 'Ứng dụng',
    ...e,
  })
}
const actorOf = (u: StaffUser | PatientUser) => ({
  actorId: u.id,
  actorName: u.name,
  actorRole: 'role' in u ? u.role : ('caregiver' as const),
})

const lastView = new Map<string, number>()
/** record.view at most once per actor and patient every 15 min; the screen groups the rest. */
function logView(me: Me, pid: string) {
  const k = `${me.id}|${pid}`
  if (Date.now() - (lastView.get(k) ?? 0) < 15 * 60_000) return
  lastView.set(k, Date.now())
  log('record.view', { patientId: pid })
}

/** Latest consent row of that kind decides; none = not granted. */
function consentOk(pid: string, kind: ConsentKind): boolean {
  for (let i = db.consents.length - 1; i >= 0; i--) {
    const c = db.consents[i]
    if (c.patientId === pid && c.kind === kind) return c.granted
  }
  return false
}

function writeConsents(
  me: Me,
  pid: string,
  c: Partial<Record<ConsentKind, boolean>>,
  byBasis: LinkBasis | 'staff',
  childAgreed?: boolean,
) {
  for (const kind of Object.keys(c) as ConsentKind[]) {
    const granted = c[kind]
    if (granted === undefined) continue
    db.consents.push({
      id: id('cs'),
      patientId: pid,
      kind,
      granted,
      noticeVersion: 'TB-2026.1',
      byUserId: me.id,
      byBasis,
      childAgreed: byBasis === 'guardian' ? childAgreed : undefined,
      channel: me.kind === 'staff' ? 'paper' : 'app',
      at: nowIso(),
    })
    log(granted ? 'consent.grant' : 'consent.withdraw', { patientId: pid, detail: { kind } })
  }
}

const setStatus = (u: StaffUser, s: AccountStatus) => {
  u.status = s
  u.active = s === 'active' // deprecated alias, still read by the old admin screen
}
const ELEVATED: StaffRole[] = ['head', 'admin']
const CLINICAL: StaffRole[] = ['doctor', 'nurse']
const isLastAdmin = (u: StaffUser) =>
  u.role === 'admin' &&
  u.status === 'active' &&
  db.staff.filter((s) => s.role === 'admin' && s.status === 'active').length === 1

/** Keeps CareTeam.memberIds and StaffUser.teamIds in step. */
function setTeams(u: StaffUser, teamIds: string[]) {
  u.teamIds = [...teamIds]
  for (const t of db.teams) {
    const has = t.memberIds.includes(u.id)
    if (teamIds.includes(t.id) && !has) t.memberIds.push(u.id)
    if (!teamIds.includes(t.id) && has) t.memberIds = t.memberIds.filter((m) => m !== u.id)
  }
}

/** New single-use invite; older unused ones for the same account stop working. */
function newInvite(userId: string, by: string): string {
  for (const i of db.invites) if (i.userId === userId) i.used = true
  const base = `demo-${userId}`
  const token = db.invites.some((i) => i.token === base) ? `${base}-${++seq}` : base
  db.invites.push({
    token,
    userId,
    invitedBy: by,
    expiresAt: new Date(Date.now() + authPolicy.inviteTtlHours * 3600_000).toISOString(),
  })
  return token
}
const liveInvite = (token: string) =>
  db.invites.find((i) => i.token === token && !i.used && new Date(i.expiresAt) > new Date())

/** Counts a failed staff sign-in step; the 5th locks the account for 15 min. */
function failStaff(u: StaffUser, action: string): string | undefined {
  log(action, actorOf(u), 'denied')
  const n = (db.fails.get(u.id) ?? 0) + 1
  db.fails.set(u.id, n)
  if (n < authPolicy.failLock || u.status !== 'active') return undefined
  db.fails.delete(u.id)
  setStatus(u, 'locked')
  u.lockedUntil = new Date(Date.now() + authPolicy.failLockMin * 60_000).toISOString()
  log('auth.locked', actorOf(u), 'denied')
  return u.lockedUntil
}

/** 0xxx, 84xxx, +84xxx and the 9 digits typed after a +84 prefix all become 0xxxxxxxxx. */
const normPhone = (phone: string) => {
  const d = phone.replace(/\D/g, '')
  if (/^[1-9]\d{8}$/.test(d)) return `0${d}`
  return d.startsWith('84') ? `0${d.slice(2)}` : d
}

const needsReview = (e: AuditEvent) =>
  !e.reviewedBy &&
  (e.action === 'access.breakGlass' ||
    e.action === 'access.denied' ||
    e.action === 'report.export' ||
    (e.action === 'user.roleChange' && e.detail?.elevated === true))

const patientCountOf = (s: StaffUser) =>
  s.role === 'nurse'
    ? db.patients.filter((p) => s.teamIds.includes(p.teamId)).length
    : s.role === 'doctor' || s.role === 'head'
      ? db.patients.filter((p) => p.doctorId === s.id).length
      : 0

/* ---------- Severity score: PELD under 12 years, MELD 3.0 from 12 (OPTN rule) ---------- */

export function scoreKind(p: Pick<Patient, 'dob'>, when = new Date()): ScoreKind {
  return ageMonths(p.dob, when) < 144 ? 'PELD' : 'MELD'
}

/** Labs from one sampling: within this window of the bilirubin sample. shortcut: 24 h is proposed, the department must confirm. */
const PAIR_WINDOW_MS = 24 * 3600_000

/** Score from the bilirubin sample taken at `at`, pairing other labs by sample date and using age on that date. */
function scoreAt(p: Patient, at: string): number | undefined {
  const t = new Date(at).getTime()
  const v = (key: LabKey) => {
    let best: { d: number; value: number } | undefined
    for (const pt of p.labs[key] ?? []) {
      const d = Math.abs(new Date(pt.at).getTime() - t)
      if (d <= PAIR_WINDOW_MS && (!best || d < best.d)) best = { d, value: pt.value }
    }
    return best?.value
  }
  const when = new Date(t)
  const bili = v('bilirubin'),
    alb = v('albumin'),
    inr = v('inr')
  if (bili === undefined || alb === undefined || inr === undefined) return undefined
  if (scoreKind(p, when) === 'PELD') {
    return peld({ bilirubinUmol: bili, albuminGL: alb, inr, ageMonths: ageMonths(p.dob, when), growthZ: p.growthZ })
  }
  const cr = v('creatinine'),
    na = v('sodium')
  if (cr === undefined || na === undefined) return undefined
  return meld3({ bilirubinUmol: bili, creatinineUmol: cr, albuminGL: alb, sodium: na, inr, female: p.sex === 'nu' })
}

/** Latest score with its kind and sample date, or undefined when inputs are missing. */
export function score(p: Patient): { kind: ScoreKind; value: number; at: string } | undefined {
  const at = last(p.labs.bilirubin)?.at
  const value = at ? scoreAt(p, at) : undefined
  return at === undefined || value === undefined ? undefined : { kind: scoreKind(p, new Date(at)), value, at }
}

export function scoreSeries(p: Patient): { at: string; value: number }[] {
  return (p.labs.bilirubin ?? []).flatMap((pt) => {
    const value = scoreAt(p, pt.at)
    return value === undefined ? [] : [{ at: pt.at, value }]
  })
}

/** Department-facing band, not an allocation rule. MELD and PELD share cut-offs here. */
export function scoreBand(value: number): 'high' | 'moderate' | 'low' {
  if (value >= 20) return 'high'
  if (value >= 10) return 'moderate'
  return 'low'
}

/* ---------- Triage ---------- */

export interface TriageItem {
  report: SymptomReport
  patient: Patient
  severity: Severity
  reasons: string[]
}

const toItem = (report: SymptomReport): TriageItem => ({
  report,
  patient: findPatient(report.patientId),
  ...triage(report),
})

const byUrgency = (a: TriageItem, b: TriageItem) =>
  severityRank[a.severity] - severityRank[b.severity] || b.report.at.localeCompare(a.report.at)

/**
 * Reports that belong in the review queue (FR-204): "no symptoms today" stays out, unless triage flags it anyway
 * (legacy or malformed data, HZ-28). One predicate for the queue, the dashboard counts and patient severity.
 */
export const inQueue = (r: SymptomReport) => !r.noSymptoms || triage(r).severity !== 'stable'

/** Severity of the patient's latest queue-eligible report; 'stable' when none. A no-symptoms check-in never hides it. */
const severityOf = (pid: string): Severity => {
  const latest = db.reports.filter((r) => r.patientId === pid && inQueue(r)).sort((a, b) => b.at.localeCompare(a.at))[0]
  return latest ? triage(latest).severity : 'stable'
}

/* ---------- Fake AI reader (used when no real model is wired in) ---------- */

function fakeExtraction(p: Patient, kind: MedicalDocument['kind'], pages: number) {
  // Nobody read the sheet, so no identity and no sheet date: identityCheck gives 'unsure' (forces the
  // reviewer's tick) and approveDocument asks for the date, instead of green 'Khớp' copied from the record.
  const out = (extracted: NonNullable<MedicalDocument['extracted']>) => ({
    extracted,
    identity: undefined as MedicalDocument['identity'],
    sheetDate: undefined as string | undefined,
  })
  if (kind === 'xetNghiem') {
    const keys: LabKey[] = ['bilirubin', 'albumin', 'inr', 'creatinine', 'plt']
    return out({
      labs: keys.flatMap((key, i) => {
        const latest = last(p.labs[key])
        if (!latest) return []
        const value = Math.round(latest.value * (1 + (i % 2 ? -0.03 : 0.04)) * 100) / 100
        const confidence = i === 3 ? 0.72 : 0.9 + i * 0.015
        return [
          {
            key,
            value,
            confidence,
            sourceText: `${labMeta[key].label}: ${value} ${labMeta[key].unit}`.trim(),
            page: i % Math.max(pages, 1),
          },
        ]
      }),
    })
  }
  if (kind === 'sieuAm')
    return out({
      labs: [],
      findings: 'Gan bờ không đều, nhu mô thô. Không thấy khối khu trú. Lách to nhẹ. Ít dịch ổ bụng.',
    })
  if (kind === 'noiSoi')
    return out({ labs: [], findings: 'Giãn tĩnh mạch thực quản độ I, không dấu đỏ. Niêm mạc dạ dày sung huyết nhẹ.' })
  if (kind === 'toaThuoc') {
    const names = db.meds.filter((m) => m.patientId === p.id && !m.stoppedAt).map((m) => m.name)
    return out({
      labs: [],
      findings: names.length
        ? `Toa gồm: ${names.join(', ')}. Chưa đối chiếu với danh sách thuốc hiện tại.`
        : 'Không đọc được tên thuốc. Bác sĩ đọc trực tiếp bản gốc.',
    })
  }
  return out({ labs: [], findings: 'Không nhận diện được loại tài liệu. Bác sĩ đọc trực tiếp bản gốc.' })
}

type Scored = { score?: { kind: ScoreKind; value: number }; severity: Severity }
type ApproveOpts = { at?: string; verified?: boolean; findings?: string }

/* ---------- API ---------- */

export const api = {
  /* Triage */
  async triageQueue(): Promise<TriageItem[]> {
    await wait()
    guard('symptom:review')
    // A flagged report stays in the queue even if noSymptoms is set (legacy or malformed data).
    return inScope(db.reports.filter(inQueue), 'symptom:review').map(toItem).sort(byUrgency)
  },

  async markReviewed(reportId: string): Promise<void> {
    return write(() => {
      const r = db.reports.find((x) => x.id === reportId)
      if (!r) return
      guard('symptom:review', r.patientId)
      r.status = 'reviewed'
      log('symptom.review', { patientId: r.patientId, targetId: r.id })
    })
  },

  /* Patients */
  async patients(): Promise<(Patient & Scored)[]> {
    await wait()
    const me = guard('record:read')
    return db.patients
      .filter((p) => can(me, 'record:read', p))
      .map((p) => ({ ...p, score: score(p), severity: severityOf(p.id) }))
  },

  async patient(pid: string): Promise<Patient | undefined> {
    await wait()
    if (!db.patients.some((x) => x.id === pid)) return undefined
    const me = guard('record:read', pid)
    logView(me, pid)
    // Copy, so a re-fetch after a write is a new object and React re-renders.
    return structuredClone(findPatient(pid))
  },

  /** What GET /v1/patients returns, parsed by the contract before it leaves the mock, so drift fails a test. */
  async patientPage(query: PageQuery = {}): Promise<PatientList> {
    await wait()
    const me = guard('record:read')
    const { page, pageSize } = pageQuerySchema.parse(query)
    const rows = db.patients.filter((p) => can(me, 'record:read', p))
    return patientListSchema.parse({
      data: rows.slice((page - 1) * pageSize, page * pageSize).map(toSummary),
      pagination: { page, pageSize, totalItems: rows.length, totalPages: Math.ceil(rows.length / pageSize) },
    })
  },

  /** What GET /v1/patients/:id returns, parsed by the contract. */
  async patientDetail(pid: string): Promise<PatientDetail | undefined> {
    await wait()
    if (!db.patients.some((x) => x.id === pid)) return undefined
    const me = guard('record:read', pid)
    logView(me, pid)
    return patientDetailSchema.parse(toDetail(findPatient(pid)))
  },

  async updateProfile(
    pid: string,
    patch: Partial<Pick<Patient, 'address' | 'insuranceNo' | 'caregiver' | 'emergencyContact'>>,
  ): Promise<void> {
    return write(() => {
      guard('profile:edit', pid)
      // Only the four profile fields, whatever the caller sends (FR-108): never teamId or clinical data.
      const allowed = ['address', 'insuranceNo', 'caregiver', 'emergencyContact'] as const
      const fields = allowed.filter((k) => k in patch)
      const p = findPatient(pid)
      for (const k of fields) Object.assign(p, { [k]: patch[k] })
      log('profile.edit', { patientId: pid, detail: { fields: fields.join(',') } })
    })
  },

  async updateHistory(pid: string, history: Omit<MedicalHistory, 'updatedAt' | 'updatedBy'>): Promise<void> {
    return write(() => {
      // Patient side may report history (profile:edit); staff edit it (record:edit).
      const me = guard(['record:edit', 'profile:edit'], pid)
      findPatient(pid).history = { ...history, updatedAt: nowIso(), updatedBy: me.name }
      log('record.edit', { patientId: pid, detail: { fields: 'history' } })
    })
  },

  async addGrowth(pid: string, entry: Omit<GrowthEntry, 'at'>): Promise<GrowthEntry> {
    return write(() => {
      guard(['record:edit', 'symptom:report'], pid)
      const p = findPatient(pid)
      const saved = { ...entry, at: nowIso() }
      p.growth.push(saved)
      p.weightKg = entry.weightKg
      if (entry.heightCm) p.heightCm = entry.heightCm
      log('record.edit', { patientId: pid, detail: { fields: 'growth' } })
      return saved
    })
  },

  /* Symptoms */
  async reportsFor(pid: string): Promise<TriageItem[]> {
    await wait()
    guard('record:read', pid)
    return db.reports
      .filter((r) => r.patientId === pid)
      .map(toItem)
      .sort((a, b) => b.report.at.localeCompare(a.report.at))
  },

  async submitReport(r: Omit<SymptomReport, 'id' | 'status'>): Promise<SymptomReport> {
    return write(() => {
      guard('symptom:report', r.patientId)
      // FR-201, same rule as the contract: noSymptoms ⟺ no signs; a report needs one or the other.
      const hasSigns =
        r.symptoms.length > 0 || r.stoolColor !== undefined || r.urine !== undefined || r.temperature !== undefined
      if (r.noSymptoms && hasSigns)
        throw new Error('"Không có triệu chứng" không đi kèm triệu chứng hay dấu hiệu khác.')
      if (!r.noSymptoms && !hasSigns)
        throw new Error('Chọn ít nhất một triệu chứng, màu phân, nước tiểu hoặc "không có triệu chứng".')
      const saved: SymptomReport = { ...r, id: id('r'), status: 'new' }
      db.reports.push(saved)
      if (r.stoolColor) findPatient(r.patientId).stoolHistory.push({ at: r.at, color: r.stoolColor })
      log('symptom.report', { patientId: r.patientId, targetId: saved.id })
      return saved
    })
  },

  /* Medications & prescriptions */
  async meds(pid: string): Promise<Medication[]> {
    await wait()
    guard('record:read', pid)
    return db.meds.filter((m) => m.patientId === pid && !m.stoppedAt)
  },

  async medHistory(pid: string): Promise<Medication[]> {
    await wait()
    guard('record:read', pid)
    return db.meds.filter((m) => m.patientId === pid)
  },

  async addMed(m: Omit<Medication, 'id' | 'startedAt'>): Promise<Medication> {
    return write(() => {
      guard('med:prescribe', m.patientId)
      const saved = { ...m, id: id('m'), startedAt: nowIso() }
      db.meds.push(saved)
      log('med.prescribe', { patientId: m.patientId, targetId: saved.id })
      return saved
    })
  },

  /** Changing a dose stops the old line and starts a new one, so the history shows the change. */
  async changeMed(medId: string, patch: Pick<Medication, 'dose' | 'times'> & { note?: string }): Promise<Medication> {
    return write(() => {
      const old = db.meds.find((m) => m.id === medId)
      if (!old) throw new Error('Không tìm thấy thuốc.')
      guard('med:prescribe', old.patientId)
      old.stoppedAt = nowIso()
      const saved = { ...old, ...patch, id: id('m'), startedAt: old.stoppedAt, stoppedAt: undefined }
      db.meds.push(saved)
      log('med.change', { patientId: old.patientId, targetId: saved.id })
      return saved
    })
  },

  async stopMed(medId: string): Promise<void> {
    return write(() => {
      const m = db.meds.find((x) => x.id === medId)
      if (!m) return
      guard('med:prescribe', m.patientId)
      m.stoppedAt = nowIso()
      log('med.stop', { patientId: m.patientId, targetId: m.id })
    })
  },

  async doses(pid: string, date: string): Promise<DoseLog[]> {
    await wait()
    guard('record:read', pid)
    const ids = new Set(db.meds.filter((m) => m.patientId === pid).map((m) => m.id))
    return db.doses.filter((d) => d.date === date && ids.has(d.medId))
  },

  async setDose(dose: DoseLog, taken: boolean): Promise<void> {
    return write(() => {
      const m = db.meds.find((x) => x.id === dose.medId)
      if (!m) throw new Error('Không tìm thấy thuốc.')
      guard('med:log', m.patientId)
      db.doses = db.doses.filter((d) => !(d.medId === dose.medId && d.time === dose.time && d.date === dose.date))
      if (taken) db.doses.push(dose)
    })
  },

  /* Clinical notes: history, exam, diagnosis, plan */
  async notes(pid: string): Promise<ClinicalNote[]> {
    await wait()
    guard('note:read', pid)
    return db.notes.filter((n) => n.patientId === pid).sort((a, b) => b.at.localeCompare(a.at))
  },

  /** `author` is stamped from the session; a passed value is ignored. */
  async addNote(
    n: Omit<ClinicalNote, 'id' | 'at' | 'author'> & { /** @deprecated ignored */ author?: string },
  ): Promise<ClinicalNote> {
    return write(() => {
      const me = guard('record:edit', n.patientId)
      const saved = { ...n, id: id('n'), at: nowIso(), author: me.name }
      db.notes.push(saved)
      log('record.edit', { patientId: n.patientId, targetId: saved.id, detail: { fields: 'note' } })
      return saved
    })
  },

  /* Documents + AI extraction */
  async documents(pid: string): Promise<(MedicalDocument & { blocked?: boolean })[]> {
    await wait()
    const me = guard('record:read', pid)
    const p = findPatient(pid)
    const family = me.kind === 'patient'
    return structuredClone(
      db.documents.filter((d) => d.patientId === pid && !(family && d.uploadedBy === 'staff' && d.ai !== 'approved')),
    )
      .map((d) => {
        const blocked = d.ai === 'extracted' && identityCheck(p, d.identity).blocked
        // Family sees values only after approval, and never the other person's name on a wrong sheet.
        if (family && d.ai !== 'approved') {
          delete d.extracted
          delete d.identity
        }
        return { ...d, blocked }
      })
      .sort((a, b) => b.at.localeCompare(a.at))
  },

  /** Review page: staff only. */
  async document(docId: string): Promise<(MedicalDocument & { patient: Patient; check: IdentityCheck }) | undefined> {
    await wait()
    const d = db.documents.find((x) => x.id === docId)
    if (!d) return undefined
    const me = guard('record:read', d.patientId)
    if (me.kind !== 'staff') throw new ForbiddenError('Bạn không có quyền xem hồ sơ này.')
    const patient = findPatient(d.patientId)
    return { ...structuredClone(d), patient: structuredClone(patient), check: identityCheck(patient, d.identity) }
  },

  /** Documents being read or read by AI, waiting for someone with document:approve. */
  async reviewQueue(): Promise<(MedicalDocument & Scored & { patient: Patient; check: IdentityCheck })[]> {
    await wait()
    guard('document:approve')
    const low = (d: MedicalDocument) => d.extracted?.labs.filter((l) => l.confidence < 0.8).length ?? 0
    return (
      inScope(
        db.documents.filter((d) => d.ai === 'reading' || d.ai === 'extracted'),
        'document:approve',
      )
        .map((d) => {
          const patient = findPatient(d.patientId)
          return {
            ...d,
            patient,
            check: identityCheck(patient, d.identity),
            severity: severityOf(patient.id),
            score: score(patient),
          }
        })
        // Wrong-person sheets first, then the most low-confidence values, then the longest-waiting upload.
        .sort(
          (a, b) =>
            Number(b.check.blocked) - Number(a.check.blocked) ||
            low(b) - low(a) ||
            a.uploadedAt.localeCompare(b.uploadedAt),
        )
    )
  },

  /**
   * Upload a result. With `extracted` (from a real model) it is stored as read;
   * otherwise the fake reader finishes ~3 s later, which the caller sees by reloading.
   * Without the patient's aiReading consent nothing goes to a model: staff type the values in.
   */
  async uploadDocument(
    doc: Pick<MedicalDocument, 'patientId' | 'kind' | 'title' | 'at' | 'pages'> &
      Partial<Pick<MedicalDocument, 'pageList' | 'source' | 'identity' | 'sheetDate' | 'reader'>> & {
        /** @deprecated ignored: stamped from the session */
        uploadedBy?: MedicalDocument['uploadedBy']
      },
    extracted?: MedicalDocument['extracted'],
  ): Promise<MedicalDocument> {
    return write(() => {
      const me = guard('document:upload', doc.patientId)
      const aiOk = consentOk(doc.patientId, 'aiReading')
      if (!aiOk && extracted) throw new ForbiddenError('Người bệnh chưa đồng ý đọc bằng AI.')
      const reader = !aiOk ? 'manual' : (doc.reader ?? (extracted ? 'ai' : 'demo'))
      const family = me.kind === 'patient'
      const saved: MedicalDocument = {
        ...doc,
        id: id('doc'),
        uploadedAt: nowIso(),
        reader,
        uploadedBy: family ? 'caregiver' : 'staff',
        uploaderRelation: family ? me.links.find((l) => l.patientId === doc.patientId)?.relation : undefined,
        ai: !aiOk || extracted ? 'extracted' : 'reading',
        extracted: !aiOk ? { labs: [] } : extracted,
      }
      db.documents.push(saved)
      log('document.upload', { patientId: doc.patientId, targetId: saved.id, detail: { pages: doc.pages } })
      if (reader === 'ai')
        log('document.aiSent', { patientId: doc.patientId, targetId: saved.id, detail: { pages: doc.pages } })
      if (saved.ai === 'reading') {
        setTimeout(() => {
          const r = fakeExtraction(findPatient(doc.patientId), doc.kind, doc.pages)
          saved.extracted = r.extracted
          saved.identity ??= r.identity
          saved.sheetDate ??= r.sheetDate
          saved.ai = 'extracted'
        }, latency ?? 3000)
      }
      return saved
    })
  },

  /**
   * Reviewer confirms the (possibly corrected) values; they become part of the lab history.
   * Pessimistic in the UI (clinical write). Everything is re-checked here: this is the trust boundary.
   * A string 4th argument is the old reviewer name and is ignored: the reviewer is stamped from the session.
   */
  async approveDocument(
    docId: string,
    labs: ExtractedLab[],
    conclusion: string,
    opts?: ApproveOpts | string,
  ): Promise<void> {
    return write(() => {
      const d = findDoc(docId)
      const me = guard('document:approve', d.patientId)
      const o: ApproveOpts = typeof opts === 'object' ? opts : {}
      // A rejected sheet (maybe another person's, identity purged) never reaches the record from a stale screen.
      if (d.ai === 'rejected') throw new Error('Tài liệu đã bị từ chối, không lưu vào hồ sơ được.')
      const p = findPatient(d.patientId)
      const check = identityCheck(p, d.identity)
      if (check.blocked) throw new Error('Thông tin hành chính không khớp hồ sơ.')
      if (check.needsTick && !o.verified) throw new Error('Cần xác nhận đã đối chiếu họ tên, ngày sinh trên bản gốc.')
      // Never fall back to the upload time: a value filed on the wrong day misleads the trend.
      const at = o.at ?? d.sheetDate
      if (labs.length && !at) throw new Error('Nhập ngày trên phiếu trước khi lưu.')
      if (at && new Date(at).getTime() > Date.now() + 86400_000)
        throw new Error('Ngày trên phiếu không được sau hôm nay.')
      // Re-approving replaces this document's earlier values instead of adding a second point per test.
      for (const key of Object.keys(p.labs) as (keyof typeof p.labs)[])
        p.labs[key] = p.labs[key]?.filter((x) => x.docId !== d.id)
      for (const l of labs) {
        const series = (p.labs[l.key] ??= [])
        if (isDuplicate(series, at!, l.value)) continue // double submit stays idempotent
        series.push({ at: at!, value: l.value, text: l.text, ref: l.ref, flag: l.flag, docId: d.id })
        series.sort((a, b) => a.at.localeCompare(b.at))
      }
      const read = d.extracted?.labs ?? []
      const corrected = labs.filter((l) => read.some((r) => r.key === l.key && r.value !== l.value)).map((l) => l.key)
      const dropped = read.filter((r) => !labs.some((l) => l.key === r.key)).map((r) => r.key)
      d.ai = 'approved'
      d.extracted = { labs, findings: o.findings ?? d.extracted?.findings }
      if (at) d.sheetDate = at
      d.conclusion = conclusion || undefined
      Object.assign(d, { reviewedBy: me.name, reviewedById: me.id, reviewedByRole: me.role })
      // Keys only, never values.
      log('document.approve', {
        patientId: d.patientId,
        targetId: d.id,
        detail: {
          count: labs.length,
          keys: labs.map((l) => l.key).join(','),
          corrected: corrected.join(','),
          dropped: dropped.join(','),
        },
      })
    })
  },

  /** `purge` (wrong person): drop the pages and what was read, keep the metadata. A string 3rd argument is the old reviewer name, ignored. */
  async rejectDocument(docId: string, reason: string, opts?: { purge?: boolean } | string): Promise<void> {
    return write(() => {
      const d = findDoc(docId)
      const me = guard('document:approve', d.patientId)
      const purge = typeof opts === 'object' && !!opts.purge
      Object.assign(d, {
        ai: 'rejected',
        conclusion: reason,
        reviewedBy: me.name,
        reviewedById: me.id,
        reviewedByRole: me.role,
      })
      if (purge) {
        delete d.pageList
        delete d.extracted
        delete d.identity
      }
      log('document.reject', { patientId: d.patientId, targetId: d.id, detail: { purge } })
    })
  },

  /* Appointments & telehealth */
  async appointments(pid?: string): Promise<(Appointment & { patient: Patient })[]> {
    await wait()
    if (pid) guard('record:read', pid)
    else guard('appointment:manage')
    const rows = pid
      ? db.appointments.filter((a) => a.patientId === pid)
      : inScope(db.appointments, 'appointment:manage')
    return rows.map((a) => ({ ...a, patient: findPatient(a.patientId) })).sort((a, b) => a.at.localeCompare(b.at))
  },

  /** One visit, for the video page. */
  async appointment(aid: string): Promise<(Appointment & { patient: Patient }) | undefined> {
    await wait()
    const a = db.appointments.find((x) => x.id === aid)
    if (!a) return undefined
    guard('video:join', a.patientId)
    return { ...a, patient: structuredClone(findPatient(a.patientId)) }
  },

  async bookAppointment(a: Omit<Appointment, 'id' | 'status'>): Promise<Appointment> {
    return write(() => {
      const me = guard(['appointment:request', 'appointment:manage'], a.patientId)
      const saved: Appointment = {
        ...a,
        with: a.with ?? (me.kind === 'staff' ? me.name : undefined),
        id: id('a'),
        status: 'choXacNhan',
      }
      db.appointments.push(saved)
      log('appointment.change', { patientId: a.patientId, targetId: saved.id, detail: { status: saved.status } })
      return saved
    })
  },

  async setAppointmentStatus(aid: string, status: Appointment['status']): Promise<void> {
    return write(() => {
      const a = db.appointments.find((x) => x.id === aid)
      if (!a) return
      guard('appointment:manage', a.patientId)
      a.status = status
      log('appointment.change', { patientId: a.patientId, targetId: a.id, detail: { status } })
    })
  },

  /* Transplant work-up */
  async addAssessment(
    pid: string,
    a: Pick<Assessment, 'urgency' | 'opinion'> & { /** @deprecated ignored */ author?: string },
  ): Promise<Assessment> {
    return write(() => {
      const me = guard('assessment:write', pid)
      const p = findPatient(pid)
      const s = score(p)
      if (!s) throw new Error('Chưa đủ xét nghiệm để tính điểm.')
      const saved: Assessment = {
        urgency: a.urgency,
        opinion: a.opinion,
        author: me.name,
        id: id('as'),
        at: nowIso(),
        kind: s.kind,
        score: s.value,
      }
      p.assessments.push(saved)
      log('assessment.create', { patientId: pid, targetId: saved.id })
      return saved
    })
  },

  async updateStep(
    pid: string,
    key: string,
    patch: Partial<Pick<TransplantStep, 'status' | 'missing' | 'note'>>,
  ): Promise<void> {
    return write(() => {
      guard('transplant:edit', pid)
      const steps = findPatient(pid).transplant
      const i = steps.findIndex((s) => s.key === key)
      if (i < 0) return
      Object.assign(steps[i], patch)
      if (patch.status === 'done') {
        steps[i].date = nowIso()
        const next = steps.find((s) => s.status === 'todo')
        if (next && !steps.some((s) => s.status === 'active')) next.status = 'active'
      }
      log('transplant.edit', { patientId: pid, detail: { step: key } })
    })
  },

  async startTransplantWorkup(pid: string): Promise<void> {
    return write(() => {
      guard('transplant:edit', pid)
      const p = findPatient(pid)
      if (p.transplant.length) return
      p.transplant = structuredClone(seed.patients.find((x) => x.id === seed.DEMO_IDS.p5)!.transplant)
      log('transplant.edit', { patientId: pid, detail: { step: 'start' } })
    })
  },

  async updateDonor(pid: string, donor: Donor): Promise<void> {
    return write(() => {
      guard('transplant:edit', pid)
      findPatient(pid).donor = donor
      log('transplant.edit', { patientId: pid, detail: { step: 'donor' } })
    })
  },

  async addComplication(pid: string, c: Pick<Complication, 'kind' | 'note'>): Promise<Complication> {
    return write(() => {
      guard('record:edit', pid)
      const saved = { ...c, id: id('c'), at: nowIso(), resolved: false }
      findPatient(pid).complications.push(saved)
      log('record.edit', { patientId: pid, targetId: saved.id, detail: { fields: 'complication' } })
      return saved
    })
  },

  async resolveComplication(pid: string, cid: string): Promise<void> {
    return write(() => {
      guard('record:edit', pid)
      const c = findPatient(pid).complications.find((x) => x.id === cid)
      if (!c) return
      c.resolved = true
      log('record.edit', { patientId: pid, targetId: cid, detail: { fields: 'complication' } })
    })
  },

  async requestConsult(pid: string, note: string): Promise<void> {
    return write(() => {
      guard('consult:request', pid)
      findPatient(pid).consultRequest = { at: nowIso(), note, status: 'moi' }
    })
  },

  async markConsultContacted(pid: string): Promise<void> {
    return write(() => {
      guard('transplant:edit', pid)
      const r = findPatient(pid).consultRequest
      if (!r) return
      r.status = 'daLienHe'
      log('transplant.edit', { patientId: pid, detail: { step: 'consult' } })
    })
  },

  /* Messaging */
  async messages(pid: string): Promise<Message[]> {
    await wait()
    guard('record:read', pid)
    return db.messages.filter((m) => m.patientId === pid)
  },

  /** Sender and name are stamped from the session; passed `from`/`author` are ignored. */
  async sendMessage(
    m: Pick<Message, 'patientId' | 'text' | 'photos'> & Partial<Pick<Message, 'from' | 'author'>>,
  ): Promise<Message> {
    return write(() => {
      const me = guard('message:send', m.patientId)
      const l = me.links.find((x) => x.patientId === m.patientId)
      const author = me.kind === 'staff' || l?.basis === 'self' ? me.name : `${l?.relation ?? ''} ${me.name}`.trim()
      const saved: Message = {
        patientId: m.patientId,
        text: m.text,
        photos: m.photos,
        from: me.kind === 'staff' ? 'staff' : 'caregiver',
        author,
        senderId: me.id,
        id: id('g'),
        at: nowIso(),
      }
      db.messages.push(saved)
      log('message.send', { patientId: m.patientId, targetId: saved.id }) // never the text
      return saved
    })
  },

  /** Threads whose last message came from the family, i.e. waiting for staff. */
  async inbox(): Promise<{ patient: Patient; last: Message; unanswered: boolean; severity: Severity }[]> {
    await wait()
    const me = guard('message:send')
    return db.patients
      .filter((p) => can(me, 'message:send', p))
      .flatMap((p) => {
        const lastMsg = last(db.messages.filter((m) => m.patientId === p.id))
        return lastMsg
          ? [{ patient: p, last: lastMsg, unanswered: lastMsg.from === 'caregiver', severity: severityOf(p.id) }]
          : []
      })
      .sort((a, b) => Number(b.unanswered) - Number(a.unanswered) || b.last.at.localeCompare(a.last.at))
  },

  /* Education */
  async articles() {
    await wait(300)
    return seed.articles
  },

  /* Department stats */
  async adminStats() {
    await wait()
    const me = guard(['report:view', 'symptom:review'])
    // Head and admin see the whole department; nurses and doctors count only their own patients.
    const ps = can(me, 'report:view') ? db.patients : db.patients.filter((p) => can(me, 'record:read', p))
    const pids = new Set(ps.map((p) => p.id))
    const reports = db.reports.filter((r) => pids.has(r.patientId))
    const queueReports = reports.filter(inQueue)
    // PELD and MELD are different scales: never pool them into one median.
    const med = (k: ScoreKind) => {
      const v = ps
        .map((p) => score(p))
        .filter((s) => s?.kind === k)
        .map((s) => s!.value)
        .sort((a, b) => a - b)
      return v.length ? v[Math.floor(v.length / 2)] : undefined
    }
    const stepTitles = seed.patients[0].transplant.map((s) => s.title)
    const peldCount = ps.filter((p) => scoreKind(p) === 'PELD').length
    return {
      patients: ps.length,
      /** Patients scored with PELD (under 12). */
      peld: peldCount,
      /** @deprecated use peld */
      children: peldCount,
      openReports: queueReports.filter((r) => r.status === 'new').length,
      dangerReports: queueReports.filter((r) => r.status === 'new' && triage(r).severity === 'danger').length,
      pendingDocs: db.documents.filter((d) => d.ai === 'extracted' && pids.has(d.patientId)).length,
      consultRequests: ps.filter((p) => p.consultRequest?.status === 'moi').length,
      medianPeld: med('PELD'),
      medianMeld: med('MELD'),
      activeStaff: db.staff.filter((s) => s.status === 'active').length,
      /** How many patients currently sit at each transplant step. */
      funnel: stepTitles.map((title) => ({
        title,
        count: ps.filter((p) => p.transplant.find((s) => s.status === 'active')?.title === title).length,
      })),
      reportsByDay: Array.from({ length: 14 }, (_, i) => ({
        day: new Date(Date.now() - (13 - i) * 86400_000).toISOString(),
        count: [3, 5, 2, 4, 6, 3, 1, 4, 7, 5, 3, 6, 4, queueReports.length][i],
      })),
      security:
        me.role === 'admin'
          ? {
              locked: db.staff.filter((s) => s.status === 'locked').length,
              invited: db.staff.filter((s) => s.status === 'invited').length,
              breakGlassUnreviewed: db.grants.filter((g) => !g.reviewedBy).length,
            }
          : undefined,
    }
  },

  /* ---------- Staff sign-in ---------- */

  /** Step 1. Same error for unknown user, wrong password, invited or deactivated: no account enumeration. */
  async login(username: string, password: string): Promise<{ challengeId: string } | { lockedUntil: string }> {
    await wait()
    const generic = 'Tên đăng nhập hoặc mật khẩu không đúng.'
    const name = username.trim().toLowerCase()
    const u = db.staff.find((s) => s.username === name)
    // shortcut: unknown usernames are not logged (no account to pin them to).
    // [backend] rate-limit per username and per IP on the server.
    if (!u) {
      // Count and lock unknown names like real ones, or the lockout notice reveals which usernames exist.
      const until = db.ghostLocks.get(name)
      if (until && new Date(until) > new Date()) return { lockedUntil: until }
      const n = (db.fails.get(`?${name}`) ?? 0) + 1
      db.fails.set(`?${name}`, n)
      if (n < authPolicy.failLock) throw new Error(generic)
      db.fails.delete(`?${name}`)
      const lockedUntil = new Date(Date.now() + authPolicy.failLockMin * 60_000).toISOString()
      db.ghostLocks.set(name, lockedUntil)
      return { lockedUntil }
    }
    if (u.status === 'locked' && u.lockedUntil) {
      if (new Date(u.lockedUntil) > new Date()) return { lockedUntil: u.lockedUntil }
      setStatus(u, 'active') // auto-lock over
      u.lockedUntil = undefined
    }
    if (password !== demo.password || u.status === 'invited' || u.status === 'deactivated') {
      const lockedUntil = failStaff(u, 'auth.loginFailed')
      if (lockedUntil) return { lockedUntil }
      throw new Error(generic)
    }
    if (u.status === 'locked') throw new Error('Tài khoản đã bị khóa. Liên hệ quản trị hệ thống.')
    const challengeId = id('ch')
    db.challenges.set(challengeId, u.id)
    return { challengeId }
  },

  /** Step 2. A sign-in counts (auth.login) once the second factor passes. */
  async verifyMfa(challengeId: string, code: string): Promise<Me> {
    await wait()
    const u = db.staff.find((s) => s.id === db.challenges.get(challengeId))
    if (!u || u.status !== 'active') throw new AuthError('Phiên đăng nhập đã hết hạn.')
    if (code.trim() !== demo.totp) {
      if (failStaff(u, 'auth.mfaFailed')) db.challenges.delete(challengeId)
      throw new Error('Mã xác thực không đúng.')
    }
    db.challenges.delete(challengeId)
    db.fails.delete(u.id)
    u.lastLoginAt = nowIso()
    const me = toMe(u)
    auth.set(me)
    log('auth.login')
    return me
  },

  /** Unlock after idle: same account, password and TOTP again. Pages stay mounted. */
  async reauth(password: string, code: string): Promise<void> {
    await wait()
    const me = auth.get()
    const u = me && db.staff.find((s) => s.id === me.id)
    if (!u || u.status !== 'active') throw new AuthError('Phiên đăng nhập đã hết hạn.')
    if (password !== demo.password || code.trim() !== demo.totp) {
      if (failStaff(u, 'auth.loginFailed')) auth.set(undefined)
      throw new Error('Mật khẩu hoặc mã xác thực không đúng.')
    }
    db.fails.delete(u.id)
    log('auth.reauth')
  },

  async inviteInfo(
    token: string,
  ): Promise<{ name: string; username: string; role: StaffRole; invitedBy: string } | undefined> {
    await wait()
    const inv = liveInvite(token)
    const u = inv && db.staff.find((s) => s.id === inv.userId)
    if (!inv || !u) return undefined
    return {
      name: u.name,
      username: u.username,
      role: u.role,
      invitedBy: db.staff.find((s) => s.id === inv.invitedBy)?.name ?? '',
    }
  },

  /** Invitee sets a password, enrols TOTP and signs the pledge; then signs in. */
  async activate(token: string, password: string, totpCode: string): Promise<Me> {
    return write(() => {
      const inv = liveInvite(token)
      const u = inv && db.staff.find((s) => s.id === inv.userId)
      if (!inv || !u) throw new Error('Liên kết đã hết hạn')
      if (password.length < authPolicy.pwMinLen) throw new Error(`Mật khẩu cần ít nhất ${authPolicy.pwMinLen} ký tự.`)
      if (totpCode.trim() !== demo.totp) throw new Error('Mã xác thực không đúng.')
      // [mock] the password is not stored: every account signs in with demo.password.
      setStatus(u, 'active')
      Object.assign(u, { mfa: true, pledgeVersion: 'CK-2026.1', lastLoginAt: nowIso(), lockedUntil: undefined })
      inv.used = true
      const me = toMe(u)
      auth.set(me)
      log('user.activate', { targetId: u.id })
      return me
    })
  },

  async logout(reason?: 'expired'): Promise<void> {
    if (auth.get()) log(reason === 'expired' ? 'auth.expired' : 'auth.logout')
    auth.set(undefined)
  },

  /** [mock only] Signs an account back in from a stored user id. [backend] uses the refresh token instead. */
  async restoreSession(userId: string): Promise<Me | undefined> {
    const u = account(userId)
    if (!u || u.status !== 'active') return undefined
    const me = toMe(u)
    auth.set(me)
    return me
  },

  /** [mock only] Demo picker: signs in without secrets. */
  async demoLogin(userId: string): Promise<Me> {
    await wait(200)
    const me = await api.restoreSession(userId)
    if (!me) throw new Error('Tài khoản thử không dùng được.')
    log('auth.login')
    return me
  },

  /* ---------- Patient-side sign-in ---------- */

  /** Always the same reply, so the app never reveals whether a phone is registered. */
  async requestOtp(phone: string): Promise<{ resendAfterSec: number }> {
    await wait()
    const key = normPhone(phone)
    // Same limits for every number, with or without an account (M2-L8b): 60 s between sends, 5 an hour.
    const now = Date.now()
    const sends = (db.otpSends.get(key) ?? []).filter((t) => t > now - 3600_000)
    const last = sends.at(-1)
    const waitMs = Math.max(
      last === undefined ? 0 : last + authPolicy.otpResendSec * 1000 - now,
      sends.length >= authPolicy.otpMaxSendsPerHour ? sends[0] + 3600_000 - now : 0,
    )
    if (waitMs > 0) throw new RateLimitedError(Math.ceil(waitMs / 1000))
    db.otpSends.set(key, [...sends, now])
    db.otp.set(key, { tries: 0 })
    const u = db.patientUsers.find((x) => normPhone(x.phone) === key)
    if (u) log('auth.otpSent', actorOf(u))
    return { resendAfterSec: authPolicy.otpResendSec }
  },

  /**
   * As `POST /v1/auth/patient/otp/verify` (M2-L8b): the status of every link comes back so the screen can say why
   * there is nothing to open (M2-L8c). Signs in only with at least one active link; an unknown phone has no links.
   */
  async verifyOtp(phone: string, code: string): Promise<{ me?: Me; linkStatuses: LinkStatus[] }> {
    await wait()
    const key = normPhone(phone)
    const entry = db.otp.get(key)
    if (!entry) throw new Error('Mã đã hết hạn. Hãy nhận mã mới.')
    const u = db.patientUsers.find((x) => normPhone(x.phone) === key)
    if (code.trim() !== demo.otp) {
      entry.tries++
      if (u) log('auth.otpFailed', actorOf(u), 'denied')
      const left = authPolicy.otpFailVoid - entry.tries
      if (left <= 0) {
        db.otp.delete(key)
        throw new Error('Mã đã hết hiệu lực. Hãy nhận mã mới.')
      }
      throw new Error(`Mã không đúng. Còn ${left} lần thử.`)
    }
    db.otp.delete(key)
    if (!u) return { linkStatuses: [] }
    if (u.status !== 'active') throw new AccountStatusError(u.status)
    const linkStatuses = db.links.filter((l) => l.userId === u.id).map((l) => l.status)
    if (!linkStatuses.includes('active')) return { linkStatuses }
    u.lastLoginAt = nowIso()
    const me = toMe(u)
    auth.set(me)
    log('auth.login')
    return { me, linkStatuses }
  },

  /** Picks the record to work on when one phone has several links. */
  selectPatient(pid: string): void {
    const me = auth.get()
    if (!me || me.kind !== 'patient') throw new AuthError('Phiên đăng nhập đã hết hạn.')
    if (!me.links.some((l) => l.patientId === pid && l.status === 'active'))
      throw new ForbiddenError('Bạn không có quyền xem hồ sơ này.')
    auth.set({ ...me, patientId: pid })
  },

  /** The signed-in phone's records, for select-record. Not a record view. */
  async myRecords(): Promise<{ link: PatientLink; patient: Pick<Patient, 'id' | 'name' | 'code' | 'dob' | 'sex'> }[]> {
    await wait(200)
    const me = auth.get()
    if (!me || me.kind !== 'patient') throw new AuthError('Phiên đăng nhập đã hết hạn.')
    return db.links
      .filter((l) => l.userId === me.id && l.status === 'active')
      .map((l) => {
        const { id: pid, name, code, dob, sex } = findPatient(l.patientId)
        return { link: structuredClone(l), patient: { id: pid, name, code, dob, sex } }
      })
  },

  /**
   * GAP-05 (M2-L17), as `POST /v1/me/records/:patientId/consents`: care consent plus the optional AI reading for ONE
   * record. The notice counts as accepted once nothing is pending any more.
   */
  async consentRecord(pid: string, c: { aiReading: boolean; childAgreed?: boolean }): Promise<Me> {
    return write(() => {
      const me = auth.get()
      const u = me && db.patientUsers.find((x) => x.id === me.id)
      if (!me || !u || u.status !== 'active') throw new AuthError('Phiên đăng nhập đã hết hạn.')
      const l = me.links.find((x) => x.patientId === pid)
      if (!l || !can(me, 'consent:manage', findPatient(pid)))
        throw new ForbiddenError('Bạn không đồng ý thay cho hồ sơ này được.')
      writeConsents(me, pid, { care: true, aiReading: c.aiReading, research: false }, l.basis, c.childAgreed)
      const pending = (me.consentPending ?? []).filter((x) => x !== pid)
      if (!pending.length) u.noticeAcceptedAt = nowIso()
      const next = { ...me, consentPending: pending }
      auth.set(next)
      return next
    })
  },

  /* ---------- Staff administration ---------- */

  async staff(f?: { status?: AccountStatus; role?: StaffRole; q?: string }): Promise<StaffUser[]> {
    await wait()
    guard('user:read')
    const q = f?.q ? normName(f.q, false) : ''
    const rank = (s: StaffUser) => (s.status === 'locked' ? 0 : s.status === 'invited' ? 1 : 2)
    return db.staff
      .filter(
        (s) =>
          (!f?.status || s.status === f.status) &&
          (!f?.role || s.role === f.role) &&
          (!q || normName(`${s.name} ${s.username}`, false).includes(q)),
      )
      .map((s) => ({ ...structuredClone(s), patientCount: patientCountOf(s) }))
      .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'vi'))
  },

  async staffMember(
    sid: string,
  ): Promise<StaffUser & { teams: CareTeam[]; ledPatients: { id: string; code: string }[]; recent: AuditEvent[] }> {
    await wait()
    const me = guard('user:read')
    const s = findStaff(sid)
    return {
      ...structuredClone(s),
      patientCount: patientCountOf(s),
      teams: structuredClone(db.teams.filter((t) => s.teamIds.includes(t.id))),
      ledPatients: db.patients.filter((p) => p.doctorId === sid).map((p) => ({ id: p.id, code: p.code })),
      recent: can(me, 'audit:read')
        ? structuredClone(
            db.audit
              .filter((e) => e.actorId === sid)
              .slice(-20)
              .reverse(),
          )
        : [],
    }
  },

  /** [mock] the token comes back so the admin can open the demo link. [backend] it goes only to the invitee by SMS. */
  async inviteStaff(
    i: Pick<StaffUser, 'name' | 'title' | 'username' | 'phone' | 'role' | 'teamIds'>,
  ): Promise<{ user: StaffUser; demoToken: string }> {
    return write(() => {
      const me = guard('user:manage')
      const username = i.username.trim().toLowerCase()
      if (!i.name.trim() || !username) throw new Error('Nhập họ tên và tên đăng nhập.')
      if (db.staff.some((s) => s.username === username)) throw new Error('Tên đăng nhập đã được dùng.')
      if (!/^0\d{9}$/.test(i.phone.replace(/\s/g, ''))) throw new Error('Số điện thoại cần 10 số, bắt đầu bằng 0.')
      const clinical = CLINICAL.includes(i.role)
      if (clinical && !i.teamIds.length) throw new Error('Chọn ít nhất một nhóm điều trị.')
      const user: StaffUser = {
        id: id('s'),
        name: i.name.trim(),
        title: i.title.trim(),
        username,
        phone: i.phone.trim(),
        role: i.role,
        teamIds: [],
        status: 'invited',
        mfa: false,
        invitedAt: nowIso(),
        patientCount: 0,
        active: false,
      }
      db.staff.push(user)
      setTeams(user, clinical ? i.teamIds : [])
      const demoToken = newInvite(user.id, me.id)
      log('user.invite', { targetId: user.id })
      if (ELEVATED.includes(i.role))
        log('user.roleChange', { targetId: user.id, detail: { from: '', to: i.role, elevated: true } })
      return { user: structuredClone(user), demoToken }
    })
  },

  async updateStaff(
    sid: string,
    patch: Partial<Pick<StaffUser, 'role' | 'teamIds' | 'title'>>,
    reason: string,
  ): Promise<void> {
    return write(() => {
      const me = guard('user:manage')
      if (!canManageUser(me, sid))
        throw new ForbiddenError('Bạn không thể tự thay đổi vai trò hay trạng thái tài khoản của mình.')
      needReason(reason)
      const u = findStaff(sid)
      const role = patch.role ?? u.role
      if (role !== 'admin' && isLastAdmin(u)) throw new Error('Phải còn ít nhất một quản trị hệ thống.')
      const teamIds = CLINICAL.includes(role) ? (patch.teamIds ?? u.teamIds) : []
      if (CLINICAL.includes(role) && !teamIds.length) throw new Error('Chọn ít nhất một nhóm điều trị.')
      if (role !== u.role) {
        log('user.roleChange', {
          targetId: sid,
          reason,
          detail: { from: u.role, to: role, elevated: ELEVATED.includes(role) },
        })
        u.role = role
      }
      if ([...teamIds].sort().join() !== [...u.teamIds].sort().join()) {
        log('user.teamChange', { targetId: sid, reason, detail: { from: u.teamIds.join(','), to: teamIds.join(',') } })
        setTeams(u, teamIds)
      }
      if (patch.title !== undefined) u.title = patch.title.trim()
    })
  },

  async setStaffStatus(sid: string, status: 'active' | 'locked' | 'deactivated', reason: string): Promise<void> {
    return write(() => {
      const me = guard('user:manage')
      if (!canManageUser(me, sid))
        throw new ForbiddenError('Bạn không thể tự thay đổi vai trò hay trạng thái tài khoản của mình.')
      needReason(reason)
      const u = findStaff(sid)
      if (status !== 'active' && isLastAdmin(u)) throw new Error('Phải còn ít nhất một quản trị hệ thống.')
      // Only the activation link turns an invite into a working account (password + 2FA).
      if (status === 'active' && u.status === 'invited') throw new Error('Tài khoản chưa kích hoạt.')
      if (status === u.status) return
      setStatus(u, status)
      u.lockedUntil = undefined
      db.fails.delete(sid)
      if (status === 'deactivated') for (const i of db.invites) if (i.userId === sid) i.used = true
      log(status === 'active' ? 'user.unlock' : status === 'locked' ? 'user.lock' : 'user.deactivate', {
        targetId: sid,
        reason,
      })
    })
  },

  /** @deprecated use setStaffStatus with a reason; kept until the old admin screen moves to it. */
  async setStaffActive(sid: string, active: boolean): Promise<void> {
    return api.setStaffStatus(sid, active ? 'active' : 'deactivated', 'Đổi trạng thái từ danh sách nhân sự')
  },

  async resendInvite(sid: string): Promise<{ demoToken: string }> {
    return write(() => {
      const me = guard('user:manage')
      const u = findStaff(sid)
      if (u.status !== 'invited') throw new Error('Tài khoản đã kích hoạt.')
      u.invitedAt = nowIso()
      const demoToken = newInvite(sid, me.id)
      log('user.invite', { targetId: sid, detail: { resend: true } })
      return { demoToken }
    })
  },

  /** Back to 'invited' with a new link; ends the account's sessions (guard signs it out). */
  async resetPassword(sid: string): Promise<{ demoToken: string }> {
    return write(() => {
      const me = guard('user:manage')
      if (!canManageUser(me, sid))
        throw new ForbiddenError('Bạn không thể tự thay đổi vai trò hay trạng thái tài khoản của mình.')
      const u = findStaff(sid)
      if (isLastAdmin(u)) throw new Error('Phải còn ít nhất một quản trị hệ thống.')
      setStatus(u, 'invited')
      u.invitedAt = nowIso()
      const demoToken = newInvite(sid, me.id)
      log('user.resetPassword', { targetId: sid })
      return { demoToken }
    })
  },

  /* ---------- Care teams ---------- */

  async teams(): Promise<(CareTeam & { patientCount: number })[]> {
    await wait()
    guard(['team:manage', 'user:read'])
    return db.teams.map((t) => ({
      ...structuredClone(t),
      patientCount: db.patients.filter((p) => p.teamId === t.id).length,
    }))
  },

  async saveTeam(t: Omit<CareTeam, 'id'> & { id?: string }): Promise<CareTeam> {
    return write(() => {
      guard('team:manage')
      if (!t.name.trim()) throw new Error('Nhập tên nhóm.')
      let team = t.id ? db.teams.find((x) => x.id === t.id) : undefined
      if (!team) db.teams.push((team = { id: t.id ?? id('t'), name: '', memberIds: [] }))
      team.name = t.name.trim()
      for (const s of db.staff) {
        const want = t.memberIds.includes(s.id)
        if (want !== s.teamIds.includes(team.id))
          setTeams(s, want ? [...s.teamIds, team.id] : s.teamIds.filter((x) => x !== team!.id))
      }
      log('team.change', { targetId: team.id, detail: { members: t.memberIds.length } })
      return structuredClone(team)
    })
  },

  async assignPatient(pid: string, teamId: string, doctorId: string, reason: string): Promise<void> {
    return write(() => {
      guard('patient:assign', pid)
      needReason(reason)
      if (!db.teams.some((t) => t.id === teamId)) throw new Error('Không tìm thấy nhóm điều trị.')
      const d = findStaff(doctorId)
      if (d.role !== 'doctor' && d.role !== 'head') throw new Error('Chọn một bác sĩ.')
      Object.assign(findPatient(pid), { teamId, doctorId })
      log('patient.assign', { patientId: pid, reason, detail: { teamId, doctorId } })
    })
  },

  /** Team and treating doctor shown on the record header. */
  async careInfo(pid: string): Promise<{ team: CareTeam; doctor?: { id: string; name: string } }> {
    await wait(200)
    guard('record:read', pid)
    const p = findPatient(pid)
    const team = db.teams.find((t) => t.id === p.teamId) ?? { id: p.teamId, name: '', memberIds: [] }
    const d = db.staff.find((s) => s.id === p.doctorId)
    return { team: structuredClone(team), doctor: d && { id: d.id, name: d.name } }
  },

  /* ---------- Patient-side accounts (no clinical data) ---------- */

  async patientUsers(f?: {
    status?: AccountStatus
    q?: string
  }): Promise<(PatientUser & { links: (PatientLink & { patientCode: string })[] })[]> {
    await wait()
    guard('account:manage')
    const q = f?.q?.trim().toUpperCase() ?? ''
    const digits = q.replace(/\D/g, '')
    return db.patientUsers
      .map((u) => ({
        ...structuredClone(u),
        links: db.links
          .filter((l) => l.userId === u.id)
          .map((l) => ({ ...structuredClone(l), patientCode: findPatient(l.patientId).code })),
      }))
      .filter(
        (u) =>
          (!f?.status || u.status === f.status) &&
          (!q ||
            u.links.some((l) => l.patientCode.includes(q)) ||
            (digits.length >= 3 && normPhone(u.phone).includes(digits))),
      )
  },

  async setPatientUserStatus(uid: string, status: 'active' | 'locked', reason: string): Promise<void> {
    return write(() => {
      guard('account:manage')
      needReason(reason)
      const u = db.patientUsers.find((x) => x.id === uid)
      if (!u) throw new Error('Không tìm thấy tài khoản.')
      u.status = status
      log(status === 'locked' ? 'account.lock' : 'account.unlock', { targetId: uid, reason })
    })
  },

  /* ---------- Relatives ---------- */

  async links(pid: string): Promise<(PatientLink & { userName: string; phoneMasked: string; userLocked?: boolean })[]> {
    await wait()
    const me = guard('record:read', pid)
    // An authorised relative sees only their own row: the patient decides who else sees the record.
    const own = me.kind === 'patient' && me.links.find((l) => l.patientId === pid)?.basis === 'authorised'
    return db.links
      .filter((l) => l.patientId === pid && (!own || l.userId === me.id))
      .map((l) => {
        const u = db.patientUsers.find((x) => x.id === l.userId)
        return {
          ...structuredClone(l),
          userName: u?.name ?? '',
          phoneMasked: u ? maskPhone(u.phone) : '',
          userLocked: u?.status === 'locked',
        }
      })
  },

  /** Staff at the counter, papers checked: the link is active at once. */
  async addLink(
    pid: string,
    l: { name: string; phone: string; relation: string; basis: LinkBasis; level: 'full' | 'view'; evidence?: string },
  ): Promise<PatientLink> {
    return write(() => {
      // GAP-21 (M2-L7): staff record the decision (papers checked), they do not decide it.
      const me = guard('link:record', pid)
      if (me.kind !== 'staff') throw new ForbiddenError('Bạn không có quyền thực hiện thao tác này.')
      const phone = l.phone.replace(/\s/g, '')
      if (!l.name.trim()) throw new Error('Nhập họ tên.')
      if (!/^0\d{9}$/.test(phone)) throw new Error('Số điện thoại cần 10 số, bắt đầu bằng 0.')
      if ((l.basis === 'guardian' || l.basis === 'legalRep') && !l.evidence?.trim())
        throw new Error('Ghi chú giấy tờ đã đối chiếu.')
      // [backend] must enforce basis/age match. Guardian is for a child under 18, self for an adult patient.
      // The 18-year line is an open decision for the department.
      const adult = ageMonths(findPatient(pid).dob) >= 216
      if (l.basis === 'guardian' && adult)
        throw new Error('Người bệnh đã đủ 18 tuổi: chọn người được ủy quyền hoặc người đại diện theo pháp luật.')
      if (l.basis === 'self' && !adult) throw new Error('Người bệnh dưới 18 tuổi: chọn cha mẹ hoặc người giám hộ.')
      let u = db.patientUsers.find((x) => normPhone(x.phone) === phone)
      if (!u) db.patientUsers.push((u = { id: id('u'), name: l.name.trim(), phone: l.phone.trim(), status: 'active' }))
      if (db.links.some((x) => x.userId === u!.id && x.patientId === pid && x.status === 'active'))
        throw new Error('Số này đã được liên kết với hồ sơ.')
      const saved: PatientLink = {
        id: id('l'),
        userId: u.id,
        patientId: pid,
        relation: l.relation,
        basis: l.basis,
        level: l.level,
        status: 'active',
        evidence: l.evidence?.trim() || undefined,
        verifiedBy: me.id,
        createdAt: nowIso(),
      }
      db.links.push(saved)
      log('link.add', { patientId: pid, targetId: saved.id, detail: { basis: l.basis, level: l.level } })
      return structuredClone(saved)
    })
  },

  /** Pessimistic in the UI. [backend] also ends that relative's sessions for this patient. */
  async revokeLink(linkId: string, reason: string): Promise<void> {
    return write(() => {
      const l = db.links.find((x) => x.id === linkId)
      if (!l) throw new Error('Không tìm thấy liên kết.')
      // Admin revokes from the patient-accounts page (account:manage) without any access to the record itself.
      const me = can(auth.get(), 'account:manage')
        ? guard('account:manage')
        : guard(['link:manage', 'link:record'], l.patientId)
      if (me.kind === 'patient' && l.basis === 'self')
        throw new ForbiddenError('Bạn không có quyền thực hiện thao tác này.')
      needReason(reason)
      l.status = 'revoked'
      log('link.revoke', { patientId: l.patientId, targetId: l.id, reason })
    })
  },

  /* ---------- Consent ---------- */

  async consents(pid: string): Promise<Consent[]> {
    await wait()
    guard('record:read', pid)
    return structuredClone(db.consents.filter((c) => c.patientId === pid))
  },

  async consentGranted(pid: string, kind: ConsentKind): Promise<boolean> {
    await wait(200)
    guard('record:read', pid)
    return consentOk(pid, kind)
  },

  async setConsents(pid: string, c: Partial<Record<ConsentKind, boolean>>, childAgreed?: boolean): Promise<void> {
    return write(() => {
      // The subject decides (`consent:manage`); staff record a paper decision (`consent:record`, GAP-21).
      const me = guard(['consent:manage', 'consent:record'], pid)
      const basis = me.kind === 'staff' ? 'staff' : me.links.find((l) => l.patientId === pid)!.basis
      writeConsents(me, pid, c, basis, childAgreed)
    })
  },

  /* ---------- Break-glass ---------- */

  /** Emergency access outside one's teams, 4 h, reviewed later by the head. */
  async breakGlass(pid: string, preset: string, reason: string): Promise<AccessGrant> {
    return write(() => {
      // No patient here: being out of scope is the point. The grant itself adds the scope.
      const me = guard('access:breakGlass')
      findPatient(pid)
      if (reason.trim().length < 15) throw new Error('Lý do cần ít nhất 15 ký tự.')
      const at = new Date()
      const grant: AccessGrant = {
        id: id('g'),
        userId: me.id,
        patientId: pid,
        reason: `${preset} · ${reason.trim()}`,
        at: at.toISOString(),
        expiresAt: new Date(at.getTime() + authPolicy.breakGlassHours * 3600_000).toISOString(),
      }
      db.grants.push(grant)
      auth.set({ ...me, grants: [...me.grants, grant] })
      log('access.breakGlass', { patientId: pid, targetId: grant.id, reason: grant.reason })
      return structuredClone(grant)
    })
  },

  /** GAP-22: the creator ends a live grant early; the record closes on the next call (FR-1007, HZ-51). */
  async endBreakGlass(grantId: string): Promise<void> {
    return write(() => {
      const me = guard('access:breakGlass')
      const g = db.grants.find((x) => x.id === grantId && x.userId === me.id)
      if (!g) throw new Error('Không tìm thấy lượt truy cập khẩn cấp.')
      if (g.revokedAt || new Date(g.expiresAt) <= new Date()) throw new Error('Lượt truy cập khẩn cấp này đã kết thúc.')
      g.revokedAt = nowIso()
      auth.set({ ...me, grants: me.grants.map((x) => (x.id === g.id ? { ...x, revokedAt: g.revokedAt } : x)) })
      log('access.breakGlassRevoked', { patientId: g.patientId, targetId: g.id })
    })
  },

  /* ---------- Search and export ---------- */

  /** In-scope names only. An exact out-of-scope code returns just its id, for the break-glass row. */
  async searchPatients(q: string): Promise<{
    hits: (Patient & { score?: { kind: ScoreKind; value: number } })[]
    outOfScope?: { id: string; code: string }
  }> {
    await wait(200)
    const me = guard('record:read')
    const s = normName(q, false)
    if (!s) return { hits: [] }
    const hits = db.patients
      .filter(
        (p) => can(me, 'record:read', p) && (normName(p.name, false).includes(s) || p.code.toLowerCase().includes(s)),
      )
      .slice(0, 5)
      .map((p) => ({ ...structuredClone(p), score: score(p) }))
    log('record.search', { detail: { count: hits.length } }) // never the query text
    const code = q.trim().toUpperCase()
    const other =
      !hits.length && me.kind === 'staff' && /^G[NH]-\d{4}$/.test(code)
        ? db.patients.find((p) => p.code === code)
        : undefined
    return { hits, outOfScope: other && { id: other.id, code: other.code } }
  },

  /** Identified list for the whole department; the reason and the columns go to the audit log. */
  async exportPatients(reason: string, columns: string[]): Promise<(Patient & Scored)[]> {
    await wait()
    guard('report:export')
    if (reason.trim().length < 5) throw new Error('Nhập mục đích xuất (ít nhất 5 ký tự).')
    const rows = db.patients.map((p) => ({ ...structuredClone(p), score: score(p), severity: severityOf(p.id) }))
    log('report.export', { reason: reason.trim(), detail: { columns: columns.join(','), rows: rows.length } })
    return rows
  },

  /* ---------- Audit ---------- */

  async audit(f: {
    days: 1 | 7 | 30
    groups?: AuditGroup[]
    actorId?: string
    patientCode?: string
    onlyReview?: boolean
    cursor?: string
  }): Promise<{
    rows: (AuditEvent & { patientName?: string; targetName?: string })[]
    next?: string
    reviewCount: number
  }> {
    await wait()
    const me = guard('audit:read')
    const since = new Date(Date.now() - f.days * 86400_000).toISOString()
    const code = f.patientCode?.trim().toUpperCase()
    const names = me.role === 'head'
    const all = db.audit
      .filter(
        (e) =>
          e.at >= since &&
          (!f.groups?.length || f.groups.includes(auditGroupOf(e.action))) &&
          (!f.actorId || e.actorId === f.actorId) &&
          (!code || e.patientCode === code) &&
          (!f.onlyReview || needsReview(e)),
      )
      .reverse()
    const start = Number(f.cursor ?? 0)
    const rows = all.slice(start, start + 50).map((e) => ({
      ...structuredClone(e),
      // Admin sees patient codes only.
      patientName: names && e.patientId ? db.patients.find((p) => p.id === e.patientId)?.name : undefined,
      // Admin actions target an account: show its name, never the raw id.
      targetName: e.action.startsWith('user.')
        ? db.staff.find((s) => s.id === e.targetId)?.name
        : e.action.startsWith('account.')
          ? db.patientUsers.find((u) => u.id === e.targetId)?.name
          : undefined,
    }))
    if (!f.cursor) log('audit.view', { detail: { days: f.days } })
    return {
      rows,
      next: start + 50 < all.length ? String(start + 50) : undefined,
      reviewCount: db.audit.filter(needsReview).length,
    }
  },

  /** "Cần xem xét" badge count. Not logged. */
  async auditReviewCount(): Promise<number> {
    await wait(200)
    guard('audit:read')
    return db.audit.filter(needsReview).length
  },

  /** [backend] reviews go in their own append-only table; the audit row itself is never updated. */
  async reviewEvent(eventId: string, note: string): Promise<void> {
    return write(() => {
      const me = guard('access:review')
      const e = db.audit.find((x) => x.id === eventId)
      if (!e) throw new Error('Không tìm thấy sự kiện.')
      if (!needsReview(e)) throw new Error('Sự kiện này không cần xem xét.')
      Object.assign(e, { reviewedBy: me.id, reviewNote: note.trim() || undefined })
      if (e.action === 'access.breakGlass') {
        const g = db.grants.find((x) => x.id === e.targetId)
        if (g) Object.assign(g, { reviewedBy: me.id, reviewNote: note.trim() || undefined })
      }
      log(e.action === 'access.breakGlass' ? 'access.breakGlassReviewed' : 'audit.reviewed', {
        patientId: e.patientId,
        targetId: e.id,
      })
    })
  },
}

/** Gate for the AI route: may this account send this patient's document to the model? */
export function mockAiGate(userId: string | undefined, pid: string): 'ok' | 'unauth' | 'forbidden' | 'noConsent' {
  // shortcut: checks seed data on the server; client-side consent changes are invisible here, replace with a real session lookup.
  const u = userId ? account(userId) : undefined
  if (!u || u.status !== 'active') return 'unauth'
  const p = db.patients.find((x) => x.id === pid)
  if (!p || !can(toMe(u), 'document:upload', p)) return 'forbidden'
  return consentOk(pid, 'aiReading') ? 'ok' : 'noConsent'
}

export type Api = typeof api
