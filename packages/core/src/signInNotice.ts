import { contacts } from './labels'
import type { AccountStatus, PatientLink } from './types'

/**
 * GAP-24 / HZ-55 (M2-L8c): what the caregiver sign-in tells the person, for every link status, a 429 and an account
 * that is not active. Wording: proposal, pending PO + department; the support line wording needs the department.
 */
export type LinkStatus = PatientLink['status']
export type SignInOutcome =
  | { kind: 'signedIn'; linkStatuses: LinkStatus[] }
  | { kind: 'rateLimited'; retryAfterSec: number }
  | { kind: 'account'; status: AccountStatus | string }
export interface SignInNotice {
  title: string
  body: string
  tone: 'info' | 'caution'
}

/** Shown on every error branch of the OTP screens: who to call when no code comes or the account cannot sign in. */
export const otpSupport = {
  label: 'Không nhận được mã?',
  body: `Gọi ${contacts.departmentLabel}, hoặc hỏi điều dưỡng tại quầy khi đến khám. Khi trẻ có dấu hiệu nặng, gọi ${contacts.emergency} hoặc đến cấp cứu gần nhất, không chờ đăng nhập.`,
  phone: contacts.department,
} as const

const LINK: Record<Exclude<LinkStatus, 'active'> | 'none', SignInNotice> = {
  reconfirm: {
    title: 'Liên kết cần xác nhận lại',
    body: 'Khoa cần đối chiếu lại giấy tờ trước khi bạn xem tiếp hồ sơ. Mang giấy tờ khi đến khám hoặc gọi khoa.',
    tone: 'caution',
  },
  pending: {
    title: 'Liên kết đang chờ khoa xác minh',
    body: 'Khoa đang đối chiếu giấy tờ của bạn. Bạn xem được hồ sơ sau khi khoa xác minh xong.',
    tone: 'info',
  },
  invited: {
    title: 'Liên kết chưa được kích hoạt',
    body: 'Khoa đã thêm số này nhưng chưa hoàn tất liên kết. Hỏi điều dưỡng tại quầy để kích hoạt.',
    tone: 'info',
  },
  expired: {
    title: 'Liên kết đã hết hạn',
    body: 'Quyền xem hồ sơ theo giấy ủy quyền đã hết hạn. Mang giấy ủy quyền mới đến khoa để gia hạn.',
    tone: 'caution',
  },
  revoked: {
    title: 'Liên kết đã bị thu hồi',
    body: 'Số này không còn được xem hồ sơ. Nếu có nhầm lẫn, gọi khoa.',
    tone: 'caution',
  },
  none: {
    title: 'Số này chưa được liên kết với hồ sơ nào',
    body: 'Khoa tạo tài khoản khi bạn đến khám. Hỏi điều dưỡng tại quầy.',
    tone: 'info',
  },
}
// With several links and none active, the one the person can act on soonest speaks first.
const ORDER = ['reconfirm', 'pending', 'invited', 'expired', 'revoked'] as const

const wait = (sec: number) => {
  const m = Math.ceil(sec / 60)
  return sec < 60
    ? `${sec} giây`
    : m < 60
      ? `${m} phút`
      : `${Math.floor(m / 60)} giờ ${m % 60 ? `${m % 60} phút` : ''}`.trim()
}

/** `null` = go on (at least one active link). Every non-null result comes with `otpSupport` on screen. */
export function signInNotice(o: SignInOutcome): SignInNotice | null {
  switch (o.kind) {
    case 'signedIn': {
      if (o.linkStatuses.includes('active')) return null
      const first = ORDER.find((s) => o.linkStatuses.includes(s))
      return LINK[first ?? 'none']
    }
    case 'rateLimited':
      return {
        title: 'Bạn đã yêu cầu mã quá nhiều lần',
        body: `Thử lại sau ${wait(Math.max(1, Math.ceil(o.retryAfterSec)))}. Mã cũ vẫn dùng được trong 5 phút kể từ lúc gửi.`,
        tone: 'caution',
      }
    case 'account':
      return o.status === 'invited'
        ? LINK.invited
        : {
            title: 'Tài khoản đang tạm khóa',
            body: 'Tài khoản của số này đang bị khóa. Gọi khoa để được hỗ trợ.',
            tone: 'caution',
          }
  }
}
