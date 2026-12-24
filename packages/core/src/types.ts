export type Role = 'caregiver' | 'nurse' | 'doctor' | 'head' | 'admin'
export type StaffRole = Exclude<Role, 'caregiver'>
export type AccountStatus = 'invited' | 'active' | 'locked' | 'deactivated'

export type Severity = 'danger' | 'caution' | 'stable'

/** Infant stool colour card: 1–3 = pale (acholic, abnormal), 4–7 = pigmented (normal). */
export type StoolColor = 1 | 2 | 3 | 4 | 5 | 6 | 7

export type SymptomKey =
  | 'sot'
  | 'vangDa'
  | 'ngua'
  | 'nonOi'
  | 'dauBung'
  | 'chuongBung'
  | 'phu'
  | 'xuatHuyet'
  | 'nuocTieuIt'
  | 'lomo'
  | 'luLan'
  | 'khoTho'
  | 'chuongBungCang'
  | 'phanBac'
  | 'tieuChay'
  | 'vetMo'
  | 'quenThuoc'

export type UrineAmount = 'binhThuong' | 'it' | 'ratIt'

import type { LabFlag, LabKey, LabPoint } from './labs'

export type { LabFlag, LabKey, LabPoint }

export interface Caregiver {
  name: string
  relation: string // "Mẹ", "Vợ", "Bản thân"
  phone: string
}

export interface MedicalHistory {
  conditions: string[] // bệnh đã được chẩn đoán
  giBleeds: number
  endoscopies: number
  cholangitis: number
  severeAdmissions: number
  surgeries: string[]
  allergies: string
  updatedAt: string
  updatedBy: string
}

export interface GrowthEntry {
  at: string
  weightKg: number
  heightCm?: number
  /** Unset when the family entered a weight without picking how the child eats. */
  appetite?: 'tot' | 'giam' | 'kem'
  note?: string
}

export type ScoreKind = 'PELD' | 'MELD'

export interface Assessment {
  id: string
  at: string
  author: string
  kind: ScoreKind
  score: number
  urgency: 'theoDoi' | 'som' | 'khan'
  opinion: string
}

export interface Complication {
  id: string
  at: string
  kind: string
  note: string
  resolved: boolean
}

export interface Donor {
  name: string
  relation: string
  bloodGroup: string
  age: number
  status: 'dangDanhGia' | 'phuHop' | 'khongPhuHop'
  stepsDone: string[]
  stepsLeft: string[]
}

export interface Patient {
  id: string
  code: string // mã hồ sơ
  name: string
  dob: string
  sex: 'nam' | 'nu'
  address: string
  insuranceNo: string
  bloodGroup: string
  diagnosis: string
  kasaiDate?: string
  caregiver: Caregiver
  weightKg: number
  heightCm: number
  /** min(height, weight) z-score; < -2 counts as growth failure in PELD. Children only. */
  growthZ: number
  /** Treating doctor ("BS phụ trách"), display only; access follows teamId. */
  doctorId: string
  /** Care team; staff scope is decided by this. */
  teamId: string
  /** Set once the transplant is done; post-transplant follow-up. */
  transplantedAt?: string
  /** Relative to call in an emergency (self-managing adults). */
  emergencyContact?: Caregiver
  labs: Partial<Record<LabKey, LabPoint[]>>
  stoolHistory: { at: string; color: StoolColor }[]
  transplant: TransplantStep[]
  history: MedicalHistory
  growth: GrowthEntry[]
  assessments: Assessment[]
  complications: Complication[]
  donor?: Donor
  /** Patient asked to hear about transplant; staff call back. */
  consultRequest?: { at: string; note: string; status: 'moi' | 'daLienHe' }
  nextVisit?: string
}

export interface SymptomReport {
  id: string
  patientId: string
  at: string
  symptoms: SymptomKey[]
  /** Explicit “no symptoms today” check-in; stays in the record, out of the clinician review queue. */
  noSymptoms?: boolean
  temperature?: number
  stoolColor?: StoolColor
  urine?: UrineAmount
  appetite?: GrowthEntry['appetite']
  note?: string
  photoCount: number
  status: 'new' | 'reviewed'
}

export interface Medication {
  id: string
  patientId: string
  name: string
  dose: string
  times: string[] // "07:00"
  note?: string
  startedAt?: string
  stoppedAt?: string
}

export interface DoseLog {
  medId: string
  time: string
  date: string // yyyy-mm-dd
}

export type StepStatus = 'done' | 'active' | 'todo'

export interface TransplantStep {
  key: string
  title: string
  /** Plain wording for the patient app when the staff title is jargon ('Bilan'). */
  patientTitle?: string
  status: StepStatus
  date?: string
  missing?: string[]
  note?: string
}

export interface Message {
  id: string
  patientId: string
  from: 'caregiver' | 'staff'
  author: string
  /** Account that wrote it: several relatives (or staff) share one side of a thread. */
  senderId?: string
  at: string
  text: string
  photos?: number
  pending?: boolean
}

export interface StaffUser {
  id: string
  name: string
  username: string
  phone: string
  role: StaffRole
  title: string
  teamIds: string[] // empty for head/admin
  status: AccountStatus
  mfa: boolean
  lastLoginAt?: string
  lockedUntil?: string // set = auto lock; status 'locked' without it = manual lock
  invitedAt?: string
  pledgeVersion?: string
  patientCount: number // derived in api.staff()
  /** @deprecated use status; kept until the admin screens move to it. */
  active?: boolean
}

export interface CareTeam {
  id: string
  name: string
  memberIds: string[]
}

export interface PatientUser {
  id: string
  name: string
  phone: string
  status: AccountStatus
  lastLoginAt?: string
  noticeAcceptedAt?: string // unset = first login, send to activate
}

export type LinkBasis = 'self' | 'guardian' | 'authorised' | 'legalRep'

export interface PatientLink {
  id: string
  userId: string // PatientUser.id
  patientId: string
  relation: string // "Bản thân", "Mẹ", "Chồng"
  basis: LinkBasis // basis === 'self' feeds who.ts isSelf()
  level: 'full' | 'view'
  status: 'invited' | 'pending' | 'active' | 'reconfirm' | 'revoked' | 'expired'
  evidence?: string
  verifiedBy?: string // staff id
  createdAt: string
}

/** Break-glass grant: emergency access outside one's teams. */
export interface AccessGrant {
  id: string
  /** Absent = break-glass; `onCall` comes with one danger alert (M5-L12, OQ-033). */
  kind?: 'breakGlass' | 'onCall'
  userId: string
  patientId: string
  reason: string
  at: string
  expiresAt: string
  revokedAt?: string
  reviewedBy?: string
  reviewNote?: string
}

export type ConsentKind = 'care' | 'aiReading' | 'research'

export interface Consent {
  id: string
  patientId: string
  kind: ConsentKind
  granted: boolean
  noticeVersion: string // 'TB-2026.1'
  byUserId: string
  byBasis: LinkBasis | 'staff'
  childAgreed?: boolean
  channel: 'app' | 'paper'
  at: string
}

/** Signed-in principal. The backend derives the same from the token on every request. */
export interface Me {
  id: string
  kind: 'staff' | 'patient'
  name: string
  role: Role
  title?: string
  status: AccountStatus
  teamIds: string[]
  links: PatientLink[] // active only
  grants: AccessGrant[] // unexpired
  patientId?: string // selected record (patient side)
  /** Patient side (M2-L17): records this account decides for and has not consented to yet; asked one by one. */
  consentPending?: string[]
}

export type AuditGroup = 'auth' | 'view' | 'edit' | 'document' | 'export' | 'admin' | 'alert'

export interface AuditEvent {
  id: string
  at: string
  actorId: string
  actorName: string
  actorRole: Role
  action: string
  outcome: 'ok' | 'denied'
  patientId?: string
  patientCode?: string
  targetId?: string
  reason?: string
  detail?: Record<string, string | number | boolean> // field names, counts, keys; never clinical values or message text
  device?: string
  reviewedBy?: string
  reviewNote?: string
}

/* ---------- Clinical record ---------- */

export type NoteKind = 'benhSu' | 'khamLamSang' | 'chanDoan' | 'keHoach'

export interface ClinicalNote {
  id: string
  patientId: string
  at: string
  author: string
  kind: NoteKind
  text: string
}

export type DocKind = 'xetNghiem' | 'sieuAm' | 'noiSoi' | 'ctMri' | 'toaThuoc' | 'giayRaVien' | 'khac'

/** One value read off a document by AI, waiting for staff with document:approve to confirm. */
export interface ExtractedLab {
  key: LabKey
  value: number
  /** 0–1. Below 0.8 the UI asks the reviewer to check the source. */
  confidence: number
  sourceText: string
  /** Qualitative result as printed ("Âm tính"); value then holds the index. */
  text?: string
  /** Reference range and unit exactly as printed on the sheet. */
  ref?: string
  unit?: string
  flag?: LabFlag
  page?: number // 0-based index into pageList
}

export type PageQuality = 'ok' | 'blurry' | 'glare' | 'cut'

/** shortcut: uri is a data:/blob:/file: URL kept in the in-memory mock; upload to object storage when the API exists. */
export interface DocPage {
  uri: string
  mime: string
  quality?: PageQuality
  width?: number
  height?: number
}

/** Who the sheet says it belongs to, as read. Checked against the record by identityCheck(). */
export interface ReadIdentity {
  name?: string
  dob?: string
  birthYear?: number
  code?: string
  sourceText?: string
}

export interface MedicalDocument {
  id: string
  patientId: string
  kind: DocKind
  title: string
  at: string // date the exam was done
  uploadedAt: string
  uploadedBy: 'caregiver' | 'staff'
  pages: number
  /** AI pipeline: none → reading → extracted → approved/rejected by a nurse or doctor (document:approve) */
  ai: 'none' | 'reading' | 'extracted' | 'approved' | 'rejected'
  extracted?: { labs: ExtractedLab[]; findings?: string }
  /** Doctor's conclusion / next step written against this result. Visible to the family. */
  conclusion?: string
  reviewedBy?: string
  reviewedById?: string
  reviewedByRole?: Role
  pageList?: DocPage[]
  /** Date printed on the sheet (collection, else report). Confirmed by the reviewer at approval. */
  sheetDate?: string
  identity?: ReadIdentity
  /** Where values came from. 'demo' = invented by the mock reader, never from the file. */
  reader?: 'ai' | 'demo' | 'manual'
  source?: 'file' | 'camera'
  /** PatientLink.relation of the patient-side uploader ('Bản thân', 'Mẹ'…). */
  uploaderRelation?: string
}

/* ---------- Appointments & telehealth ---------- */

export type VisitKind = 'taiKham' | 'tuVanGhep' | 'bilan' | 'xetNghiem'

export interface Appointment {
  id: string
  patientId: string
  at: string
  kind: VisitKind
  mode: 'trucTiep' | 'video'
  status: 'choXacNhan' | 'daXacNhan' | 'hoanTat' | 'huy'
  with?: string // staff name
  reason?: string
}

/* ---------- Education ---------- */

export type ArticleTopic = 'nguyHiem' | 'dinhDuong' | 'chamSoc' | 'ghepGan'

export interface Article {
  id: string
  topic: ArticleTopic
  title: string
  summary: string
  body: string[]
  audience: 'tre' | 'nguoiLon' | 'tatCa'
}
