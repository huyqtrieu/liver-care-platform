'use client'

import { api, hasPerm, homeFor, type Perm, roleLabel } from '@liver-care/core'
import {
  AppLogo,
  Avatar,
  Btn,
  Caption,
  EmptyState,
  elevation,
  Icon,
  IconButton,
  pressKeys,
  SearchField,
  SkeletonList,
  Surface,
  useMe,
  useQuery,
} from '@liver-care/ui'
import {
  Bell,
  CalendarClock,
  ChevronLeft,
  ClipboardCheck,
  HeartPulse,
  IdCard,
  KeyRound,
  LayoutDashboard,
  LogOut,
  type LucideIcon,
  MessagesSquare,
  ScrollText,
  ShieldAlert,
  Siren,
  Users,
  UsersRound,
} from 'lucide-react-native'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { startWatch, useAlertWatch } from '@/lib/client/alertWatch'
import { isLeaving, restore, signOut } from '@/lib/demoSession'
import { REAL_AUTH } from '@/lib/mode'
import { IdleGuard } from './IdleGuard'

type Count = 'danger' | 'docs' | 'msgs' | 'audit'
type NavItem = { href: string; label: string; icon: LucideIcon; group: string; perm: Perm; count?: Count }
const nav: NavItem[] = [
  { href: '/doctor', label: 'Cần xử lý', icon: Siren, group: 'Điều trị', perm: 'symptom:review', count: 'danger' },
  { href: '/doctor/patients', label: 'Bệnh nhân', icon: HeartPulse, group: 'Điều trị', perm: 'record:read' },
  {
    href: '/doctor/review',
    label: 'Tài liệu chờ duyệt',
    icon: ClipboardCheck,
    group: 'Điều trị',
    perm: 'document:approve',
    count: 'docs',
  },
  {
    href: '/doctor/appointments',
    label: 'Lịch hẹn, khám video',
    icon: CalendarClock,
    group: 'Điều trị',
    perm: 'appointment:manage',
  },
  {
    href: '/doctor/messages',
    label: 'Tin nhắn',
    icon: MessagesSquare,
    group: 'Điều trị',
    perm: 'message:send',
    count: 'msgs',
  },
  { href: '/admin', label: 'Tổng quan khoa', icon: LayoutDashboard, group: 'Quản trị', perm: 'report:view' },
  { href: '/admin/staff', label: 'Nhân sự', icon: Users, group: 'Quản trị', perm: 'user:read' },
  // Real sign-in (M2-L11): the page is the team coverage report (head and admin); team editing is mock-only until L15a.
  {
    href: '/admin/teams',
    label: 'Nhóm điều trị',
    icon: UsersRound,
    group: 'Quản trị',
    perm: REAL_AUTH ? 'report:view' : 'team:manage',
  },
  {
    href: '/admin/patient-accounts',
    label: 'Tài khoản người bệnh',
    icon: IdCard,
    group: 'Quản trị',
    perm: 'account:manage',
  },
  {
    href: '/admin/audit-log',
    label: 'Nhật ký truy cập',
    icon: ScrollText,
    group: 'Quản trị',
    perm: 'audit:read',
    count: 'audit',
  },
  { href: '/admin/roles', label: 'Vai trò và quyền', icon: KeyRound, group: 'Quản trị', perm: 'user:read' },
]

// Nav counts survive Shell remounts on client navigation, so badges keep their last value while refreshing.
let cached: { uid?: string; counts: Partial<Record<Count, number>> } = { counts: {} }
const countListeners = new Set<() => void>()
/** Refetch the nav counts after a write that changes them (approve, review, upload). */
export function refreshCounts() {
  countListeners.forEach((l) => l())
}

// Right inset that keeps page heads clear of the TopBar, which shares their row from md up; admin has no TopBar.
const NO_TOP_BAR = { default: 12, md: 24, xl: 24 }
const WITH_TOP_BAR = { default: 12, md: 404, xl: 520 }
// Without the search box only the bell is left, and it shares the title's row on phones too.
const BELL_ONLY = { default: 64, md: 80, xl: 80 }
const TopBarInset = createContext(NO_TOP_BAR)
export const useTopBarInset = () => useContext(TopBarInset)

// Section roots (/doctor, /admin) only match exactly; their children own sub-paths.
const matches = (href: string, path: string) =>
  href === '/doctor' || href === '/admin' ? path === href : path === href || path.startsWith(`${href}/`)

// Pages that read the API after a real sign-in: a real alert must not stand under "sample data" (GAP-28).
const onRealData = (path: string) =>
  path === '/doctor' || path.startsWith('/doctor/reports/') || path.startsWith('/doctor/appointments')

/** Permission a path needs: the longest matching nav entry's. Unlisted paths need only a session. */
export function routePerm(path: string): Perm | undefined {
  return nav.filter((n) => matches(n.href, path)).sort((a, b) => b.href.length - a.href.length)[0]?.perm
}

/** Flat page with one centred card: sign-in and activation. */
export function AuthCard({ children, below }: { children: ReactNode; below?: ReactNode }) {
  return (
    <YStack minHeight="100vh" alignItems="center" justifyContent="center" padding={16} gap={12}>
      <Surface width="100%" maxWidth={400} padding={24} gap={16}>
        <AppLogo size={34} />
        {children}
      </Surface>
      <YStack width="100%" maxWidth={400} gap={6} paddingHorizontal={8}>
        {below}
        <Caption>Hệ thống chứa dữ liệu sức khỏe. Mọi truy cập được ghi nhật ký.</Caption>
      </YStack>
    </YStack>
  )
}

/**
 * App frame and the one route guard. The page check here is UX only: every API call checks
 * permission and scope again (and logs denials), so hiding a link is never the protection.
 */
export function Shell({ children, need }: { children: ReactNode; badge?: number; need?: Perm }) {
  const path = usePathname()
  const router = useRouter()
  const me = useMe()
  // Server and first client render both show the skeleton, so restoring from sessionStorage cannot cause a hydration mismatch.
  const [ready, setReady] = useState(false)
  useEffect(() => {
    restore().then(() => setReady(true))
  }, [])
  useEffect(() => {
    if (ready && !me) router.replace(isLeaving() ? '/login' : `/login?next=${encodeURIComponent(path)}`)
  }, [ready, me, path, router])

  const required = need ?? routePerm(path)
  const wantStats = hasPerm(me, 'symptom:review') || hasPerm(me, 'report:view')
  const wantInbox = hasPerm(me, 'message:send')
  const wantAudit = hasPerm(me, 'audit:read')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const bump = () => setVersion((v) => v + 1)
    countListeners.add(bump)
    return () => void countListeners.delete(bump)
  }, [])
  const stats = useQuery(
    () => (wantStats ? api.adminStats() : Promise.resolve(undefined)),
    [path, wantStats, me?.id, version],
  )
  const inbox = useQuery(
    () => (wantInbox ? api.inbox() : Promise.resolve(undefined)),
    [path, wantInbox, me?.id, version],
  )
  const audit = useQuery(
    () => (wantAudit ? api.auditReviewCount() : Promise.resolve(undefined)),
    [path, wantAudit, me?.id, version],
  )
  // M5-L8a: signed in for real, danger alerts are counted by the API and watched from every page.
  const watching = REAL_AUTH && ready && hasPerm(me, 'alert:ack')
  const watch = useAlertWatch()
  useEffect(() => (watching ? startWatch() : undefined), [watching])
  if (cached.uid !== me?.id) cached = { uid: me?.id, counts: {} }
  const prev = cached.counts
  const counts: Record<Count, number | undefined> = {
    danger: REAL_AUTH ? watch.summary?.open : (stats.data?.dangerReports ?? prev.danger),
    docs: stats.data?.pendingDocs ?? prev.docs,
    msgs: inbox.data?.filter((t) => t.unanswered).length ?? prev.msgs,
    audit: audit.data ?? prev.audit,
  }
  cached.counts = counts
  const [menu, setMenu] = useState(false)
  // On phones the nav is one scrolling row: keep the open page's item in view, also after the badges widen the row.
  const badges = Object.values(counts).join()
  useEffect(() => {
    if (ready && path && badges)
      document.querySelector('nav [aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [ready, path, badges])

  if (!ready || !me)
    return (
      <YStack padding={24} alignItems="center">
        <Surface width="100%" maxWidth={640} paddingVertical={8}>
          <SkeletonList rows={4} />
        </Surface>
      </YStack>
    )

  const items = nav.filter((n) => hasPerm(me, n.perm))
  const sample = REAL_AUTH && !onRealData(path)
  // Without that label nothing of the sample may show: no search over invented patients, no invented counts.
  const real = REAL_AUTH && !sample
  const groups = [...new Set(items.map((n) => n.group))]
  const allowed = !required || hasPerm(me, required)
  // The patient list has its own search box; two on one screen looked like a mistake.
  const search = hasPerm(me, 'record:read') && path !== '/doctor/patients' && !real
  const bell = hasPerm(me, 'symptom:review')
  const inset = search ? WITH_TOP_BAR : bell ? BELL_ONLY : NO_TOP_BAR

  return (
    <XStack
      minHeight="100vh"
      flexDirection={{ default: 'column', lg: 'row' }}
      padding={{ default: 0, lg: 12 }}
      gap={{ default: 0, lg: 12 }}
    >
      <YStack
        render="nav"
        aria-label="Điều hướng chính"
        width={{ default: '100%', lg: 228 }}
        backgroundColor="$surface"
        borderRadius={{ default: 0, lg: 16 }}
        boxShadow={elevation.card}
        paddingVertical={{ default: 8, lg: 16 }}
        paddingHorizontal={12}
        gap={{ default: 8, lg: 20 }}
        alignSelf="flex-start"
        // Stays in view on long pages; scrolls on its own when the window is shorter than the menu.
        position={{ default: 'relative', lg: 'sticky' } as never}
        top={{ default: 0, lg: 12 }}
        height={{ default: 'auto', lg: 'calc(100vh - 24px)' } as never}
        {...({ overflowY: { default: 'visible', lg: 'auto' } } as object)}
      >
        <YStack
          paddingHorizontal={8}
          minHeight={{ default: REAL_AUTH ? 68 : 48, lg: 0 }}
          justifyContent={{ default: 'center', lg: 'flex-start' }}
        >
          <AppLogo size={32} subtitle={null} />
        </YStack>

        <XStack
          flexDirection={{ default: 'row', lg: 'column' }}
          gap={{ default: 4, lg: 16 }}
          flexWrap={{ default: 'nowrap', md: 'wrap' }}
          flex={{ default: 'none', lg: 1 }}
          {...({ overflowX: { default: 'auto', md: 'visible' } } as object)}
        >
          {groups.map((g) => (
            <YStack
              key={g}
              gap={2}
              maxWidth={{ default: 'none', md: '100%' } as never}
              flexShrink={{ default: 0, md: 1 }}
              flexDirection={{ default: 'row', lg: 'column' }}
              flexWrap={{ default: 'nowrap', md: 'wrap' }}
            >
              <Caption
                paddingHorizontal={8}
                paddingBottom={4}
                display={{ default: 'none', lg: 'flex' }}
                fontWeight="600"
                color="$inkSubtle"
              >
                {g}
              </Caption>
              {items
                .filter((n) => n.group === g)
                .map((n) => {
                  const on = matches(n.href, path)
                  const count = n.count && (n.count === 'danger' || !real) ? counts[n.count] : undefined
                  return (
                    <Link
                      key={n.href}
                      href={n.href}
                      style={{ textDecoration: 'none' }}
                      aria-current={on ? 'page' : undefined}
                      aria-label={n.label}
                    >
                      <XStack
                        paddingHorizontal={{ default: 12, md: 8 }}
                        height={{ default: 44, md: 36 }}
                        borderRadius={8}
                        alignItems="center"
                        gap={8}
                        backgroundColor={on ? '$brandSoft' : { default: 'transparent', hover: '$surfaceMuted' }}
                      >
                        <Icon as={n.icon} color={on ? '$brand' : '$inkMuted'} />
                        <Text
                          flex={1}
                          fontFamily="$body"
                          fontSize="$2"
                          fontWeight={on ? '600' : '500'}
                          color={on ? '$brand' : '$ink'}
                          numberOfLines={1}
                          display={{ default: on ? 'flex' : 'none', md: 'flex' }}
                        >
                          {n.label}
                        </Text>
                        {count ? (
                          <YStack
                            minWidth={20}
                            height={20}
                            paddingHorizontal={6}
                            borderRadius={9999}
                            alignItems="center"
                            justifyContent="center"
                            backgroundColor={n.count === 'danger' ? '$danger' : on ? '$surface' : '$surfaceMuted'}
                          >
                            <Text
                              fontFamily="$body"
                              fontVariant={['tabular-nums']}
                              fontSize={11}
                              fontWeight="600"
                              color={n.count === 'danger' ? '$surface' : on ? '$brand' : '$inkMuted'}
                            >
                              {count}
                            </Text>
                          </YStack>
                        ) : null}
                      </XStack>
                    </Link>
                  )
                })}
            </YStack>
          ))}
        </XStack>

        {/* Below lg the account sits on the logo row and its menu drops over the nav. */}
        <YStack
          gap={4}
          flexDirection={{ default: 'column-reverse', lg: 'column' }}
          position={{ default: 'absolute', lg: 'relative' }}
          top={{ default: 8, lg: 0 }}
          right={{ default: 12, lg: 0 }}
          maxWidth={{ default: 210, lg: '100%' }}
          zIndex={{ default: 30, lg: 0 }}
        >
          {menu && (
            <YStack backgroundColor="$surface" borderRadius={12} boxShadow={{ default: elevation.raised, lg: 'none' }}>
              <Btn tone="quiet" size="sm" icon={LogOut} justifyContent="flex-start" onPress={() => signOut(router)}>
                Đăng xuất
              </Btn>
            </YStack>
          )}
          <XStack
            role="button"
            tabIndex={0}
            aria-expanded={menu}
            aria-label={`${me.name}${sample ? ', dữ liệu mẫu' : ''}, mở menu tài khoản`}
            onPress={() => setMenu(!menu)}
            {...pressKeys(() => setMenu(!menu))}
            cursor="pointer"
            gap={8}
            alignItems="center"
            padding={8}
            borderRadius={8}
            backgroundColor={{ default: 'transparent', hover: '$surfaceMuted' }}
          >
            <Avatar name={me.name} size={32} />
            <YStack flex={1} minWidth={0}>
              <Text fontFamily="$body" fontSize="$2" fontWeight="600" color="$ink" numberOfLines={1}>
                {me.name}
              </Text>
              <Caption numberOfLines={1}>{roleLabel[me.role]}</Caption>
              {/* GAP-28: signed in for real, screens still on the prototype mock (lib/mode.ts) */}
              {sample && <Caption color="$caution">Dữ liệu mẫu, chưa nối API</Caption>}
            </YStack>
          </XStack>
        </YStack>
      </YStack>

      <YStack render="main" flex={1} minWidth={0} position="relative">
        <IdleGuard inset={inset} />
        <TopBar danger={counts.danger} search={search} bell={bell} />
        <TopBarInset.Provider value={inset}>
          {allowed ? (
            children
          ) : (
            <YStack paddingTop={72}>
              <EmptyState
                icon={ShieldAlert}
                title="Bạn không có quyền xem trang này"
                body={
                  me.role === 'admin'
                    ? 'Tài khoản quản trị không xem dữ liệu người bệnh.'
                    : 'Liên hệ trưởng khoa hoặc quản trị nếu bạn cần quyền này.'
                }
                action={{ label: 'Về trang chính', onPress: () => router.replace(homeFor(me)) }}
              />
            </YStack>
          )}
        </TopBarInset.Provider>
      </YStack>
    </XStack>
  )
}

type Search = Awaited<ReturnType<typeof api.searchPatients>>

/** Patient quick-search and notifications, as in the reference's header. */
function TopBar({ danger, search, bell }: { danger?: number; search: boolean; bell: boolean }) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [res, setRes] = useState<Search>()
  // Server-side search: the API returns in-scope names only, plus an exact out-of-scope code for break-glass.
  useEffect(() => {
    if (!search || !q.trim()) return setRes(undefined)
    let live = true
    const t = setTimeout(() => {
      api.searchPatients(q).then(
        (r) => live && setRes(r),
        () => live && setRes(undefined),
      )
    }, 250)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [q, search])
  const open = (id: string) => {
    setQ('')
    router.push(`/doctor/patients/${id}`)
  }
  const rowProps = {
    role: 'link',
    tabIndex: 0,
    cursor: 'pointer',
    gap: 10,
    padding: 8,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: { default: 'transparent', hover: '$surfaceMuted' },
  } as const

  if (!search && !bell) return null
  return (
    <XStack
      paddingHorizontal={{ default: 12, md: 24 }}
      paddingTop={{ default: 10, md: 0 }}
      gap={12}
      alignItems="center"
      justifyContent="flex-end"
      zIndex={20}
      position={search ? { default: 'relative', md: 'absolute' } : 'absolute'}
      top={{ default: 0, md: 12 }}
      right={0}
      width={search ? { default: '100%', md: 400, xl: 500 } : 'auto'}
    >
      <XStack gap={10} alignItems="center" flex={1} justifyContent="flex-end" maxWidth={460}>
        {search && (
          <YStack flex={1} position="relative">
            <SearchField value={q} onChangeText={setQ} placeholder="Tìm theo tên hoặc mã hồ sơ" label="Tìm bệnh nhân" />
            {res && (res.hits.length > 0 || res.outOfScope) && (
              <YStack
                position="absolute"
                top={46}
                left={0}
                right={0}
                backgroundColor="$surface"
                borderRadius={16}
                boxShadow={elevation.raised}
                padding={6}
                role="list"
              >
                {res.hits.map((p) => (
                  <XStack key={p.id} {...rowProps} onPress={() => open(p.id)}>
                    <Avatar name={p.name} size={34} />
                    <YStack flex={1}>
                      <Text fontFamily="$body" fontSize="$2" fontWeight="600" color="$ink">
                        {p.name}
                      </Text>
                      <Caption>
                        {p.code}, {p.score ? `${p.score.kind} ${p.score.value}` : 'chưa có điểm'}
                      </Caption>
                    </YStack>
                  </XStack>
                ))}
                {res.outOfScope && (
                  <XStack {...rowProps} onPress={() => open(res.outOfScope!.id)}>
                    <Icon as={ShieldAlert} size={18} color="$caution" />
                    <YStack flex={1}>
                      <Text fontFamily="$body" fontSize="$2" fontWeight="600" color="$ink">
                        {res.outOfScope.code}
                      </Text>
                      <Caption>Không thuộc nhóm của bạn · Truy cập khẩn cấp</Caption>
                    </YStack>
                  </XStack>
                )}
              </YStack>
            )}
          </YStack>
        )}
        {bell && (
          <IconButton
            icon={Bell}
            label={danger ? `Thông báo, ${danger} ca cần xử lý` : 'Thông báo'}
            badge={danger}
            onPress={() => router.push('/doctor')}
          />
        )}
      </XStack>
    </XStack>
  )
}

/**
 * The one page header for every screen: optional back link, title, one line of description,
 * actions on the right. Pages pass plain strings so size, colour and spacing never drift.
 */
export function PageHead({
  title,
  description,
  action,
  back,
}: {
  title: string
  description?: string
  action?: ReactNode
  back?: { href: string; label: string }
}) {
  const inset = useTopBarInset()
  return (
    <XStack
      paddingLeft={{ default: 12, md: 24 }}
      paddingRight={inset}
      paddingTop={12}
      paddingBottom={12}
      minHeight={{ default: 0, md: 64 }}
      gap={16}
      alignItems="center"
      justifyContent="space-between"
      flexWrap="wrap"
    >
      <YStack gap={2} flexShrink={1} minWidth={0}>
        {back && (
          <Link href={back.href} style={{ textDecoration: 'none', alignSelf: 'flex-start' }}>
            <XStack gap={2} alignItems="center" marginLeft={-3}>
              <Icon as={ChevronLeft} size={16} color="$brand" />
              <Text fontFamily="$body" fontSize="$1" lineHeight="$1" fontWeight="600" color="$brand">
                {back.label}
              </Text>
            </XStack>
          </Link>
        )}
        <Text
          role="heading"
          aria-level={1}
          fontFamily="$body"
          fontSize="$6"
          lineHeight="$6"
          fontWeight="600"
          letterSpacing={-0.4}
          color="$ink"
          numberOfLines={1}
        >
          {title}
        </Text>
        {description ? (
          <Text fontFamily="$body" fontSize="$2" lineHeight="$2" color="$inkMuted" numberOfLines={2}>
            {description}
          </Text>
        ) : null}
      </YStack>
      {action ? (
        <XStack gap={8} alignItems="center" flexShrink={0}>
          {action}
        </XStack>
      ) : null}
    </XStack>
  )
}
