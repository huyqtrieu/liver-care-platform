import { can, consentGate, DEMO_IDS, hasPerm, type Me, type Perm } from '@liver-care/core'
import { useMe } from '@liver-care/ui'
import type { Href } from 'expo-router'

/** [mock] Demo picker rows: api.demoLogin(userId) signs in without OTP. Shown only in dev or with EXPO_PUBLIC_DEMO=1. */
export const demoAccounts: { userId: string; title: string; body: string; avatarName: string }[] = [
  {
    userId: 'u1',
    title: 'Chị Nguyễn Thị Hạnh (mẹ bé Khang)',
    body: 'Bé 8 tháng, sau mổ Kasai, đang chuẩn bị ghép gan.',
    avatarName: 'Nguyễn Thị Hạnh',
  },
  {
    userId: 'u8',
    title: 'Anh Lý Văn Thành',
    body: 'Người bệnh tự dùng app, xơ gan do viêm gan B, chờ ghép.',
    avatarName: 'Lý Văn Thành',
  },
  // A relative of an adult patient, and a patient himself: the record picker case.
  {
    userId: 'u9',
    title: 'Anh Phan Văn Lộc',
    body: 'Tự theo dõi sau ghép gan, và quản lý hồ sơ cho vợ (xơ gan mất bù).',
    avatarName: 'Phan Văn Lộc',
  },
  { userId: 'u2', title: 'Anh Trần Văn Hùng (bố bé Khang)', body: 'Người nhà chỉ xem.', avatarName: 'Trần Văn Hùng' },
  {
    userId: 'u3',
    title: 'Anh Lê Văn Tùng (bố bé Bảo An)',
    body: 'Đăng nhập lần đầu: đồng ý điều khoản.',
    avatarName: 'Lê Văn Tùng',
  },
]

export const demoStaff: { userId: string; title: string; body: string }[] = [
  { userId: DEMO_IDS.d1, title: 'BS. Lâm Quốc Bảo', body: 'Trưởng khoa' },
  { userId: DEMO_IDS.d2, title: 'BS. Trịnh Thu Hà', body: 'Bác sĩ điều trị' },
  { userId: DEMO_IDS.n1, title: 'ĐD. Phan Thanh Trúc', body: 'Điều dưỡng' },
  { userId: DEMO_IDS.a1, title: 'Mai Xuân Phúc', body: 'Quản trị (chỉ dùng trên web)' },
]

/** Selected record on the patient side. The patient layout guarantees it is set on those screens. */
export function usePid(): string {
  return useMe()?.patientId ?? ''
}

/**
 * Permission for the selected record (patient side). Staff have no selected record, so for them it
 * answers "allowed for at least one patient" (tabs, nav). The api runs the same check with the real scope.
 */
export function useCan(perm: Perm): boolean {
  const me = useMe()
  return me?.patientId ? can(me, perm, { id: me.patientId, teamId: '' }) : hasPerm(me, perm)
}

/** Admin and DPO work with personal data in bulk: web only, behind its idle lock. */
export const webOnly = (me: Me) => me.role === 'admin'

/**
 * Where a signed-in user goes next on mobile (M2-L17): with several records the picker comes first, so a record still
 * waiting for consent never keeps the family out of one already consented; then the consent of the chosen record.
 * `path` = where they are heading: the consent gate never blocks emergency help or a symptom report (HZ-59).
 */
export function nextRoute(me: Me, path?: string): Href {
  if (me.kind === 'staff') return '/staff'
  const pending = me.consentPending ?? []
  if (!me.patientId && me.links.length > 1 && pending.length < me.links.length) return '/login/select-record'
  if (consentGate({ pending, selectedId: me.patientId, path }).kind === 'ask') return '/login/activate'
  if (!me.patientId) return '/login/select-record'
  return '/patient'
}
