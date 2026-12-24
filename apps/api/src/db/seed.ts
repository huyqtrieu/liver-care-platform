import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { TRIAGE_RULES_VERSION } from '@liver-care/core'
import { hash } from '@node-rs/argon2'
import { eq } from 'drizzle-orm'
import { careTeams, consents, patientLinks, teamMembers } from '../modules/access/schema'
import { dangerAlerts } from '../modules/alerts/schema'
import { appointments } from '../modules/appointments/schema'
import { patientUsers, staffUsers } from '../modules/identity/schema'
import { patients } from '../modules/patients/schema'
import { symptomReports } from '../modules/triage/schema'
import { type FieldCrypto, fieldCrypto } from '../platform/crypto'
import { createDb, type Db } from '../platform/db'
import { parseEnv } from '../platform/env'

// Synthetic dev/test data only (TEST-STRATEGY): invented names, 0900… phones, never client-docs/. Fixed ids make a
// rerun insert nothing. No `onCall` grants (OQ-033). Passwords come with the login slice (M1-L5).
const id = (n: number) => `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`
const TEAM_A = id(101)
const TEAM_B = id(102)

type StaffSeed = [n: number, username: string, role: string, name: string, status: string, team: string | null]
const STAFF: StaffSeed[] = [
  [201, 'bs.an', 'doctor', 'BS. Tổng Hợp An', 'active', TEAM_A],
  [202, 'dd.binh', 'nurse', 'ĐD. Tổng Hợp Bình', 'active', TEAM_A],
  [203, 'bs.cuong', 'doctor', 'BS. Tổng Hợp Cường', 'active', TEAM_B],
  [204, 'dd.dung', 'nurse', 'ĐD. Tổng Hợp Dung', 'active', TEAM_B],
  [205, 'tk.hoa', 'head', 'TK. Tổng Hợp Hoa', 'active', null],
  [206, 'qt.khoa', 'admin', 'QT. Tổng Hợp Khoa', 'active', null],
  [207, 'bs.lam', 'doctor', 'BS. Tổng Hợp Lâm', 'locked', TEAM_A],
  [208, 'dd.mai', 'nurse', 'ĐD. Tổng Hợp Mai', 'invited', TEAM_B],
  [209, 'bs.nam', 'doctor', 'BS. Tổng Hợp Nam', 'deactivated', TEAM_B],
]

const PATIENTS = [
  { n: 301, code: 'GN-9001', name: 'Bé Tổng Hợp Một', dob: '2023-03-15', sex: 'nu', team: TEAM_A, doctor: 201 },
  { n: 302, code: 'GN-9002', name: 'Bé Tổng Hợp Hai', dob: '2022-11-02', sex: 'nam', team: TEAM_A, doctor: 201 },
  { n: 303, code: 'GN-9003', name: 'Bé Tổng Hợp Ba', dob: '2024-06-20', sex: 'nu', team: TEAM_B, doctor: 203 },
  { n: 304, code: 'GH-9004', name: 'Người Tổng Hợp Bốn', dob: '2008-01-09', sex: 'nam', team: TEAM_B, doctor: 203 },
] as const

// M2-L1: caregiver accounts; links cover all six SRS statuses, a guardian with two records and a `view` link.
type UserSeed = [n: number, name: string, status: string]
const PATIENT_USERS: UserSeed[] = [
  [401, 'Mẹ Tổng Hợp An', 'active'],
  [402, 'Bà Tổng Hợp Bình', 'active'],
  [403, 'Người Tổng Hợp Bốn', 'active'],
  [404, 'Cha Tổng Hợp Cường', 'invited'],
  [405, 'Mẹ Tổng Hợp Dung', 'active'],
  [406, 'Cô Tổng Hợp Hạnh', 'active'],
  [407, 'Chú Tổng Hợp Khải', 'deactivated'],
  [408, 'Dì Tổng Hợp Lan', 'active'],
]
type LinkSeed = [
  n: number,
  user: number,
  patient: number,
  relation: string,
  basis: string,
  level: string,
  status: string,
]
const LINKS: LinkSeed[] = [
  [501, 401, 301, 'Mẹ', 'guardian', 'full', 'active'],
  [502, 401, 302, 'Mẹ', 'guardian', 'full', 'active'],
  [503, 402, 301, 'Bà', 'authorised', 'view', 'active'],
  [504, 403, 304, 'Bản thân', 'self', 'full', 'active'],
  [505, 404, 303, 'Cha', 'guardian', 'full', 'invited'],
  [506, 405, 303, 'Mẹ', 'guardian', 'full', 'pending'],
  [507, 406, 302, 'Cô', 'authorised', 'full', 'reconfirm'],
  [508, 407, 301, 'Chú', 'authorised', 'view', 'revoked'],
  [509, 408, 303, 'Dì', 'legalRep', 'full', 'expired'],
]
const SEED_AT = new Date('2026-12-01T00:00:00Z')

// M4-L5: every SRS 4.1a status in both modes, fixed instants (UTC). Manual video checks book a slot in the room window
// through the L6 API instead of relying on these (M4-BRD L5).
type AppointmentSeed = [n: number, patient: number, at: string, kind: string, mode: string, status: string, by: number]
const APPOINTMENTS: AppointmentSeed[] = [
  [701, 301, '2027-01-05T02:00:00Z', 'taiKham', 'trucTiep', 'choXacNhan', 401],
  [702, 301, '2027-01-12T03:00:00Z', 'tuVanGhep', 'video', 'daXacNhan', 202],
  [703, 302, '2026-12-10T02:30:00Z', 'xetNghiem', 'trucTiep', 'hoanTat', 202],
  [704, 302, '2027-01-08T08:00:00Z', 'taiKham', 'video', 'choXacNhan', 401],
  [705, 303, '2026-12-28T01:30:00Z', 'bilan', 'trucTiep', 'daXacNhan', 204],
  [706, 303, '2026-12-15T07:00:00Z', 'taiKham', 'video', 'hoanTat', 204],
  [707, 304, '2026-12-20T04:00:00Z', 'taiKham', 'trucTiep', 'huy', 403],
  [708, 304, '2027-01-15T02:00:00Z', 'tuVanGhep', 'video', 'huy', 203],
]

/** RFC 4648 base32, the TOTP secret format authenticator apps use. */
const base32 = (bytes: Buffer): string => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let out = ''
  let bits = 0
  let value = 0
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      out += alphabet[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
    value &= (1 << bits) - 1
  }
  return bits ? out + alphabet[(value << (5 - bits)) & 31] : out
}

/** Idempotent: every insert skips rows that already exist. */
export async function seed(db: Db, crypto: FieldCrypto): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .insert(careTeams)
      .values([
        { id: TEAM_A, name: 'Nhóm A (tổng hợp)' },
        { id: TEAM_B, name: 'Nhóm B (tổng hợp)' },
      ])
      .onConflictDoNothing()

    await tx
      .insert(staffUsers)
      .values(
        STAFF.map(([n, username, role, name, status]) => {
          const staffId = id(n)
          const phone = `0900${n.toString().padStart(6, '0')}`
          const mfa = status !== 'invited'
          return {
            id: staffId,
            username,
            role,
            name,
            status,
            mfa,
            totpSecretEnc: mfa
              ? crypto.encrypt(base32(randomBytes(20)), `staff_users.totp_secret_enc:${staffId}`)
              : null,
            phoneEnc: crypto.encrypt(phone, `staff_users.phone_enc:${staffId}`),
            phoneHmac: crypto.phoneHmac(phone),
            invitedAt: new Date('2026-12-01T00:00:00Z'),
          }
        }),
      )
      .onConflictDoNothing()

    await tx
      .insert(teamMembers)
      .values(STAFF.flatMap(([n, , , , , team]) => (team ? [{ teamId: team, staffId: id(n) }] : [])))
      .onConflictDoNothing()

    await tx
      .insert(patients)
      .values(
        PATIENTS.map((p) => ({
          id: id(p.n),
          code: p.code,
          name: p.name,
          dob: p.dob,
          sex: p.sex,
          diagnosis: 'Teo đường mật bẩm sinh',
          teamId: p.team,
          doctorId: id(p.doctor),
          addressEnc: crypto.encrypt(`Địa chỉ tổng hợp số ${p.n}`, `patients.address_enc:${id(p.n)}`),
        })),
      )
      .onConflictDoNothing()

    await tx
      .insert(patientUsers)
      .values(
        PATIENT_USERS.map(([n, name, status]) => {
          const userId = id(n)
          const phone = `0900${n.toString().padStart(6, '0')}`
          return {
            id: userId,
            name,
            status,
            phoneEnc: crypto.encrypt(phone, `patient_users.phone_enc:${userId}`),
            phoneHmac: crypto.phoneHmac(phone),
            noticeAcceptedAt: status === 'active' ? SEED_AT : null,
          }
        }),
      )
      .onConflictDoNothing()

    await tx
      .insert(patientLinks)
      .values(
        LINKS.map(([n, user, patient, relation, basis, level, status]) => {
          const verified = status !== 'invited' && status !== 'pending'
          return {
            id: id(n),
            userId: id(user),
            patientId: id(patient),
            relation,
            basis,
            level,
            status,
            evidence: verified ? 'Giấy tờ tổng hợp đã đối chiếu' : null,
            verifiedBy: verified ? id(202) : null,
            verifiedAt: verified ? SEED_AT : null,
            validUntil: status === 'expired' ? new Date('2026-12-10T00:00:00Z') : null,
            revokedAt: status === 'revoked' ? new Date('2026-12-15T00:00:00Z') : null,
            revokeReason: status === 'revoked' ? 'Người giám hộ thu hồi (tổng hợp)' : null,
            createdAt: SEED_AT,
          }
        }),
      )
      .onConflictDoNothing()

    const notice = { noticeVersion: 'TB-2026.1', at: SEED_AT }
    await tx
      .insert(consents)
      .values([
        {
          id: id(601),
          patientId: id(301),
          kind: 'care',
          granted: true,
          byUserId: id(401),
          byBasis: 'guardian',
          channel: 'app',
          ...notice,
        },
        {
          id: id(602),
          patientId: id(302),
          kind: 'care',
          granted: true,
          byUserId: id(401),
          byBasis: 'guardian',
          channel: 'app',
          ...notice,
        },
        {
          id: id(603),
          patientId: id(302),
          kind: 'aiReading',
          granted: false,
          byUserId: id(401),
          byBasis: 'guardian',
          channel: 'app',
          ...notice,
        },
        {
          id: id(604),
          patientId: id(304),
          kind: 'care',
          granted: true,
          byUserId: id(403),
          byBasis: 'self',
          channel: 'app',
          ...notice,
        },
        {
          id: id(605),
          patientId: id(304),
          kind: 'aiReading',
          granted: true,
          byUserId: id(403),
          byBasis: 'self',
          channel: 'app',
          withdrawnAt: new Date('2026-12-20T00:00:00Z'),
          ...notice,
        },
        // Paper decision of a guardian without an account, recorded by staff (NFR-072).
        {
          id: id(606),
          patientId: id(303),
          kind: 'care',
          granted: true,
          byUserId: null,
          byBasis: 'staff',
          channel: 'paper',
          verifiedBy: id(204),
          ...notice,
        },
      ])
      .onConflictDoNothing()

    await tx
      .insert(appointments)
      .values(
        APPOINTMENTS.map(([n, patient, at, kind, mode, status, by]) => ({
          id: id(n),
          patientId: id(patient),
          at: new Date(at),
          kind,
          mode,
          status,
          with: STAFF.find(([s]) => s === PATIENTS.find((p) => p.n === patient)?.doctor)?.[3] ?? null,
          createdBy: id(by),
          // Staff cancel carries a reason (SRS 4.1a); the caregiver's own cancel may not.
          cancelledBy: status === 'huy' ? id(by) : null,
          cancelReason: status === 'huy' && by < 400 ? 'Bác sĩ đổi lịch công tác (tổng hợp)' : null,
          version: status === 'choXacNhan' ? 1 : 2,
          createdAt: SEED_AT,
          updatedAt: SEED_AT,
        })),
      )
      .onConflictDoNothing()

    // M5-L6b: one report of each kind; the two danger ones have their alert, one of them acknowledged.
    const report = {
      at: SEED_AT,
      receivedAt: SEED_AT,
      submittedBy: id(401),
      photoCount: 0,
      rulesetVersion: TRIAGE_RULES_VERSION,
      reasons: [] as string[],
      callNow: false,
      bodyHash: 'seed',
    }
    await tx
      .insert(symptomReports)
      .values([
        {
          ...report,
          id: id(801),
          patientId: id(301),
          symptoms: ['khoTho'],
          severity: 'danger',
          reasons: ['Khó thở'],
          idempotencyKey: id(801),
        },
        {
          ...report,
          id: id(802),
          patientId: id(302),
          symptoms: ['quenThuoc'],
          severity: 'danger',
          reasons: ['Quên thuốc chống thải ghép'],
          callNow: true,
          idempotencyKey: id(802),
        },
        {
          ...report,
          id: id(803),
          patientId: id(301),
          symptoms: ['nonOi'],
          severity: 'caution',
          reasons: ['Nôn ói'],
          idempotencyKey: id(803),
        },
        {
          ...report,
          id: id(804),
          patientId: id(304),
          submittedBy: id(403),
          symptoms: [],
          noSymptoms: true,
          severity: 'stable',
          idempotencyKey: id(804),
        },
      ])
      .onConflictDoNothing()
    await tx
      .insert(dangerAlerts)
      .values([
        { id: id(901), reportId: id(801), patientId: id(301), receivedAt: SEED_AT },
        {
          id: id(902),
          reportId: id(802),
          patientId: id(302),
          receivedAt: SEED_AT,
          status: 'acknowledged',
          ackBy: id(201),
          ackAt: SEED_AT,
          version: 2,
        },
      ])
      .onConflictDoNothing()
  })
}

/**
 * Local test stack only (docker-compose.stack.yml): one known password + TOTP secret for every seeded staff account
 * that has MFA, so people can sign in. Never in production (the entry point refuses), never real accounts.
 */
export async function setDemoCredentials(db: Db, crypto: FieldCrypto, password: string, totpSecret: string) {
  const passwordHash = await hash(password)
  for (const [n, , , , status] of STAFF) {
    if (status === 'invited') continue
    const staffId = id(n)
    await db
      .update(staffUsers)
      .set({ passwordHash, totpSecretEnc: crypto.encrypt(totpSecret, `staff_users.totp_secret_enc:${staffId}`) })
      .where(eq(staffUsers.id, staffId))
  }
}

if (require.main === module) {
  if (existsSync('.env')) process.loadEnvFile('.env')
  const env = parseEnv(process.env)
  if (env.NODE_ENV === 'production') throw new Error('Refusing to seed synthetic data into production')
  const db = createDb(env.DATABASE_URL)
  const crypto = fieldCrypto(env)
  const { SEED_DEMO_PASSWORD: password, SEED_DEMO_TOTP_SECRET: totp } = process.env
  seed(db, crypto)
    .then(() => (password && totp ? setDemoCredentials(db, crypto, password, totp) : undefined))
    .finally(() => db.$client.end())
    .catch((err: unknown) => {
      // Name only: a DB error message can carry parameter values.
      console.error(`Seed failed: ${err instanceof Error ? err.name : 'unknown error'}`)
      process.exitCode = 1
    })
}
