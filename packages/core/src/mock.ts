import type {
  AccessGrant,
  Appointment,
  AuditEvent,
  CareTeam,
  ClinicalNote,
  Consent,
  Donor,
  LabKey,
  LabPoint,
  MedicalDocument,
  MedicalHistory,
  Medication,
  Message,
  Patient,
  PatientLink,
  PatientUser,
  StaffUser,
  StoolColor,
  SymptomReport,
  TransplantStep,
} from './types'

// Demo data only. Every name, phone number and record here is invented.

const now = Date.now()
const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString()
const daysAgo = (d: number) => hoursAgo(d * 24)
const at = (dayOffset: number, hh: number, mm = 0) => {
  const d = new Date(now + dayOffset * 86400_000)
  d.setHours(hh, mm, 0, 0)
  return d.toISOString()
}

/** Monthly series ending today, moving from `from` to `to` with a small wobble. */
function series(from: number, to: number, months = 8, wobble = 0.06): LabPoint[] {
  return Array.from({ length: months }, (_, i) => {
    const t = i / (months - 1)
    const base = from + (to - from) * t
    const w = i === months - 1 ? 0 : Math.sin(i * 2.1) * wobble * base
    return { at: daysAgo((months - 1 - i) * 30), value: Math.round((base + w) * 100) / 100 }
  })
}

const stool = (colors: StoolColor[]) => colors.map((color, i) => ({ at: daysAgo(colors.length - 1 - i), color }))

// endedDaysAgo: when the last done step finished, so a transplanted patient's workup dates precede the surgery.
const transplantFlow = (doneUntil: number, extra: Partial<Record<string, Partial<TransplantStep>>> = {}, endedDaysAgo = 0): TransplantStep[] =>
  [
    { key: 'tuvan', title: 'Tư vấn ghép gan' },
    { key: 'nguoihien', title: 'Xác định người hiến' },
    { key: 'bilan-nhan', title: 'Bilan người nhận', patientTitle: 'Xét nghiệm, khám trước ghép (người nhận)' },
    { key: 'bilan-hien', title: 'Bilan người hiến', patientTitle: 'Xét nghiệm, khám trước ghép (người hiến)' },
    { key: 'hoidong', title: 'Hội đồng ghép duyệt' },
    { key: 'quocgia', title: 'Đăng ký hệ thống ghép quốc gia' },
    { key: 'phauthuat', title: 'Lên lịch phẫu thuật' },
  ].map((s, i) => ({
    ...s,
    status: i < doneUntil ? 'done' : i === doneUntil ? 'active' : 'todo',
    date: i < doneUntil ? daysAgo(endedDaysAgo + (doneUntil - i) * 18) : undefined,
    ...extra[s.key],
  }))

type Labs = Partial<Record<LabKey, LabPoint[]>>
const labs = (
  bili: [number, number],
  alb: [number, number],
  inr: [number, number],
  ggt: [number, number],
  plt: [number, number],
  cr: [number, number] = [24, 27],
  na: [number, number] = [138, 136],
): Labs => ({
  bilirubin: series(...bili),
  albumin: series(...alb, 8, 0.03),
  inr: series(...inr, 8, 0.03),
  ggt: series(...ggt),
  ast: series(bili[1] * 0.9, bili[1] * 1.1),
  alt: series(bili[1] * 0.7, bili[1] * 0.85),
  plt: series(...plt),
  hb: series(10.8, 9.9, 8, 0.02),
  creatinine: series(...cr, 8, 0.05),
  sodium: series(...na, 8, 0.005),
  // Monthly panel the department orders alongside the core labs (invented values).
  biliDirect: series(bili[0] * 0.65, bili[1] * 0.7),
  alp: series(560, 720, 4),
  protein: series(64, 58, 4),
  nh3: series(48, 62, 3),
  pt: series(12.8, 12.8 + (inr[1] - 1) * 10, 4),
  ptPercent: series(92, Math.max(40, 100 - (inr[1] - 1) * 80), 4),
  aptt: series(31, 36, 4),
  fibrinogen: series(2.6, 2.1, 4),
  wbc: series(11.2, 12.6, 4),
  neuPct: series(44, 47, 4),
  lymPct: series(40, 36, 4),
  rbc: series(4.3, 3.9, 4),
  hct: series(33, 30, 4),
  mcv: series(78, 80, 4),
  urea: series(3.1, 3.6, 4),
  potassium: series(4.2, 3.6, 4),
  chloride: series(102, 99, 4),
  crp: series(3.5, 6.2, 4),
  glucose: series(4.8, 4.5, 3),
  tsh: series(3.2, 4.1, 2),
})

/** One-off serology at work-up, printed with the lab's own reference (invented values). */
const serology = (when: string): Labs => ({
  hbsag: [{ at: when, value: 0.21, text: 'Âm tính', ref: '< 1.0 S/CO' }],
  antiHcv: [{ at: when, value: 0.11, text: 'Âm tính', ref: '< 1.0 S/CO' }],
  hiv: [{ at: when, value: 0.09, text: 'Âm tính', ref: '< 1.0 S/CO' }],
  cmvIgm: [{ at: when, value: 0.32, text: 'Âm tính', ref: '< 0.9 Index' }],
  cmvIgg: [{ at: when, value: 142, text: 'Dương tính', ref: '< 6.0 U/mL', flag: 'pos' }],
  ebvIgg: [{ at: when, value: 3.1, text: 'Âm tính', ref: '< 20 U/mL' }],
  toxoIgm: [{ at: when, value: 0.06, text: 'Âm tính', ref: '< 0.5 Index' }],
  rubellaIgg: [{ at: when, value: 58, text: 'Dương tính', ref: '< 5.0 IU/mL', flag: 'pos' }],
})

const hist = (h: Partial<MedicalHistory>): MedicalHistory => ({
  conditions: [],
  giBleeds: 0,
  endoscopies: 0,
  cholangitis: 0,
  severeAdmissions: 0,
  surgeries: [],
  allergies: 'Chưa ghi nhận',
  updatedAt: daysAgo(20),
  updatedBy: 'BS. Lâm Quốc Bảo',
  ...h,
})

const growth = (w0: number, w1: number, h0?: number, h1?: number, appetiteLast: 'tot' | 'giam' | 'kem' = 'tot') =>
  Array.from({ length: 6 }, (_, i) => ({
    at: daysAgo((5 - i) * 14),
    weightKg: Math.round((w0 + ((w1 - w0) * i) / 5) * 10) / 10,
    heightCm: h0 && h1 ? Math.round(h0 + ((h1 - h0) * i) / 5) : undefined,
    appetite: i === 5 ? appetiteLast : ('tot' as const),
  }))

const donor = (d: Partial<Donor> & Pick<Donor, 'name' | 'relation'>): Donor => ({
  bloodGroup: 'O+',
  age: 32,
  status: 'dangDanhGia',
  stepsDone: [],
  stepsLeft: [],
  ...d,
})

export const patients: Patient[] = [
  {
    id: 'p1', code: 'GN-2411', name: 'Trần Minh Khang', dob: '2026-04-02', sex: 'nam',
    address: 'P. Tân Định, TP. Hồ Chí Minh', insuranceNo: 'TE1797 2411 0001', bloodGroup: 'O+',
    diagnosis: 'Teo đường mật bẩm sinh, sau phẫu thuật Kasai', kasaiDate: '2026-05-20',
    caregiver: { name: 'Nguyễn Thị Hạnh', relation: 'Mẹ', phone: '0903 412 118' },
    weightKg: 6.4, heightCm: 63, growthZ: -2.4, doctorId: 'd1', teamId: 't1',
    labs: { ...labs([95, 171], [34, 28], [1.15, 1.6], [420, 610], [210, 118]), ...serology(daysAgo(70)) },
    stoolHistory: stool([5, 5, 4, 4, 3, 3, 2]),
    transplant: transplantFlow(3, { 'bilan-hien': { missing: ['CT gan thể tích', 'Xét nghiệm HLA', 'Khám tâm lý'] } }),
    history: hist({ conditions: ['Teo đường mật bẩm sinh type III'], cholangitis: 2, severeAdmissions: 1, surgeries: ['Kasai 20/05/2026'] }),
    growth: growth(5.6, 6.4, 58, 63, 'giam'),
    assessments: [{ id: 'as1', at: daysAgo(12), author: 'BS. Lâm Quốc Bảo', kind: 'PELD', score: 21, urgency: 'som', opinion: 'Kasai thất bại một phần, vàng da tăng dần. Chuẩn bị ghép người cho sống trong 3 tháng.' }],
    complications: [{ id: 'c1', at: daysAgo(40), kind: 'Nhiễm trùng đường mật', note: 'Điều trị kháng sinh 10 ngày, ổn.', resolved: true }],
    donor: donor({ name: 'Trần Văn Hùng', relation: 'Bố', age: 34, stepsDone: ['Nhóm máu', 'Xét nghiệm virus', 'Siêu âm gan'], stepsLeft: ['CT gan thể tích', 'Xét nghiệm HLA', 'Khám tâm lý'] }),
    nextVisit: at(3, 8, 30),
  },
  {
    id: 'p2', code: 'GN-2388', name: 'Lê Ngọc Bảo An', dob: '2024-09-11', sex: 'nu',
    address: 'TP. Biên Hòa, Đồng Nai', insuranceNo: 'TE7502 2388 0002', bloodGroup: 'A+',
    diagnosis: 'Hội chứng Alagille', caregiver: { name: 'Lê Văn Tùng', relation: 'Bố', phone: '0938 220 541' },
    weightKg: 9.8, heightCm: 80, growthZ: -2.1, doctorId: 'd1', teamId: 't1',
    labs: labs([80, 120], [36, 33], [1.1, 1.3], [800, 940], [260, 230]),
    stoolHistory: stool([5, 5, 5, 4, 5, 5, 4]),
    transplant: transplantFlow(1),
    history: hist({ conditions: ['Hội chứng Alagille', 'Hẹp động mạch phổi nhẹ'], endoscopies: 0, severeAdmissions: 0 }),
    growth: growth(9.1, 9.8, 77, 80),
    assessments: [],
    complications: [],
    consultRequest: { at: daysAgo(2), note: 'Gia đình muốn nghe tư vấn ghép, bố có thể hiến.', status: 'moi' },
    nextVisit: at(6, 9),
  },
  {
    id: 'p3', code: 'GN-2352', name: 'Phạm Gia Huy', dob: '2025-11-23', sex: 'nam',
    address: 'TP. Mỹ Tho, Tiền Giang', insuranceNo: 'TE8201 2352 0003', bloodGroup: 'B+',
    diagnosis: 'Teo đường mật bẩm sinh, Kasai thất bại', kasaiDate: '2026-01-15',
    caregiver: { name: 'Võ Thị Thu', relation: 'Mẹ', phone: '0977 105 362' },
    weightKg: 8.1, heightCm: 72, growthZ: -1.6, doctorId: 'd2', teamId: 't1',
    labs: labs([150, 240], [32, 26], [1.3, 1.9], [500, 520], [160, 82]),
    stoolHistory: stool([2, 2, 1, 2, 2, 1, 1]),
    transplant: transplantFlow(5, { quocgia: { missing: ['Biên bản hội đồng có chữ ký'] } }),
    history: hist({ conditions: ['Teo đường mật bẩm sinh', 'Tăng áp lực tĩnh mạch cửa'], giBleeds: 1, endoscopies: 2, cholangitis: 3, severeAdmissions: 2, surgeries: ['Kasai 15/01/2026', 'Thắt tĩnh mạch thực quản 08/2026'] }),
    growth: growth(7.6, 8.1, 69, 72, 'kem'),
    assessments: [{ id: 'as2', at: daysAgo(30), author: 'BS. Trịnh Thu Hà', kind: 'PELD', score: 26, urgency: 'khan', opinion: 'Bệnh gan giai đoạn cuối, xuất huyết tiêu hóa đã một lần. Ưu tiên ghép sớm nhất.' }],
    complications: [
      { id: 'c2', at: daysAgo(90), kind: 'Xuất huyết tiêu hóa', note: 'Thắt tĩnh mạch thực quản qua nội soi.', resolved: true },
      { id: 'c3', at: daysAgo(6), kind: 'Báng bụng', note: 'Đang dùng lợi tiểu.', resolved: false },
    ],
    donor: donor({ name: 'Võ Thị Thu', relation: 'Mẹ', bloodGroup: 'B+', age: 29, status: 'phuHop', stepsDone: ['Nhóm máu', 'Xét nghiệm virus', 'CT gan thể tích', 'Xét nghiệm HLA', 'Khám tâm lý'], stepsLeft: [] }),
    nextVisit: at(1, 7, 30),
  },
  {
    id: 'p4', code: 'GN-2290', name: 'Đỗ Thảo Vy', dob: '2021-06-30', sex: 'nu',
    address: 'TP. Thủ Dầu Một, Bình Dương', insuranceNo: 'TE7401 2290 0004', bloodGroup: 'O+',
    diagnosis: 'PFIC type 2', caregiver: { name: 'Đỗ Minh Quân', relation: 'Bố', phone: '0912 668 230' },
    weightKg: 15.2, heightCm: 101, growthZ: -0.9, doctorId: 'd2', teamId: 't1',
    labs: labs([60, 72], [38, 37], [1.0, 1.05], [30, 34], [240, 236]),
    stoolHistory: stool([6, 6, 6, 5, 6, 6, 6]),
    transplant: [],
    history: hist({ conditions: ['PFIC type 2'], severeAdmissions: 0 }),
    growth: growth(14.6, 15.2, 99, 101),
    assessments: [],
    complications: [],
    nextVisit: at(20, 8),
  },
  {
    id: 'p5', code: 'GN-2417', name: 'Huỳnh Tuấn Kiệt', dob: '2025-02-14', sex: 'nam',
    address: 'TP. Long Xuyên, An Giang', insuranceNo: 'TE8901 2417 0005', bloodGroup: 'A+',
    diagnosis: 'Xơ gan sau viêm gan sơ sinh', caregiver: { name: 'Huỳnh Thị Mai', relation: 'Bà ngoại', phone: '0868 904 117' },
    weightKg: 9.0, heightCm: 76, growthZ: -1.2, doctorId: 'd1', teamId: 't1',
    labs: labs([40, 58], [37, 34], [1.05, 1.2], [180, 210], [190, 140]),
    stoolHistory: stool([5, 5, 6, 5, 5, 5, 5]),
    transplant: transplantFlow(0),
    history: hist({ conditions: ['Viêm gan sơ sinh', 'Xơ gan'] }),
    growth: growth(8.6, 9.0, 74, 76),
    assessments: [],
    complications: [],
    nextVisit: at(10, 9),
  },
  {
    id: 'p6', code: 'GN-2101', name: 'Nguyễn Khánh Linh', dob: '2012-03-08', sex: 'nu',
    address: 'TP. Thủ Đức, TP. Hồ Chí Minh', insuranceNo: 'HS4791 2101 0006', bloodGroup: 'A-',
    diagnosis: 'Bệnh Wilson', caregiver: { name: 'Nguyễn Thị Lan', relation: 'Mẹ', phone: '0909 551 784' },
    weightKg: 41, heightCm: 152, growthZ: -0.3, doctorId: 'd2', teamId: 't1',
    labs: labs([30, 22], [38, 40], [1.1, 1.0], [70, 45], [210, 225], [52, 55], [139, 139]),
    stoolHistory: stool([6, 6, 6, 6, 6, 6, 6]),
    transplant: [],
    history: hist({ conditions: ['Bệnh Wilson'], allergies: 'Penicillin (nổi mẩn)' }),
    growth: growth(40, 41, 150, 152),
    assessments: [],
    complications: [],
    nextVisit: at(35, 8),
  },
  {
    id: 'p7', code: 'GH-0512', name: 'Lý Văn Thành', dob: '1978-08-19', sex: 'nam',
    address: 'TP. Cần Thơ', insuranceNo: 'GD4929 0512 0007', bloodGroup: 'O+',
    diagnosis: 'Xơ gan do viêm gan B, ung thư biểu mô tế bào gan (HCC) trong tiêu chuẩn Milan',
    caregiver: { name: 'Lý Văn Thành', relation: 'Bản thân', phone: '0907 318 552' },
    emergencyContact: { name: 'Lý Thị Ngọc', relation: 'Em gái', phone: '0907 318 553' },
    weightKg: 61, heightCm: 168, growthZ: 0, doctorId: 'd3', teamId: 't2',
    labs: labs([34, 58], [33, 29], [1.2, 1.5], [90, 120], [110, 78], [80, 118], [137, 131]),
    stoolHistory: [],
    transplant: transplantFlow(2, { 'bilan-nhan': { missing: ['MRI gan có thuốc tương phản', 'Đánh giá tim mạch'] } }),
    history: hist({ conditions: ['Viêm gan B mạn', 'Xơ gan Child-Pugh B', 'HCC 2 khối (2,1 cm và 1,4 cm)'], giBleeds: 1, endoscopies: 3, severeAdmissions: 2, surgeries: ['TACE 06/2026'], updatedBy: 'BS. Hoàng Minh Đức' }),
    growth: growth(63, 61, undefined, undefined, 'giam'),
    assessments: [{ id: 'as3', at: daysAgo(8), author: 'BS. Hoàng Minh Đức', kind: 'MELD', score: 19, urgency: 'som', opinion: 'HCC trong tiêu chuẩn Milan sau TACE. Cần hoàn tất MRI để đánh giá lại trước hội đồng.' }],
    complications: [{ id: 'c4', at: daysAgo(15), kind: 'Báng bụng', note: 'Chọc tháo 3 lít, đáp ứng lợi tiểu.', resolved: false }],
    donor: donor({ name: 'Lý Thị Ngọc', relation: 'Em gái', bloodGroup: 'O+', age: 38, stepsDone: ['Nhóm máu', 'Xét nghiệm virus'], stepsLeft: ['Siêu âm gan', 'CT gan thể tích', 'Khám tâm lý'] }),
    nextVisit: at(2, 13, 30),
  },
  {
    id: 'p8', code: 'GH-0547', name: 'Trương Thị Mỹ Dung', dob: '1969-01-27', sex: 'nu',
    address: 'TP. Vũng Tàu, Bà Rịa - Vũng Tàu', insuranceNo: 'HT3792 0547 0008', bloodGroup: 'B+',
    diagnosis: 'Xơ gan do rượu, giai đoạn mất bù',
    caregiver: { name: 'Phan Văn Lộc', relation: 'Chồng', phone: '0918 774 290' },
    weightKg: 52, heightCm: 155, growthZ: 0, doctorId: 'd3', teamId: 't2',
    labs: labs([60, 98], [30, 25], [1.4, 1.9], [150, 180], [95, 64], [90, 150], [134, 128]),
    stoolHistory: [],
    transplant: transplantFlow(1),
    history: hist({ conditions: ['Xơ gan do rượu', 'Bệnh não gan độ II'], giBleeds: 2, endoscopies: 4, severeAdmissions: 3, updatedBy: 'BS. Hoàng Minh Đức' }),
    growth: growth(55, 52, undefined, undefined, 'kem'),
    assessments: [],
    complications: [{ id: 'c5', at: daysAgo(4), kind: 'Bệnh não gan', note: 'Lú lẫn nhẹ, tăng lactulose.', resolved: false }],
    nextVisit: at(4, 8),
  },
  {
    id: 'p9', code: 'GH-0498', name: 'Phan Văn Lộc', dob: '1972-05-14', sex: 'nam',
    address: 'TP. Vũng Tàu, Bà Rịa - Vũng Tàu', insuranceNo: 'GD4979 0498 0009', bloodGroup: 'A+',
    diagnosis: 'Xơ gan do viêm gan C, sau ghép gan từ người cho sống', transplantedAt: daysAgo(240),
    caregiver: { name: 'Phan Văn Lộc', relation: 'Bản thân', phone: '0918 774 290' },
    emergencyContact: { name: 'Phan Minh Tâm', relation: 'Con trai', phone: '0918 774 291' },
    weightKg: 70, heightCm: 170, growthZ: 0, doctorId: 'd3', teamId: 't2',
    labs: labs([18, 15], [38, 41], [1.1, 1.02], [60, 38], [150, 190], [95, 98], [139, 140]),
    stoolHistory: [],
    transplant: transplantFlow(7, {}, 240),
    history: hist({ conditions: ['Viêm gan C đã điều trị', 'Ghép gan từ người cho sống'], surgeries: ['Ghép gan 04/2026'], updatedBy: 'BS. Hoàng Minh Đức' }),
    growth: growth(68, 70),
    assessments: [],
    complications: [],
    donor: donor({ name: 'Phan Minh Tâm', relation: 'Con trai', bloodGroup: 'A+', age: 27, status: 'phuHop', stepsDone: ['Nhóm máu', 'Xét nghiệm virus', 'CT gan thể tích', 'Khám tâm lý'], stepsLeft: [] }),
    nextVisit: at(7, 9),
  },
]

export const reports: SymptomReport[] = [
  { id: 'r1', patientId: 'p3', at: hoursAgo(0.4), symptoms: ['sot', 'vangDa'], temperature: 38.9, stoolColor: 1, urine: 'it', note: 'Bé sốt từ chiều, bú ít.', photoCount: 2, status: 'new' },
  { id: 'r7', patientId: 'p8', at: hoursAgo(1), symptoms: ['lomo', 'chuongBung'], urine: 'it', note: 'Vợ tôi ngủ li bì từ sáng, gọi khó dậy.', photoCount: 0, status: 'new' },
  { id: 'r2', patientId: 'p1', at: hoursAgo(1.5), symptoms: ['vangDa'], stoolColor: 2, note: 'Phân nhạt hơn hôm qua.', photoCount: 1, status: 'new' },
  { id: 'r3', patientId: 'p2', at: hoursAgo(3), symptoms: ['ngua'], stoolColor: 5, note: 'Bé gãi nhiều về đêm.', photoCount: 0, status: 'new' },
  { id: 'r4', patientId: 'p5', at: hoursAgo(6), symptoms: ['chuongBung', 'nuocTieuIt'], stoolColor: 5, photoCount: 0, status: 'new' },
  { id: 'r8', patientId: 'p7', at: hoursAgo(9), symptoms: ['phu'], urine: 'binhThuong', note: 'Phù chân nhiều hơn tuần trước.', photoCount: 1, status: 'new' },
  { id: 'r5', patientId: 'p4', at: hoursAgo(20), symptoms: [], stoolColor: 6, note: 'Bé ăn ngủ tốt.', photoCount: 0, status: 'reviewed' },
  { id: 'r6', patientId: 'p6', at: hoursAgo(30), symptoms: [], stoolColor: 6, photoCount: 0, status: 'reviewed' },
  { id: 'r9', patientId: 'p9', at: hoursAgo(26), symptoms: [], note: 'Uống thuốc đủ, ăn ngủ tốt.', photoCount: 0, status: 'reviewed' },
]

export const medications: Medication[] = [
  { id: 'm1', patientId: 'p1', name: 'Ursodeoxycholic acid 50 mg', dose: '1 gói', times: ['07:00', '19:00'], note: 'Uống sau bú', startedAt: daysAgo(200) },
  { id: 'm2', patientId: 'p1', name: 'Vitamin K1', dose: '2 mg', times: ['08:00'], startedAt: daysAgo(200) },
  { id: 'm3', patientId: 'p1', name: 'Vitamin ADE', dose: '1 ml', times: ['08:00'], startedAt: daysAgo(200) },
  { id: 'm4', patientId: 'p1', name: 'Bactrim', dose: '2,5 ml', times: ['20:00'], note: 'Dự phòng nhiễm trùng đường mật', startedAt: daysAgo(40) },
  { id: 'm5', patientId: 'p7', name: 'Entecavir 0,5 mg', dose: '1 viên', times: ['06:00'], note: 'Uống lúc đói', startedAt: daysAgo(900) },
  { id: 'm6', patientId: 'p7', name: 'Spironolactone 25 mg', dose: '2 viên', times: ['07:00'], startedAt: daysAgo(30) },
  { id: 'm7', patientId: 'p7', name: 'Furosemide 40 mg', dose: '1 viên', times: ['07:00'], startedAt: daysAgo(30) },
  { id: 'm8', patientId: 'p7', name: 'Propranolol 10 mg', dose: '1 viên', times: ['07:00', '19:00'], startedAt: daysAgo(300) },
  { id: 'm9', patientId: 'p3', name: 'Spironolactone 25 mg', dose: '1/2 viên', times: ['08:00'], startedAt: daysAgo(6) },
  { id: 'm10', patientId: 'p9', name: 'Tacrolimus 1 mg', dose: '2 viên', times: ['08:00', '20:00'], note: 'Uống đúng giờ, cách bữa ăn 1 giờ', startedAt: daysAgo(240) },
  { id: 'm11', patientId: 'p9', name: 'Mycophenolate 500 mg', dose: '1 viên', times: ['08:00', '20:00'], startedAt: daysAgo(240) },
]

export const messages: Message[] = [
  { id: 'g1', patientId: 'p1', from: 'caregiver', author: 'Mẹ Nguyễn Thị Hạnh', senderId: 'u1', at: hoursAgo(26), text: 'Bác sĩ ơi, bé uống vitamin K trước hay sau bú ạ?' },
  { id: 'g2', patientId: 'p1', from: 'staff', author: 'ĐD. Phan Thanh Trúc', senderId: 'n1', at: hoursAgo(25), text: 'Chị cho bé uống sau bú 30 phút nhé. Nếu bé nôn trong vòng 15 phút thì báo lại khoa.' },
  { id: 'g3', patientId: 'p7', from: 'caregiver', author: 'Lý Văn Thành', senderId: 'u8', at: hoursAgo(10), text: 'Tôi gửi ảnh chân phù, nhờ bác sĩ xem có cần tăng thuốc lợi tiểu không.', photos: 1 },
]

type StaffSeed = Pick<StaffUser, 'id' | 'name' | 'username' | 'phone' | 'role' | 'title' | 'teamIds'> & Partial<StaffUser>
const sf = (u: StaffSeed): StaffUser => {
  const v: StaffUser = { status: 'active', mfa: true, pledgeVersion: 'CK-2026.1', patientCount: 0, ...u }
  return { ...v, active: v.status === 'active' } // deprecated alias until the admin screens read status
}

/** Usernames are the demo logins. patientCount stays 0 here: api derives it from teams. */
export const staff: StaffUser[] = [
  sf({ id: 'd1', name: 'BS. Lâm Quốc Bảo', username: 'lqbao', phone: '0903 100 201', role: 'head', title: 'Trưởng khoa', teamIds: [], lastLoginAt: hoursAgo(3) }),
  sf({ id: 'd2', name: 'BS. Trịnh Thu Hà', username: 'ttha', phone: '0903 100 202', role: 'doctor', title: 'Bác sĩ điều trị', teamIds: ['t1'], lastLoginAt: hoursAgo(2.35) }),
  sf({ id: 'd3', name: 'BS. Hoàng Minh Đức', username: 'hmduc', phone: '0903 100 203', role: 'doctor', title: 'Bác sĩ ghép gan người lớn', teamIds: ['t2'], lastLoginAt: hoursAgo(6) }),
  sf({ id: 'n1', name: 'ĐD. Phan Thanh Trúc', username: 'pttruc', phone: '0903 100 204', role: 'nurse', title: 'Điều dưỡng trưởng', teamIds: ['t1', 't2'], lastLoginAt: hoursAgo(4) }),
  sf({ id: 'n2', name: 'ĐD. Lý Hoàng Nam', username: 'lhnam', phone: '0903 100 205', role: 'nurse', title: 'Điều dưỡng điều phối ghép', teamIds: ['t2'], status: 'invited', mfa: false, pledgeVersion: undefined, invitedAt: hoursAgo(20) }),
  sf({ id: 'a1', name: 'Mai Xuân Phúc', username: 'mxphuc', phone: '0903 100 206', role: 'admin', title: 'Quản trị hệ thống', teamIds: [], lastLoginAt: hoursAgo(5) }),
]

export const teams: CareTeam[] = [
  { id: 't1', name: 'Gan mật và ghép gan trẻ em', memberIds: ['d2', 'n1'] },
  { id: 't2', name: 'Ghép gan người lớn', memberIds: ['d3', 'n1'] },
]

const pu = (id: string, name: string, phone: string, u: Partial<PatientUser> = {}): PatientUser =>
  ({ id, name, phone, status: 'active', noticeAcceptedAt: daysAgo(60), lastLoginAt: hoursAgo(Number(id.slice(1)) * 7), ...u })

export const patientUsers: PatientUser[] = [
  pu('u1', 'Nguyễn Thị Hạnh', '0903 412 118'),
  pu('u2', 'Trần Văn Hùng', '0903 412 119'),
  pu('u3', 'Lê Văn Tùng', '0938 220 541', { noticeAcceptedAt: undefined, lastLoginAt: undefined }), // first-login demo
  pu('u4', 'Võ Thị Thu', '0977 105 362'),
  pu('u5', 'Đỗ Minh Quân', '0912 668 230'),
  pu('u6', 'Huỳnh Thị Mai', '0868 904 117'),
  pu('u7', 'Nguyễn Thị Lan', '0909 551 784', { status: 'locked', lastLoginAt: daysAgo(20) }), // admin unlock demo
  pu('u8', 'Lý Văn Thành', '0907 318 552'),
  pu('u9', 'Phan Văn Lộc', '0918 774 290'),
  pu('u11', 'Lý Thị Ngọc', '0907 318 553'),
]

const lk = (id: string, userId: string, patientId: string, relation: string, basis: PatientLink['basis'], level: PatientLink['level'], days: number, l: Partial<PatientLink> = {}): PatientLink => ({
  id, userId, patientId, relation, basis, level, status: 'active',
  evidence: basis === 'guardian' ? 'Giấy khai sinh' : undefined, verifiedBy: 'n1', createdAt: daysAgo(days), ...l,
})

export const links: PatientLink[] = [
  lk('l1', 'u1', 'p1', 'Mẹ', 'guardian', 'full', 200),
  lk('l2', 'u2', 'p1', 'Bố', 'guardian', 'view', 180),
  lk('l3', 'u3', 'p2', 'Bố', 'guardian', 'full', 150),
  lk('l4', 'u4', 'p3', 'Mẹ', 'guardian', 'full', 190),
  lk('l5', 'u5', 'p4', 'Bố', 'guardian', 'full', 160),
  lk('l6', 'u6', 'p5', 'Bà ngoại', 'guardian', 'full', 120),
  lk('l7', 'u7', 'p6', 'Mẹ', 'guardian', 'full', 170),
  lk('l8', 'u8', 'p7', 'Bản thân', 'self', 'full', 140),
  lk('l9', 'u9', 'p8', 'Chồng', 'authorised', 'full', 95),
  // Same phone is a patient and a relative: select-record demo.
  lk('l10', 'u9', 'p9', 'Bản thân', 'self', 'full', 90),
  lk('l11', 'u11', 'p7', 'Em gái', 'authorised', 'view', 2, { status: 'pending', verifiedBy: undefined }),
]

const cs = (id: string, patientId: string, kind: Consent['kind'], byUserId: string, byBasis: Consent['byBasis'], at: string, c: Partial<Consent> = {}): Consent =>
  ({ id, patientId, kind, granted: true, noticeVersion: 'TB-2026.1', byUserId, byBasis, channel: 'app', at, ...c })

export const consents: Consent[] = [
  cs('cs1', 'p1', 'care', 'u1', 'guardian', daysAgo(200)),
  cs('cs2', 'p2', 'care', 'u3', 'guardian', daysAgo(150)),
  cs('cs3', 'p3', 'care', 'u4', 'guardian', daysAgo(190)),
  cs('cs4', 'p4', 'care', 'u5', 'guardian', daysAgo(160)),
  cs('cs5', 'p5', 'care', 'u6', 'guardian', daysAgo(120)),
  cs('cs6', 'p6', 'care', 'u7', 'guardian', daysAgo(170)),
  cs('cs7', 'p7', 'care', 'u8', 'self', daysAgo(140)),
  // Wife cannot decide yet (hepatic encephalopathy); husband holds an authorised link, so staff took it on paper.
  cs('cs8', 'p8', 'care', 'n1', 'staff', daysAgo(95), { channel: 'paper' }),
  cs('cs9', 'p9', 'care', 'u9', 'self', daysAgo(90)),
  cs('cs10', 'p1', 'aiReading', 'u1', 'guardian', daysAgo(60)),
  cs('cs11', 'p3', 'aiReading', 'u4', 'guardian', daysAgo(50)),
  cs('cs12', 'p9', 'aiReading', 'u9', 'self', daysAgo(40)),
  // Granted, then withdrawn after doc2 and doc5 were read: those stay AI-read, new p7 uploads go the manual path.
  cs('cs14', 'p7', 'aiReading', 'u8', 'self', daysAgo(140)),
  cs('cs13', 'p7', 'aiReading', 'u8', 'self', hoursAgo(1), { granted: false }),
]

export const invites: { token: string; userId: string; invitedBy: string; expiresAt: string; used?: boolean }[] = [
  { token: 'demo-n2', userId: 'n2', invitedBy: 'a1', expiresAt: hoursAgo(-52) },
  { token: 'het-han', userId: 'n2', invitedBy: 'a1', expiresAt: daysAgo(1) },
]

export const accessGrants: AccessGrant[] = [
  { id: 'g1', userId: 'd2', patientId: 'p7', reason: 'Trực thay · Trực thay BS. Đức, người bệnh vào cấp cứu đêm', at: hoursAgo(20), expiresAt: hoursAgo(16) },
]

type Ev = Pick<AuditEvent, 'actorId' | 'action'> & Partial<AuditEvent>
let evN = 0
const ev = (at: string, e: Ev): AuditEvent => {
  const s = staff.find((x) => x.id === e.actorId)
  const u = patientUsers.find((x) => x.id === e.actorId)
  return {
    id: `e${++evN}`, at, outcome: 'ok',
    actorName: s?.name ?? u?.name ?? e.actorId, actorRole: s?.role ?? 'caregiver',
    device: s ? 'Chrome · Windows' : 'Ứng dụng · iPhone',
    patientCode: e.patientId && patients.find((p) => p.id === e.patientId)?.code,
    ...e,
  }
}

/** Newest last. detail holds field names and counts only, never clinical values. */
export const audit: AuditEvent[] = [
  ev(daysAgo(95), { actorId: 'n1', action: 'link.add', patientId: 'p8', targetId: 'l9' }),
  ev(daysAgo(60), { actorId: 'u1', action: 'consent.grant', patientId: 'p1', detail: { kind: 'aiReading' } }),
  ev(daysAgo(58), { actorId: 'd2', action: 'document.approve', patientId: 'p3', targetId: 'doc3', detail: { count: 0 } }),
  ev(hoursAgo(26), { actorId: 'd1', action: 'auth.logout' }),
  ev(hoursAgo(25), { actorId: 'n1', action: 'message.send', patientId: 'p1', targetId: 'g2' }),
  ev(hoursAgo(20), { actorId: 'a1', action: 'user.invite', targetId: 'n2' }),
  ev(hoursAgo(20), { actorId: 'd2', action: 'access.breakGlass', patientId: 'p7', targetId: 'g1', reason: 'Trực thay · Trực thay BS. Đức, người bệnh vào cấp cứu đêm' }),
  ev(hoursAgo(6), { actorId: 'd3', action: 'auth.login' }),
  ev(hoursAgo(5.8), { actorId: 'd3', action: 'record.view', patientId: 'p7' }),
  ev(hoursAgo(5.5), { actorId: 'd3', action: 'record.edit', patientId: 'p7', detail: { fields: 'history' } }),
  ev(hoursAgo(5.2), { actorId: 'u1', action: 'auth.otpSent' }),
  ev(hoursAgo(5), { actorId: 'a1', action: 'auth.login' }),
  ev(hoursAgo(5), { actorId: 'u1', action: 'document.upload', patientId: 'p1', targetId: 'doc1', detail: { pages: 2 } }),
  ev(hoursAgo(4), { actorId: 'n1', action: 'auth.login' }),
  ev(hoursAgo(3.5), { actorId: 'n1', action: 'record.view', patientId: 'p3' }),
  ev(hoursAgo(3.4), { actorId: 'n1', action: 'symptom.review', patientId: 'p4', targetId: 'r5' }),
  ev(hoursAgo(3), { actorId: 'd1', action: 'auth.login' }),
  ev(hoursAgo(3), { actorId: 'u8', action: 'document.upload', patientId: 'p7', targetId: 'doc5', detail: { pages: 1 } }),
  ev(hoursAgo(2.8), { actorId: 'd1', action: 'report.export', detail: { columns: 'Mã hồ sơ,Họ tên,Ngày sinh,Chẩn đoán,Loại điểm,Điểm', rows: 8 }, reason: 'Giao ban khoa tháng 12' }),
  ev(hoursAgo(2.4), { actorId: 'd2', action: 'auth.loginFailed', outcome: 'denied' }),
  ev(hoursAgo(2.35), { actorId: 'd2', action: 'auth.login' }),
  // Four opens of one record in 12 minutes: the unusual-access demo.
  ev(hoursAgo(2.0), { actorId: 'd2', action: 'record.view', patientId: 'p1' }),
  ev(hoursAgo(1.95), { actorId: 'd2', action: 'record.view', patientId: 'p1' }),
  ev(hoursAgo(1.9), { actorId: 'd2', action: 'record.view', patientId: 'p1' }),
  ev(hoursAgo(1.8), { actorId: 'd2', action: 'record.view', patientId: 'p1' }),
  ev(hoursAgo(1.5), { actorId: 'd2', action: 'access.denied', patientId: 'p8', outcome: 'denied', detail: { perm: 'record:read' } }),
  ev(hoursAgo(1), { actorId: 'u8', action: 'consent.withdraw', patientId: 'p7', detail: { kind: 'aiReading' } }),
]

export const notes: ClinicalNote[] = [
  { id: 'n-1', patientId: 'p1', at: daysAgo(12), author: 'BS. Lâm Quốc Bảo', kind: 'khamLamSang', text: 'Vàng da niêm mạc rõ, gan to 3 cm dưới bờ sườn, lách to độ I. Không báng.' },
  { id: 'n-2', patientId: 'p1', at: daysAgo(12), author: 'BS. Lâm Quốc Bảo', kind: 'chanDoan', text: 'Teo đường mật bẩm sinh sau Kasai, thất bại một phần. Suy dinh dưỡng mức độ vừa.' },
  { id: 'n-3', patientId: 'p1', at: daysAgo(12), author: 'BS. Lâm Quốc Bảo', kind: 'keHoach', text: 'Tăng năng lượng lên 150 kcal/kg/ngày, sữa MCT. Hoàn tất bilan người hiến (bố). Tái khám sau 2 tuần.' },
  { id: 'n-4', patientId: 'p7', at: daysAgo(8), author: 'BS. Hoàng Minh Đức', kind: 'chanDoan', text: 'Xơ gan do HBV, Child-Pugh B8. HCC 2 khối trong tiêu chuẩn Milan, sau TACE.' },
  { id: 'n-5', patientId: 'p7', at: daysAgo(8), author: 'BS. Hoàng Minh Đức', kind: 'keHoach', text: 'MRI gan đánh giá đáp ứng TACE. Đánh giá tim mạch trước ghép. Duy trì entecavir.' },
]

export const documents: MedicalDocument[] = [
  {
    id: 'doc1', patientId: 'p1', kind: 'xetNghiem', title: 'Sinh hóa máu, đông máu', at: daysAgo(1), uploadedAt: hoursAgo(5), uploadedBy: 'caregiver', pages: 2, ai: 'extracted',
    uploaderRelation: 'Mẹ', source: 'camera', reader: 'ai', sheetDate: daysAgo(1),
    pageList: [
      { uri: '/demo-docs/xn-p1-1.svg', mime: 'image/svg+xml', quality: 'ok' },
      { uri: '/demo-docs/xn-p1-2.svg', mime: 'image/svg+xml', quality: 'blurry' },
    ],
    identity: { name: 'TRAN MINH KHANG', code: 'GN-2411', sourceText: 'Họ tên: TRAN MINH KHANG   Mã BN: GN-2411' },
    extracted: {
      labs: [
        { key: 'bilirubin', value: 176, confidence: 0.97, sourceText: 'Bilirubin toàn phần: 176 µmol/L', page: 0 },
        { key: 'albumin', value: 27, confidence: 0.95, sourceText: 'Albumin: 27 g/L', page: 0 },
        { key: 'inr', value: 1.62, confidence: 0.92, sourceText: 'INR 1,62', page: 1 },
        { key: 'biliDirect', value: 121, confidence: 0.94, sourceText: 'Bilirubin trực tiếp: 121.0 µmol/L (≤ 3.42)', ref: '(≤ 3.42)', unit: 'µmol/L', flag: 'high', page: 0 },
        { key: 'ggt', value: 640, confidence: 0.71, sourceText: 'GGT 64O U/L (chữ mờ)', page: 0 },
        { key: 'ptPercent', value: 58, confidence: 0.9, sourceText: 'Taux de Prothrombine 58 % (> 70)', ref: '(> 70)', unit: '%', flag: 'low', page: 1 },
        { key: 'hbsag', value: 0.18, confidence: 0.93, sourceText: 'HBsAg: Âm tính 0.18 (< 1.0 S/CO)', text: 'Âm tính', ref: '< 1.0 S/CO', page: 1 },
      ],
    },
  },
  {
    id: 'doc2', patientId: 'p7', kind: 'sieuAm', title: 'Siêu âm bụng tổng quát', at: daysAgo(3), uploadedAt: daysAgo(2), uploadedBy: 'caregiver', pages: 1, ai: 'extracted',
    uploaderRelation: 'Bản thân', reader: 'ai', sheetDate: daysAgo(3),
    pageList: [{ uri: '/demo-docs/sa-p7-1.svg', mime: 'image/svg+xml' }],
    // Name matches but the code is another hospital's PID: reviewer must tick to confirm.
    identity: { name: 'Lý Văn Thành', code: 'BV-778812', sourceText: 'Họ tên: Lý Văn Thành   PID: BV-778812' },
    extracted: { labs: [], findings: 'Gan bờ không đều, nhu mô thô. Hai khối giảm âm hạ phân thùy VI (20 mm) và VIII (15 mm). Báng bụng lượng vừa. Lách to 14 cm.' },
  },
  {
    id: 'doc3', patientId: 'p3', kind: 'noiSoi', title: 'Nội soi thực quản dạ dày', at: daysAgo(60), uploadedAt: daysAgo(59), uploadedBy: 'staff', pages: 1, ai: 'approved', reviewedBy: 'BS. Trịnh Thu Hà', reviewedById: 'd2', reviewedByRole: 'doctor',
    extracted: { labs: [], findings: 'Giãn tĩnh mạch thực quản độ II, không dấu đỏ. Đã thắt 3 vòng.' },
    conclusion: 'Nội soi kiểm tra lại sau 4 tuần. Tiếp tục propranolol.',
  },
  {
    id: 'doc4', patientId: 'p1', kind: 'sieuAm', title: 'Siêu âm gan mật', at: daysAgo(30), uploadedAt: daysAgo(30), uploadedBy: 'staff', pages: 1, ai: 'approved', reviewedBy: 'BS. Lâm Quốc Bảo', reviewedById: 'd1', reviewedByRole: 'head',
    extracted: { labs: [], findings: 'Gan to, nhu mô thô. Không thấy túi mật. Lách 7 cm.' },
    conclusion: 'Phù hợp xơ gan sau Kasai. Theo dõi, chuẩn bị ghép.',
  },
  {
    id: 'doc5', patientId: 'p7', kind: 'xetNghiem', title: 'Sinh hóa máu', at: daysAgo(1), uploadedAt: hoursAgo(3), uploadedBy: 'caregiver', pages: 1, ai: 'extracted',
    uploaderRelation: 'Bản thân', reader: 'ai', source: 'camera', sheetDate: daysAgo(2),
    pageList: [{ uri: '/demo-docs/xn-sai-nguoi.svg', mime: 'image/svg+xml' }],
    // Someone else's sheet: name and birth year both differ, so approval is blocked.
    identity: { name: 'Lý Văn Thắng', birthYear: 1981, sourceText: 'Họ tên: Lý Văn Thắng   Năm sinh: 1981' },
    extracted: {
      labs: [
        { key: 'bilirubin', value: 40, confidence: 0.95, sourceText: 'Bilirubin toàn phần: 40 µmol/L', page: 0 },
        { key: 'albumin', value: 35, confidence: 0.95, sourceText: 'Albumin: 35 g/L', page: 0 },
        { key: 'creatinine', value: 90, confidence: 0.95, sourceText: 'Creatinin: 90 µmol/L', page: 0 },
      ],
    },
  },
]

export const appointments: Appointment[] = [
  { id: 'a1', patientId: 'p3', at: at(1, 7, 30), kind: 'xetNghiem', mode: 'trucTiep', status: 'daXacNhan', with: 'ĐD. Phan Thanh Trúc' },
  { id: 'a2', patientId: 'p7', at: at(0, 15, 0), kind: 'taiKham', mode: 'video', status: 'daXacNhan', with: 'BS. Hoàng Minh Đức', reason: 'Xem kết quả siêu âm, chỉnh liều lợi tiểu' },
  { id: 'a3', patientId: 'p2', at: at(2, 10, 0), kind: 'tuVanGhep', mode: 'video', status: 'choXacNhan', with: 'BS. Lâm Quốc Bảo', reason: 'Gia đình muốn nghe tư vấn ghép gan' },
  { id: 'a4', patientId: 'p1', at: at(3, 8, 30), kind: 'taiKham', mode: 'trucTiep', status: 'daXacNhan', with: 'BS. Lâm Quốc Bảo' },
  { id: 'a5', patientId: 'p1', at: at(0, 16, 30), kind: 'tuVanGhep', mode: 'video', status: 'daXacNhan', with: 'BS. Lâm Quốc Bảo', reason: 'Trao đổi kết quả bilan người hiến' },
  { id: 'a6', patientId: 'p7', at: at(-14, 9, 0), kind: 'bilan', mode: 'trucTiep', status: 'hoanTat', with: 'BS. Hoàng Minh Đức' },
  { id: 'a7', patientId: 'p9', at: at(7, 9, 0), kind: 'taiKham', mode: 'trucTiep', status: 'daXacNhan', with: 'BS. Hoàng Minh Đức' },
]

export { articles } from './articles'
