/**
 * Lab catalogue: every test on the department's liver exam form, for children and adults,
 * grouped as the hospital prints them.
 *
 * low/high (and adultLow/adultHigh) are a fallback for display only. Ranges change with age
 * and lab, so the range or flag printed on the sheet (LabPoint.ref / flag) always wins.
 * Callers pass adult = scoreKind(p) === 'MELD' (age ≥ 12, the same split as PELD/MELD).
 * Not catalogued (multi-value panels, kept as document findings): khí máu, điện di đạm.
 */

export type LabGroup = 'gan' | 'dongMau' | 'huyetHoc' | 'than' | 'nuocTieu' | 'chuyenHoa' | 'huyetThanh' | 'mienDich'

export interface LabDef {
  label: string
  unit: string
  group: LabGroup
  digits: number
  low?: number
  high?: number
  /** Adult fallback where it differs from the pediatric one. */
  adultLow?: number
  adultHigh?: number
  /** Result is read as text (Âm tính / Dương tính), with an optional index number. */
  qual?: true
  /** Shown as a trend on the record's overview. */
  core?: true
}

export const labGroupLabel: Record<LabGroup, string> = {
  gan: 'Chức năng gan',
  dongMau: 'Đông máu',
  huyetHoc: 'Huyết học',
  than: 'Chức năng thận, điện giải',
  nuocTieu: 'Tổng phân tích nước tiểu',
  chuyenHoa: 'Chuyển hóa, nội tiết, viêm',
  huyetThanh: 'Huyết thanh, virus',
  mienDich: 'Miễn dịch, tự miễn',
}

export const labGroupOrder: LabGroup[] = [
  'gan',
  'dongMau',
  'huyetHoc',
  'than',
  'chuyenHoa',
  'nuocTieu',
  'huyetThanh',
  'mienDich',
]

const g = (group: LabGroup, label: string, unit: string, digits: number, extra: Partial<LabDef> = {}): LabDef => ({
  group,
  label,
  unit,
  digits,
  ...extra,
})
const qual = (group: LabGroup, label: string): LabDef => ({ group, label, unit: '', digits: 2, qual: true })

export const labMeta = {
  // Chức năng gan
  bilirubin: g('gan', 'Bilirubin TP', 'µmol/L', 0, { high: 17, core: true }),
  biliDirect: g('gan', 'Bilirubin TT', 'µmol/L', 1, { high: 5, core: true }),
  ast: g('gan', 'AST (GOT)', 'U/L', 0, { high: 40, core: true }),
  alt: g('gan', 'ALT (GPT)', 'U/L', 0, { high: 40, core: true }),
  alp: g('gan', 'ALP (PAL)', 'U/L', 0),
  ggt: g('gan', 'GGT', 'U/L', 0, { high: 50, core: true }),
  protein: g('gan', 'Protein TP', 'g/L', 0),
  albumin: g('gan', 'Albumin', 'g/L', 0, { low: 35, core: true }),
  nh3: g('gan', 'Amoniac (NH3)', 'µmol/L', 0),

  // Đông máu
  pt: g('dongMau', 'TQ', 'giây', 1),
  ptPercent: g('dongMau', 'Tỷ lệ prothrombin', '%', 0, { low: 70 }),
  inr: g('dongMau', 'INR', '', 2, { high: 1.2, core: true }),
  aptt: g('dongMau', 'TCK', 'giây', 1),
  fibrinogen: g('dongMau', 'Fibrinogen', 'g/L', 2),

  // Huyết học
  wbc: g('huyetHoc', 'Bạch cầu (WBC)', 'G/L', 2),
  neuPct: g('huyetHoc', 'Neutrophil', '%', 1),
  lymPct: g('huyetHoc', 'Lymphocyte', '%', 1),
  monoPct: g('huyetHoc', 'Monocyte', '%', 1),
  eosPct: g('huyetHoc', 'Eosinophil', '%', 1),
  basoPct: g('huyetHoc', 'Basophil', '%', 1),
  neuAbs: g('huyetHoc', 'Neutrophil (số lượng)', 'G/L', 2),
  rbc: g('huyetHoc', 'Hồng cầu (RBC)', 'T/L', 2),
  // shortcut: sex-specific adult ranges not modelled; confirm with the department
  hb: g('huyetHoc', 'Hemoglobin', 'g/dL', 1, { low: 11, adultLow: 12, core: true }),
  hct: g('huyetHoc', 'Hematocrit', '%', 1),
  mcv: g('huyetHoc', 'MCV', 'fL', 1),
  mch: g('huyetHoc', 'MCH', 'pg', 1),
  mchc: g('huyetHoc', 'MCHC', 'g/dL', 1),
  rdw: g('huyetHoc', 'RDW', '%', 1),
  plt: g('huyetHoc', 'Tiểu cầu', 'G/L', 0, { low: 150, high: 400, core: true }),
  mpv: g('huyetHoc', 'MPV', 'fL', 1),

  // Thận, điện giải
  urea: g('than', 'Urê', 'mmol/L', 1),
  // shortcut: sex-specific adult ranges not modelled; confirm with the department
  creatinine: g('than', 'Creatinine', 'µmol/L', 0, { high: 50, adultHigh: 106, core: true }),
  sodium: g('than', 'Natri', 'mmol/L', 0, { low: 135, high: 145, core: true }),
  potassium: g('than', 'Kali', 'mmol/L', 1, { low: 3.5, high: 5.5 }),
  chloride: g('than', 'Clo', 'mmol/L', 0),
  calciumIon: g('than', 'Canxi ion hóa', 'mmol/L', 2),

  // Nước tiểu
  urineDensity: g('nuocTieu', 'Tỷ trọng', '', 3),
  urineGlucose: qual('nuocTieu', 'Glucose niệu'),
  urineProtein: qual('nuocTieu', 'Protein niệu'),
  urineKetone: qual('nuocTieu', 'Ceton (acetone)'),
  urineWbc: qual('nuocTieu', 'Bạch cầu niệu'),
  urineRbc: qual('nuocTieu', 'Hồng cầu niệu'),

  // Chuyển hóa, nội tiết, viêm
  crp: g('chuyenHoa', 'CRP', 'mg/L', 1),
  glucose: g('chuyenHoa', 'Đường huyết', 'mmol/L', 1),
  triglyceride: g('chuyenHoa', 'Triglyceride', 'mmol/L', 2),
  cholesterol: g('chuyenHoa', 'Cholesterol', 'mmol/L', 2),
  hdl: g('chuyenHoa', 'HDL-C', 'mmol/L', 2),
  ldl: g('chuyenHoa', 'LDL-C', 'mmol/L', 2),
  iron: g('chuyenHoa', 'Sắt huyết thanh', 'µmol/L', 1),
  ferritin: g('chuyenHoa', 'Ferritin', 'ng/mL', 0),
  tsh: g('chuyenHoa', 'TSH', 'mIU/L', 2),
  ft4: g('chuyenHoa', 'FT4', 'pmol/L', 2),
  afp: g('chuyenHoa', 'AFP', 'ng/mL', 1),
  ldh: g('chuyenHoa', 'LDH', 'U/L', 0),
  uricAcid: g('chuyenHoa', 'Acid uric', 'µmol/L', 0),
  lactate: g('chuyenHoa', 'Lactate', 'mmol/L', 1),
  ceruloplasmin: g('chuyenHoa', 'Ceruloplasmin', 'g/L', 2),

  // Huyết thanh, virus
  syphilis: qual('huyetThanh', 'Giang mai (VDRL)'),
  toxoIgm: qual('huyetThanh', 'Toxoplasma IgM'),
  toxoIgg: qual('huyetThanh', 'Toxoplasma IgG'),
  rubellaIgm: qual('huyetThanh', 'Rubella IgM'),
  rubellaIgg: qual('huyetThanh', 'Rubella IgG'),
  cmvIgm: qual('huyetThanh', 'CMV IgM'),
  cmvIgg: qual('huyetThanh', 'CMV IgG'),
  hsvIgm: qual('huyetThanh', 'HSV 1/2 IgM'),
  hsvIgg: qual('huyetThanh', 'HSV 1/2 IgG'),
  ebvIgg: qual('huyetThanh', 'EBV IgG'),
  havIgm: qual('huyetThanh', 'Viêm gan A IgM'),
  hbsag: qual('huyetThanh', 'HBsAg'),
  antiHbs: qual('huyetThanh', 'Anti-HBs'),
  antiHcv: qual('huyetThanh', 'Anti-HCV'),
  hiv: qual('huyetThanh', 'HIV'),

  // Miễn dịch
  ana: qual('mienDich', 'ANA'),
  leCell: qual('mienDich', 'Tế bào LE'),
  panca: qual('mienDich', 'pANCA'),
  antiLkm1: qual('mienDich', 'Anti-LKM1'),
  antiSma: qual('mienDich', 'Anti-SMA'),
  antiSla: qual('mienDich', 'Anti-SLA'),
} satisfies Record<string, LabDef>

export type LabKey = keyof typeof labMeta

export const labKeys = Object.keys(labMeta) as LabKey[]

const def = (k: LabKey): LabDef => labMeta[k]

/** As printed on the sheet: bold/underlined high or low, or a positive serology. */
export type LabFlag = 'high' | 'low' | 'pos'

export interface LabPoint {
  at: string // ISO date
  /**
   * Numeric result. For a qualitative test this is the printed index (S/CO, IU/mL…).
   * shortcut: a qualitative result printed without an index is stored as 0 with `text`; make value optional if that becomes common.
   */
  value: number
  /** Qualitative result as printed: "Âm tính", "Dương tính". */
  text?: string
  /** Reference range as printed on this sheet, e.g. "(10 - 40)" or "< 1.0 S/CO". */
  ref?: string
  flag?: LabFlag
  /** Document the value was approved from. */
  docId?: string
}

const range = (m: LabDef, adult: boolean) => ({
  low: adult ? (m.adultLow ?? m.low) : m.low,
  high: adult ? (m.adultHigh ?? m.high) : m.high,
})

/** Fallback range for charts; adult = scoreKind(p) === 'MELD'. */
export const labRange = (k: LabKey, adult = false): { low?: number; high?: number } => range(def(k), adult)

/** The sheet's own flag wins; otherwise the qualitative word; otherwise the fallback range. */
export function labStatus(k: LabKey, p: LabPoint, adult = false): LabFlag | undefined {
  if (p.flag) return p.flag
  const m = def(k)
  if (m.qual) return p.text && /dương/i.test(p.text) ? 'pos' : undefined
  const { low, high } = range(m, adult)
  if (high !== undefined && p.value > high) return 'high'
  if (low !== undefined && p.value < low) return 'low'
  return undefined
}

/** "Âm tính 0,15" for qualitative tests, "184 µmol/L" otherwise. */
export function labValueText(k: LabKey, p: Pick<LabPoint, 'value' | 'text'>, withUnit = true): string {
  const m = def(k)
  // Same as fmt.num; inlined because node --test needs .ts import paths that other packages' tsc rejects.
  const n = new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: m.qual ? 0 : m.digits,
    maximumFractionDigits: m.digits,
  }).format(p.value)
  if (m.qual) return [p.text, p.value ? n : ''].filter(Boolean).join(' ') || n
  return withUnit && m.unit ? `${n} ${m.unit}` : n
}

export const labDefaultRef = (k: LabKey, adult = false): string | undefined => {
  const m = def(k)
  const { low, high } = range(m, adult)
  // vi-VN decimal comma, to match labValueText beside it
  const f = (n: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: m.digits }).format(n)
  if (low !== undefined && high !== undefined) return `${f(low)} – ${f(high)}`
  if (high !== undefined) return `≤ ${f(high)}`
  if (low !== undefined) return `≥ ${f(low)}`
  return undefined
}

/** Same Vietnamese calendar day and same value: the sheet was already entered (re-upload, second photo). */
export function isDuplicate(series: LabPoint[] | undefined, at: string, value: number): boolean {
  // Calendar day in Vietnam (SRS 2.4), inlined because node --test needs .ts import paths that other packages' tsc rejects.
  const key = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })
  return !!series?.some((p) => p.value === value && key(p.at) === key(at))
}
