import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { careTeams, teamMembers } from '../modules/access/schema'
import { staffUsers } from '../modules/identity/schema'
import { patients } from '../modules/patients/schema'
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
  })
}

if (require.main === module) {
  if (existsSync('.env')) process.loadEnvFile('.env')
  const env = parseEnv(process.env)
  if (env.NODE_ENV === 'production') throw new Error('Refusing to seed synthetic data into production')
  const db = createDb(env.DATABASE_URL)
  seed(db, fieldCrypto(env))
    .finally(() => db.$client.end())
    .catch((err: unknown) => {
      // Name only: a DB error message can carry parameter values.
      console.error(`Seed failed: ${err instanceof Error ? err.name : 'unknown error'}`)
      process.exitCode = 1
    })
}
