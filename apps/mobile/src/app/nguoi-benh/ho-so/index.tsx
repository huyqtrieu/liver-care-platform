import { api, fmt, historyCountLabel, visitKindLabel } from '@gan/core'
import { Btn, Caption, Disclosure, IconBadge, Notice, Skeleton, Surface, useMe, useQuery, type Tint } from '@gan/ui'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { ArrowLeftRight, BookOpen, CalendarClock, FileHeart, HeartHandshake, History, IdCard, Scale, ShieldCheck, Siren, Users, type LucideIcon } from 'lucide-react-native'
import { ListRow } from '@/lib/ListRow'
import { router, type Href } from 'expo-router'
import { XStack, YStack } from 'tamagui'
import { Page } from '@/lib/Page'
import { usePid } from '@/lib/session'
import { isChild, isSelf } from '@/lib/who'

/** One row per section: icon chip, title, and a one-line status so nothing needs opening to be checked. */
function Row({ title, status, tone, href, first, icon, tint }: { title: string; status: string; tone?: '$danger' | '$caution'; href: Href; first?: boolean; icon: LucideIcon; tint: Tint }) {
  return (
    <ListRow
      first={first}
      label={title}
      onPress={() => router.push(href)}
      leading={<IconBadge icon={icon} tint={tint} size={44} />}
      title={title}
      sub={
        <Caption fontSize="$2" lineHeight="$2" color={tone ?? '$inkMuted'} numberOfLines={2}>
          {status}
        </Caption>
      }
      chevron
    />
  )
}

export default function RecordHub() {
  const me = useMe()
  const pid = usePid()
  const q = useQuery(async () => {
    const [p, docs, appts, links, ai] = await Promise.all([api.patient(pid), api.documents(pid), api.appointments(pid), api.links(pid), api.consentGranted(pid, 'aiReading')])
    return { p, docs, appts, links, ai }
  }, [pid])
  const d = q.data
  const p = d?.p

  if (q.error) return <Page><Notice text={q.error} onRetry={q.reload} /></Page>

  const waiting = d?.docs.filter((x) => x.ai === 'reading' || x.ai === 'extracted').length ?? 0
  const nextAppt = d?.appts.find((a) => (a.status === 'daXacNhan' || a.status === 'choXacNhan') && new Date(a.at).getTime() > Date.now() - 3600_000)
  const activeStep = p?.transplant.find((s) => s.status === 'active')
  const missing = p?.transplant.flatMap((s) => s.missing ?? []).length ?? 0
  const transplantDone = !!p?.transplant.length && p.transplant.every((s) => s.status === 'done')
  // Others only: the signed-in user's own link is not a relative.
  const relatives = d?.links.filter((l) => l.status === 'active' && l.userId !== me?.id).length ?? 0
  const lastGrowth = p?.growth[p.growth.length - 1]
  const h = p?.history
  // Only events that happened, so the line never leads with zeros.
  const events = h
    ? (Object.keys(historyCountLabel) as (keyof typeof historyCountLabel)[])
        .filter((k) => h[k] > 0)
        .map((k) => `${h[k]} lần ${historyCountLabel[k].toLowerCase()}`)
        .join(', ')
    : ''

  return (
    <Page>
      <ScreenHeader title="Hồ sơ" description={p ? `${p.name}, mã ${p.code}` : 'Đang tải'} />

      {!p || !d || !h ? (
        // Same geometry as the loaded hub: three bordered groups of two-line rows.
        <YStack gap={16} aria-busy aria-label="Đang tải hồ sơ">
          {[3, 3, 2, 2].map((n, g) => (
            <Surface key={g} overflow="hidden">
              {Array.from({ length: n }, (_, i) => (
                <XStack key={i} paddingHorizontal={16} paddingVertical={14} gap={14} alignItems="center" borderTopWidth={i ? 1 : 0} borderTopColor="$line">
                  <Skeleton width={44} height={44} borderRadius={9999} />
                  <YStack flex={1} gap={8}>
                    <Skeleton width="55%" height={16} />
                    <Skeleton width="80%" height={12} />
                  </YStack>
                </XStack>
              ))}
            </Surface>
          ))}
        </YStack>
      ) : (
        <>
          {/* Grouped: care, then the person, then things to read. */}
          <Surface overflow="hidden">
            <Row
              first
              icon={FileHeart}
              tint="pink"
              title="Xét nghiệm và hình ảnh"
              status={waiting ? `${waiting} kết quả đang chờ khoa duyệt` : d.docs.length ? `${d.docs.length} kết quả` : 'Chưa có kết quả'}
              tone={waiting ? '$caution' : undefined}
              href="/nguoi-benh/ho-so/ket-qua"
            />
            <Row
              icon={CalendarClock}
              tint="sky"
              title="Lịch hẹn"
              status={nextAppt ? `${visitKindLabel[nextAppt.kind]} ${fmt.time(nextAppt.at)} ${fmt.date(nextAppt.at)}` : 'Chưa có lịch hẹn sắp tới'}
              href="/nguoi-benh/ho-so/lich-hen"
            />
            <Row
              icon={HeartHandshake}
              tint="brand"
              title="Ghép gan"
              status={
                // After transplant the row describes follow-up, not preparation.
                p.transplantedAt
                  ? `Đã ghép gan ${fmt.date(p.transplantedAt)}, theo dõi sau ghép`
                  : activeStep
                    ? missing
                      ? `Thiếu ${missing} hồ sơ · ${activeStep.title}`
                      : `Đang ở bước: ${activeStep.title}`
                    : transplantDone
                      ? 'Đã hoàn tất quy trình chuẩn bị ghép'
                      : p.consultRequest
                        ? 'Đã đăng ký tư vấn, khoa sẽ gọi lại'
                        : 'Tìm hiểu về ghép gan'
              }
              tone={missing && !p.transplantedAt ? '$caution' : undefined}
              href="/nguoi-benh/ho-so/ghep-gan"
            />
          </Surface>

          <Surface overflow="hidden">
            <Row first icon={History} tint="orange" title="Tiền sử bệnh" status={events || h.conditions[0] || 'Chưa ghi nhận biến cố'} href="/nguoi-benh/ho-so/tien-su" />
            <Row
              icon={Scale}
              tint="mint"
              title={isChild(p) ? 'Tăng trưởng và dinh dưỡng' : 'Cân nặng và dinh dưỡng'}
              status={lastGrowth ? `${fmt.num(lastGrowth.weightKg, 1)} kg, ngày ${fmt.date(lastGrowth.at)}` : 'Chưa có lần cân nào'}
              href="/nguoi-benh/ho-so/dinh-duong"
            />
            <Row icon={IdCard} tint="brand" title="Hành chính và liên hệ" status={`${isSelf(p) ? 'Tự quản lý' : `${p.caregiver.relation}: ${p.caregiver.name}`}, ${p.caregiver.phone}`} href="/nguoi-benh/ho-so/hanh-chinh" />
          </Surface>

          {/* Who sees the record and what it may be used for. */}
          <Surface overflow="hidden">
            <Row first icon={Users} tint="brand" title="Người nhà" status={relatives ? `${relatives} người có quyền xem hồ sơ` : 'Chưa có người nhà được cấp quyền'} href="/nguoi-benh/ho-so/nguoi-nha" />
            <Row icon={ShieldCheck} tint="brand" title="Quyền riêng tư" status={`Đọc tài liệu bằng AI: ${d.ai ? 'đã đồng ý' : 'chưa đồng ý'}`} href="/nguoi-benh/ho-so/quyen-rieng-tu" />
            {(me?.links.length ?? 0) > 1 && <Row icon={ArrowLeftRight} tint="brand" title="Đổi hồ sơ" status={`Đang xem: ${p.name}`} href="/dang-nhap/chon-ho-so" />}
          </Surface>

          <Surface overflow="hidden">
            <Row first icon={BookOpen} tint="mint" title="Tài liệu hướng dẫn" status="Dấu hiệu nguy hiểm, dinh dưỡng, chăm sóc tại nhà" href="/nguoi-benh/ho-so/tai-lieu" />
            <Row icon={Siren} tint="danger" title="Khi khẩn cấp" status="Dấu hiệu cần đi cấp cứu và số điện thoại" tone="$danger" href="/nguoi-benh/ho-so/khan-cap" />
          </Surface>

          {/* Inline confirm. Signing out clears the session; the tabs layout then redirects to '/', unmounting every cached screen. */}
          <Disclosure label="Đăng xuất">
            <Btn tone="secondary" alignSelf="flex-start" height={48} onPress={() => api.logout()}>
              Đăng xuất khỏi máy này
            </Btn>
          </Disclosure>
        </>
      )}
    </Page>
  )
}
