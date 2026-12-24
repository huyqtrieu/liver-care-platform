import type { Severity, SymptomReport } from './types.ts'

/**
 * Version stored with every report (FR-209). Any change to the rules below needs a new one: an approved version must
 * never describe different thresholds (HZ-13). `tam` = provisional, not signed by the department.
 */
export const TRIAGE_RULES_VERSION = 'tam-1'

/**
 * Rule-based triage for caregiver reports. Order of checks = clinical priority.
 * shortcut: thresholds are placeholders; the department must sign off before go-live.
 */
export function triage(
  r: Pick<SymptomReport, 'symptoms' | 'temperature' | 'stoolColor'> & { urine?: SymptomReport['urine'] },
): {
  severity: Severity
  reasons: string[]
  /** Danger without a 115 sign: call the department now (pale stool, high fever, no urine, missed anti-rejection dose). */
  callNow?: boolean
} {
  const danger: string[] = []
  const caution: string[] = []

  if (r.symptoms.includes('xuatHuyet')) danger.push('Xuất huyết tiêu hóa')
  if (r.symptoms.includes('lomo')) danger.push('Lơ mơ, li bì')
  // shortcut: provisional rules for the new keys; the department must sign off with the other thresholds.
  if (r.symptoms.includes('luLan')) danger.push('Lú lẫn')
  if (r.symptoms.includes('khoTho')) danger.push('Khó thở')
  if (r.symptoms.includes('quenThuoc')) danger.push('Quên thuốc chống thải ghép')
  if (r.urine === 'ratIt') danger.push('Gần như không tiểu')
  if (r.stoolColor !== undefined && r.stoolColor <= 3) danger.push(`Phân bạc màu (thẻ số ${r.stoolColor})`)
  else if (r.symptoms.includes('phanBac')) danger.push('Phân bạc màu') // same weight as card 1–3
  if (r.temperature !== undefined && r.temperature >= 38.5)
    danger.push(`Sốt ${r.temperature.toFixed(1).replace('.', ',')} °C`)
  else if (r.symptoms.includes('sot')) caution.push('Sốt')

  if (r.symptoms.includes('vangDa')) caution.push('Vàng da tăng')
  if (r.symptoms.includes('chuongBung')) caution.push('Chướng bụng')
  if (r.symptoms.includes('nuocTieuIt') || r.urine === 'it') caution.push('Tiểu ít')
  if (r.symptoms.includes('nonOi')) caution.push('Nôn ói')
  if (r.symptoms.includes('phu')) caution.push('Phù')
  if (r.symptoms.includes('chuongBungCang')) caution.push('Bụng chướng căng')
  if (r.symptoms.includes('tieuChay')) caution.push('Tiêu chảy')
  if (r.symptoms.includes('vetMo')) caution.push('Vết mổ bất thường')

  // 115 signs; the rest of 'danger' is "gọi khoa ngay". Unsigned: the department must confirm the split.
  const emergency = (['xuatHuyet', 'lomo', 'luLan', 'khoTho'] as const).some((k) => r.symptoms.includes(k))
  if (danger.length) return { severity: 'danger', reasons: [...danger, ...caution], callNow: !emergency }
  if (caution.length) return { severity: 'caution', reasons: caution }
  return { severity: 'stable', reasons: [] }
}

export const severityRank: Record<Severity, number> = { danger: 0, caution: 1, stable: 2 }
