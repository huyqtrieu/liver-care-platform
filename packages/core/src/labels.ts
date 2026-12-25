import type { Perm } from './access'
import type {
  AccountStatus,
  Appointment,
  ArticleTopic,
  Assessment,
  AuditGroup,
  ConsentKind,
  DocKind,
  LinkBasis,
  MedicalDocument,
  NoteKind,
  PageQuality,
  PatientLink,
  Role,
  Severity,
  SymptomKey,
  UrineAmount,
  VisitKind,
} from './types'

export const severityLabel: Record<Severity, string> = {
  danger: 'Nguy hiểm',
  caution: 'Cần theo dõi',
  stable: 'Ổn định',
}

export const roleLabel: Record<Role, string> = {
  caregiver: 'Người bệnh / người nhà',
  nurse: 'Điều dưỡng',
  doctor: 'Bác sĩ điều trị',
  head: 'Trưởng khoa',
  admin: 'Quản trị hệ thống',
}

export const statusLabel: Record<AccountStatus, string> = {
  invited: 'Đã mời',
  active: 'Hoạt động',
  locked: 'Tạm khóa',
  deactivated: 'Ngừng hoạt động',
}

export const linkBasisLabel: Record<LinkBasis, string> = {
  self: 'Người bệnh tự dùng',
  guardian: 'Cha mẹ / người giám hộ',
  authorised: 'Người nhà được ủy quyền',
  legalRep: 'Người đại diện pháp lý',
}

export const linkLevelLabel: Record<PatientLink['level'], string> = { full: 'Toàn quyền', view: 'Chỉ xem' }

export const consentLabel: Record<ConsentKind, string> = {
  care: 'Theo dõi điều trị',
  aiReading: 'Đọc tài liệu bằng AI',
  research: 'Nghiên cứu',
}

export const auditGroupLabel: Record<AuditGroup, string> = {
  auth: 'Đăng nhập',
  view: 'Xem hồ sơ',
  edit: 'Chỉnh sửa',
  document: 'Tài liệu',
  export: 'Xuất dữ liệu',
  admin: 'Quản trị',
  alert: 'Khẩn cấp và từ chối',
}

export const auditLabel: Record<string, string> = {
  'auth.login': 'Đăng nhập',
  'auth.loginFailed': 'Đăng nhập sai',
  'auth.mfaFailed': 'Sai mã xác thực',
  'auth.otpSent': 'Gửi mã OTP',
  'auth.otpFailed': 'Sai mã OTP',
  'auth.locked': 'Tạm khóa do nhập sai',
  'auth.reauth': 'Mở khóa phiên',
  'auth.expired': 'Hết phiên',
  'auth.pushRegister': 'Đăng ký thiết bị nhận thông báo',
  'notification.open': 'Mở thông báo',
  'auth.logout': 'Đăng xuất',
  'record.view': 'Xem hồ sơ',
  'record.search': 'Tìm người bệnh',
  'audit.view': 'Xem nhật ký',
  'record.edit': 'Sửa hồ sơ',
  'profile.edit': 'Sửa hành chính',
  'symptom.report': 'Gửi triệu chứng',
  'symptom.review': 'Xem báo cáo triệu chứng',
  'med.prescribe': 'Kê thuốc',
  'med.change': 'Đổi liều',
  'med.stop': 'Ngừng thuốc',
  'assessment.create': 'Nhận định ghép',
  'transplant.edit': 'Cập nhật quy trình ghép',
  'appointment.change': 'Thay đổi lịch hẹn',
  'message.send': 'Gửi tin nhắn',
  'document.upload': 'Tải tài liệu',
  'document.aiSent': 'Gửi AI đọc',
  'document.approve': 'Duyệt tài liệu',
  'document.reject': 'Yêu cầu gửi lại',
  'report.export': 'Xuất danh sách',
  'audit.export': 'Xuất nhật ký',
  'user.invite': 'Mời nhân sự',
  'user.activate': 'Kích hoạt tài khoản',
  'user.roleChange': 'Đổi vai trò',
  'user.teamChange': 'Đổi nhóm',
  'user.lock': 'Tạm khóa tài khoản',
  'user.unlock': 'Mở khóa tài khoản',
  'user.deactivate': 'Ngừng hoạt động',
  'user.resetPassword': 'Gửi liên kết đặt lại',
  'account.lock': 'Khóa tài khoản người bệnh',
  'account.unlock': 'Mở khóa tài khoản người bệnh',
  'team.change': 'Sửa nhóm điều trị',
  'patient.assign': 'Chuyển nhóm người bệnh',
  'link.add': 'Thêm người nhà',
  'link.revoke': 'Thu hồi quyền người nhà',
  'consent.grant': 'Đồng ý',
  'consent.withdraw': 'Rút đồng ý',
  'access.breakGlass': 'Truy cập khẩn cấp',
  'access.breakGlassRevoked': 'Kết thúc truy cập khẩn cấp sớm',
  'access.onCall': 'Cấp quyền trực theo cảnh báo',
  'access.onCallEnded': 'Hết quyền trực theo cảnh báo',
  'access.breakGlassReviewed': 'Đã xem xét truy cập khẩn cấp',
  'audit.reviewed': 'Đã xem xét sự kiện',
  'access.denied': 'Bị từ chối',
}

/** Filter chip an audit action belongs to. */
export function auditGroupOf(action: string): AuditGroup {
  if (action.startsWith('auth.')) return 'auth'
  if (action === 'record.view' || action === 'record.search' || action === 'audit.view') return 'view'
  if (action.startsWith('document.')) return 'document'
  if (action === 'report.export' || action === 'audit.export') return 'export'
  if (/^(user|account|team|link|consent)\./.test(action) || action === 'patient.assign') return 'admin'
  if (action.startsWith('access.') || action === 'audit.reviewed') return 'alert'
  return 'edit'
}

export const permLabel: Record<Perm, string> = {
  'record:read': 'Xem hồ sơ, xét nghiệm, thuốc, tài liệu, lịch hẹn',
  'note:read': 'Xem ghi chú lâm sàng',
  'record:edit': 'Sửa tiền sử, tăng trưởng, ghi chú, biến chứng',
  'profile:edit': 'Sửa thông tin hành chính',
  'patient:assign': 'Chuyển người bệnh sang nhóm hoặc bác sĩ khác',
  'access:breakGlass': 'Truy cập khẩn cấp ngoài nhóm (4 giờ)',
  'patient:create': 'Tạo hồ sơ người bệnh mới',
  'access:review': 'Xem xét các lần truy cập khẩn cấp',
  'alert:ack': 'Nhận xử lý cảnh báo nguy hiểm',
  'ruleset:approve': 'Duyệt bộ luật phân loại triệu chứng',
  'staff:approve': 'Phê duyệt thao tác quản trị trên tài khoản lâm sàng',
  'symptom:report': 'Gửi báo cáo triệu chứng',
  'symptom:review': 'Xem hàng chờ cảnh báo, đánh dấu đã xem',
  'med:log': 'Xác nhận đã uống thuốc',
  'med:prescribe': 'Kê, đổi liều, ngừng thuốc',
  'document:upload': 'Tải ảnh hoặc tệp kết quả',
  'document:approve': 'Duyệt hoặc trả lại kết quả AI đọc',
  'appointment:request': 'Đặt lịch hẹn',
  'appointment:manage': 'Xác nhận, đổi, hủy lịch hẹn',
  'video:join': 'Tham gia gọi video',
  'assessment:write': 'Nhận định PELD/MELD và mức độ cần ghép',
  'transplant:edit': 'Cập nhật quy trình ghép, người hiến',
  'consult:request': 'Đăng ký tư vấn ghép gan',
  'message:send': 'Đọc và gửi tin nhắn',
  'link:manage': 'Thêm hoặc thu hồi người nhà',
  'consent:manage': 'Quyết định đồng ý hoặc rút đồng ý (người bệnh, người giám hộ)',
  'link:record': 'Ghi nhận người nhà theo quyết định của người bệnh, đã đối chiếu giấy tờ',
  'consent:record': 'Ghi nhận đồng ý trên giấy theo quyết định của người bệnh',
  'report:view': 'Xem số liệu tổng hợp của khoa',
  'report:export': 'Xuất danh sách có tên người bệnh',
  'user:read': 'Xem danh sách nhân sự',
  'user:manage': 'Mời, đổi vai trò, khóa, ngừng tài khoản nhân sự',
  'account:manage': 'Khóa, mở khóa tài khoản người bệnh',
  'team:manage': 'Tạo và sửa nhóm điều trị',
  'audit:read': 'Xem nhật ký truy cập',
}

/** Row groups of the roles screen; together they list every perm once. */
export const permGroups: { label: string; perms: Perm[] }[] = [
  {
    label: 'Hồ sơ',
    perms: [
      'record:read',
      'note:read',
      'record:edit',
      'profile:edit',
      'patient:assign',
      'patient:create',
      'access:breakGlass',
      'access:review',
    ],
  },
  { label: 'Triệu chứng', perms: ['symptom:report', 'symptom:review', 'alert:ack', 'ruleset:approve'] },
  { label: 'Thuốc', perms: ['med:log', 'med:prescribe'] },
  { label: 'Tài liệu và AI', perms: ['document:upload', 'document:approve'] },
  { label: 'Lịch hẹn', perms: ['appointment:request', 'appointment:manage', 'video:join'] },
  { label: 'Ghép gan', perms: ['assessment:write', 'transplant:edit', 'consult:request'] },
  { label: 'Tin nhắn', perms: ['message:send'] },
  { label: 'Người nhà và đồng ý', perms: ['link:manage', 'consent:manage', 'link:record', 'consent:record'] },
  { label: 'Báo cáo', perms: ['report:view', 'report:export'] },
  {
    label: 'Quản trị',
    perms: ['user:read', 'user:manage', 'account:manage', 'team:manage', 'audit:read', 'staff:approve'],
  },
]

export const qualityLabel: Record<PageQuality, string> = {
  ok: 'Rõ',
  blurry: 'Ảnh mờ',
  glare: 'Lóa sáng',
  cut: 'Mất góc phiếu',
}

/** "người nhà (Mẹ) tải lên": who sent a document, without assuming a parent or the patient. */
export function uploaderText(d: Pick<MedicalDocument, 'uploadedBy' | 'uploaderRelation'>): string {
  if (d.uploadedBy === 'staff') return 'khoa tải lên'
  if (d.uploaderRelation === 'Bản thân') return 'người bệnh tự tải lên'
  return d.uploaderRelation ? `người nhà (${d.uploaderRelation}) tải lên` : 'người bệnh/người nhà tải lên'
}

export const symptomLabel: Record<SymptomKey, string> = {
  sot: 'Sốt',
  vangDa: 'Vàng da',
  ngua: 'Ngứa',
  nonOi: 'Nôn ói',
  dauBung: 'Đau bụng',
  chuongBung: 'Chướng bụng nhẹ',
  phu: 'Phù',
  xuatHuyet: 'Nôn máu / đi cầu phân đen',
  nuocTieuIt: 'Tiểu ít',
  lomo: 'Lơ mơ, li bì, khó đánh thức',
  luLan: 'Lú lẫn, nói nhảm',
  khoTho: 'Khó thở',
  chuongBungCang: 'Bụng chướng căng, to nhanh',
  phanBac: 'Phân bạc màu, trắng như cứt cò',
  tieuChay: 'Tiêu chảy',
  vetMo: 'Vết mổ sưng, đỏ hoặc chảy dịch',
  quenThuoc: 'Quên thuốc chống thải ghép',
}

/** Approximate on-screen swatches of the 7-step infant stool colour card. */
export const stoolSwatch: Record<number, string> = {
  1: '#ECE9DC',
  2: '#E6DFB8',
  3: '#DCCB86',
  4: '#C9A43C',
  5: '#A98A2A',
  6: '#7A7A2E',
  7: '#4F5A26',
}

export const urineLabel: Record<UrineAmount, string> = {
  binhThuong: 'Bình thường',
  it: 'Ít hơn thường ngày',
  ratIt: 'Rất ít hoặc không tiểu',
}

export const noteKindLabel: Record<NoteKind, string> = {
  benhSu: 'Bệnh sử',
  khamLamSang: 'Khám lâm sàng',
  chanDoan: 'Chẩn đoán',
  keHoach: 'Kế hoạch điều trị',
}

export const docKindLabel: Record<DocKind, string> = {
  xetNghiem: 'Xét nghiệm máu',
  sieuAm: 'Siêu âm',
  noiSoi: 'Nội soi',
  ctMri: 'CT / MRI',
  toaThuoc: 'Toa thuốc',
  giayRaVien: 'Giấy ra viện',
  khac: 'Khác',
}

export const visitKindLabel: Record<VisitKind, string> = {
  taiKham: 'Tái khám',
  tuVanGhep: 'Tư vấn ghép gan',
  bilan: 'Bilan trước ghép',
  xetNghiem: 'Lấy máu xét nghiệm',
}

export const appointmentStatusLabel: Record<Appointment['status'], string> = {
  choXacNhan: 'Chờ khoa xác nhận',
  daXacNhan: 'Đã xác nhận',
  hoanTat: 'Đã khám',
  huy: 'Đã hủy',
}

/** Video visits open from 10 minutes before until 1 hour after the slot. */
export const canJoin = (a: Appointment, now = new Date()) => {
  const t = new Date(a.at).getTime() - now.getTime()
  return a.mode === 'video' && a.status === 'daXacNhan' && t < 10 * 60_000 && t > -3600_000
}

export const urgencyLabel: Record<Assessment['urgency'], string> = {
  theoDoi: 'Tiếp tục theo dõi',
  som: 'Cần ghép sớm',
  khan: 'Cần ghép khẩn',
}

export const topicLabel: Record<ArticleTopic, string> = {
  nguyHiem: 'Dấu hiệu nguy hiểm',
  dinhDuong: 'Dinh dưỡng',
  chamSoc: 'Chăm sóc tại nhà',
  ghepGan: 'Ghép gan',
}

export const appetiteLabel = { tot: 'Ăn tốt', giam: 'Ăn giảm', kem: 'Ăn kém, bỏ bữa' } as const

/** Hospital contacts shown on emergency screens. shortcut: placeholder numbers, replace with the department's real lines. */
export const contacts = {
  emergency: '115',
  department: '028 0000 0000',
  departmentLabel: 'Khoa Gan mật tụy & Ghép gan (trực 24 giờ)',
}

export const historyCountLabel: Record<'giBleeds' | 'endoscopies' | 'cholangitis' | 'severeAdmissions', string> = {
  giBleeds: 'Xuất huyết tiêu hóa',
  endoscopies: 'Nội soi',
  cholangitis: 'Nhiễm trùng đường mật',
  severeAdmissions: 'Nhập viện vì bệnh nặng',
}

/** Emergency signs by tier, structured for the emergency screen; the nh1 article keeps its own prose. */
export const emergencySigns = {
  danger: [
    'Nôn ra máu, đi cầu phân đen hoặc có máu',
    'Lú lẫn, nói nhảm, lơ mơ hoặc li bì, khó đánh thức',
    'Co giật',
    'Khó thở',
  ],
  /** Same split as triage() callNow: call the department now, not 115. Unsigned clinical decision. */
  callNow: ['Sốt từ 38,5 °C', 'Tiểu rất ít hoặc không tiểu trong 12 giờ'],
  caution: ['Vàng da tăng nhanh', 'Bụng chướng to nhanh'],
  /** Extra call-now signs shown only for children. */
  child: ['Phân bạc màu (thẻ màu phân số 1–3)'],
  /** Shown when Patient.kasaiDate is set. */
  kasai: 'Đã mổ Kasai mà sốt: gọi khoa ngay, không chờ',
  /** Shown after a transplant. */
  transplant: 'Quên một liều thuốc chống thải ghép',
  bring:
    'Mang theo sổ khám, danh sách thuốc đang dùng; báo bác sĩ trực người bệnh đang theo dõi bệnh gan tại khoa (nói rõ nếu đang chờ ghép hoặc đã ghép gan).',
}
