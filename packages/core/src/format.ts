const nf = new Map<number, Intl.NumberFormat>()

/** Vietnamese decimal comma, fixed digits so columns line up. */
export function num(value: number, digits = 0): string {
  if (!nf.has(digits))
    nf.set(digits, new Intl.NumberFormat('vi-VN', { minimumFractionDigits: digits, maximumFractionDigits: digits }))
  // True minus sign (U+2212) everywhere, and no '−0' when a small negative rounds to zero.
  return nf
    .get(digits)!
    .format(value)
    .replace(/^-/, '−')
    .replace(/^−(?=[0,]+$)/, '')
}

/** Change with its sign, rounded first: '+1,2', '−0,4', '±0'. */
export function signed(value: number, digits = 0): string {
  const s = num(Math.abs(value), digits)
  return /^[0,]+$/.test(s) ? `±${s}` : `${value > 0 ? '+' : '−'}${s}`
}

const pad = (n: number) => String(n).padStart(2, '0')

export function date(iso: string): string {
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

export function time(iso: string): string {
  const d = new Date(iso)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** "24/12 09:05", or "24/12 09:05:07" for log rows. */
export function stamp(iso: string, seconds = false): string {
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${time(iso)}${seconds ? `:${pad(d.getSeconds())}` : ''}`
}

const VN_DAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
/** Calendar day (YYYY-MM-DD) of an instant in Vietnam, whatever the process time zone (SRS 2.4). */
export const vnDay = (d: Date): string => VN_DAY.format(d)

/** Whole months from the date of birth to the Vietnamese calendar day of `now`: drives PELD/MELD and age rules. */
export function ageMonths(dob: string, now = new Date()): number {
  const [by, bm, bd] = dob.slice(0, 10).split('-').map(Number)
  const [ny, nm, nd] = vnDay(now).split('-').map(Number)
  return (ny - by) * 12 + nm - bm - (nd < bd ? 1 : 0)
}

/** 18 or older: adult lab limits and adult family-link rules. The score type (PELD/MELD) switches at 12, not here. */
export const isAdult = (dob: string, now = new Date()) => ageMonths(dob, now) >= 216

export function age(dob: string, now = new Date()): string {
  const m = ageMonths(dob, now)
  if (m < 24) return `${m} tháng`
  // Months only matter in the PELD band; from 12 years (MELD) whole years read cleaner.
  if (m >= 144) return `${Math.floor(m / 12)} tuổi`
  const y = Math.floor(m / 12)
  return m % 12 ? `${y} tuổi ${m % 12} tháng` : `${y} tuổi`
}

/** "5 phút trước", "Hôm qua 14:20", or a date. */
export function ago(iso: string, now = new Date()): string {
  const diff = (now.getTime() - new Date(iso).getTime()) / 60000
  if (diff < 1) return 'Vừa xong'
  if (diff < 60) return `${Math.floor(diff)} phút trước`
  if (diff < 24 * 60) return `${Math.floor(diff / 60)} giờ trước`
  if (diff < 48 * 60) return `Hôm qua ${time(iso)}`
  return date(iso)
}

const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/** "Hôm nay", "Ngày mai", "Còn 3 ngày", "Quá 2 ngày": calendar days, so tomorrow 07:30 is 1 day. */
export function until(iso: string, now = new Date()): string {
  // Round absorbs the 23/25 h days around DST changes.
  const n = Math.round((midnight(new Date(iso)) - midnight(now)) / 86400_000)
  if (n === 0) return 'Hôm nay'
  if (n === 1) return 'Ngày mai'
  return n > 0 ? `Còn ${n} ngày` : `Quá ${-n} ngày`
}

/**
 * "Hôm nay", "Ngày mai", or "T4 16/12" (with /yyyy only outside the current year).
 * Pass a full ISO timestamp, not a 'YYYY-MM-DD' key: that parses as UTC midnight and can land on the wrong day.
 */
export function day(iso: string, now = new Date()): string {
  const d = new Date(iso)
  const k = todayKey(d)
  if (k === todayKey(now)) return 'Hôm nay'
  if (k === todayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1))) return 'Ngày mai'
  const year = d.getFullYear() === now.getFullYear() ? '' : `/${d.getFullYear()}`
  return `${['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}${year}`
}

export const todayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/**
 * 'd/m/yyyy' or 'dd/mm/yyyy' → ISO at local noon, so the day never shifts across time zones.
 * undefined when it is not a real date or is later than tomorrow.
 */
export function parseDay(s: string, now = new Date()): string | undefined {
  const m = s.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (!m) return undefined
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 12)
  const valid =
    d.getDate() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getTime() <= now.getTime() + 86400_000
  return valid ? d.toISOString() : undefined
}

/**
 * Text of a d/m/yyyy field while it is typed: phone number pads have no "/", so it goes in as the digits come.
 * A slash waits for the next digit, so deleting never gets stuck; slashes typed on a keyboard stay ("1/2/2026").
 */
export const typeDay = (s: string): string =>
  s
    .replace(/[^\d/]/g, '')
    .replace(/^(\d{2})(\d)/, '$1/$2')
    .replace(/^(\d{1,2}\/\d{2})(\d)/, '$1/$2')
    .slice(0, 10)

/** '0903 412 118' → '0903 ••• 118': enough to recognise the number, not to copy it. */
export function maskPhone(phone: string): string {
  const raw = phone.replace(/\D/g, '')
  // 9 digits typed after a +84 prefix: add the leading 0 so the mask reads 0903 ••• 118.
  const d = /^[1-9]\d{8}$/.test(raw) ? `0${raw}` : raw
  return `${d.slice(0, 4)} ••• ${d.slice(-3)}`
}
