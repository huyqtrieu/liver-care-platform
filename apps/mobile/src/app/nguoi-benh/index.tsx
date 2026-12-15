import { api, canJoin, contacts, fmt } from '@gan/core'
import {
  Avatar,
  Body,
  Btn,
  Caption,
  Disclosure,
  EmptyState,
  Field,
  Heading,
  Icon,
  IconBadge,
  IconButton,
  Notice,
  Num,
  SearchField,
  Skeleton,
  StoolStrip,
  Surface,
  TrendChart,
  useQuery,
  type Tint,
} from '@gan/ui'
import { router, type Href } from 'expo-router'
import { Bell, CalendarClock, Check, ChevronRight, FileHeart, Pill, Siren, type LucideIcon } from 'lucide-react-native'
import { useState } from 'react'
import { Linking } from 'react-native'
import { Text, XStack, YStack } from 'tamagui'
import { ApptRow } from '@/lib/ApptRow'
import { Page } from '@/lib/Page'
import { useCan, usePid } from '@/lib/session'
import { nextDose, useDoses } from '@/lib/useDoses'
import { isChild, who } from '@/lib/who'

/** Shortcut tile from the reference: round chip and title; three fit in one row at 390px. */
function Category({ icon, tint, title, href }: { icon: LucideIcon; tint?: Tint; title: string; href: Href }) {
  return (
    <Surface
      role="link"
      aria-label={title}
      onPress={() => router.push(href)}
      cursor="pointer"
      flex={1}
      flexBasis={0}
      padding={12}
      gap={8}
      alignItems="center"
      scale={{ press: 0.98 }}
    >
      <IconBadge icon={icon} tint={tint} size={40} />
      <Text fontFamily="$body" fontSize="$3" fontWeight="600" color="$ink" textAlign="center">
        {title}
      </Text>
    </Surface>
  )
}

// shortcut: search jumps to a section by keyword; a real full-text search needs the backend.
const searchTargets: { words: string[]; href: Href }[] = [
  { words: ['thuoc', 'lieu', 'uong'], href: '/nguoi-benh/thuoc' },
  { words: ['ket qua', 'xet nghiem', 'sieu am', 'noi soi'], href: '/nguoi-benh/ho-so/ket-qua' },
  { words: ['lich', 'hen', 'kham', 'video'], href: '/nguoi-benh/ho-so/lich-hen' },
  { words: ['ghep', 'nguoi hien'], href: '/nguoi-benh/ho-so/ghep-gan' },
  { words: ['tai lieu', 'dinh duong', 'cham soc', 'huong dan'], href: '/nguoi-benh/ho-so/tai-lieu' },
  { words: ['trieu chung', 'sot', 'vang da', 'phan'], href: '/nguoi-benh/trieu-chung' },
  { words: ['cap cuu', 'khan cap', 'nguy hiem'], href: '/nguoi-benh/ho-so/khan-cap' },
]
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase()

export default function Today() {
  const pid = usePid()
  const patient = useQuery(() => api.patient(pid), [pid])
  const appts = useQuery(() => api.appointments(pid), [pid])
  const doses = useDoses(pid)
  const canReport = useCan('symptom:report')
  const canRead = useCan('record:read')
  const viewOnly = canRead && !canReport
  const [q, setQ] = useState('')
  const p = patient.data
  const next = doses.data && nextDose(doses.data.doses, doses.data.taken)
  const left = doses.data ? doses.data.doses.length - doses.data.taken.size : 0
  const paleDays = p?.stoolHistory.slice(-3).filter((s) => s.color <= 3).length ?? 0
  const upcoming = appts.data?.find((a) => (a.status === 'daXacNhan' || a.status === 'choXacNhan') && new Date(a.at).getTime() > Date.now() - 3600_000)
  // One primary per screen: a live video visit outranks the dose button.
  const joinNow = !!upcoming && canJoin(upcoming)
  const paleTone = paleDays >= 2 ? '$danger' : '$caution'
  const stool = (alert: boolean) =>
    p && (
      // shortcut: red from 2 pale days in 3, caution for 1; the department has not signed this threshold.
      <Surface padding={18} gap={10} borderWidth={alert ? 1 : undefined} borderColor={alert ? paleTone : undefined}>
        {alert ? (
          <>
            <Body strong color={paleTone}>
              {paleDays} trong 3 ngày gần nhất phân bạc màu
            </Body>
            <Caption>Màu phân 7 ngày qua</Caption>
          </>
        ) : (
          <Heading>Màu phân 7 ngày qua</Heading>
        )}
        <StoolStrip size="card" history={p.stoolHistory.slice(-7)} />
        {alert && canReport && (
          <>
            <Body small color={paleTone}>
              Ghi màu phân hôm nay để khoa xem ngay.
            </Body>
            <Btn tone="secondary" compact alignSelf="flex-start" onPress={() => router.push('/nguoi-benh/trieu-chung')}>
              Ghi màu phân hôm nay
            </Btn>
          </>
        )}
        {/* View-only relatives cannot report, so they get the next step instead. */}
        {alert && !canReport && (
          <>
            <Body small color={paleTone}>
              Báo người chăm sóc chính hoặc gọi khoa ngay.
            </Body>
            <Btn tone="secondary" compact alignSelf="flex-start" onPress={() => Linking.openURL(`tel:${contacts.department.replace(/\s/g, '')}`)}>
              Gọi khoa
            </Btn>
          </>
        )}
      </Surface>
    )
  const paleAlert = !!p && isChild(p) && paleDays > 0
  // Adults and post-transplant patients: weight is the sign to watch (fluid, nutrition).
  const weight = (p: NonNullable<typeof patient.data>) => {
    const logWeight = { label: 'Ghi cân nặng', onPress: () => router.push('/nguoi-benh/ho-so/dinh-duong') }
    if (p.growth.length < 2) return <EmptyState compact title="Chưa có lần cân nào" body="Ghi cân nặng để khoa theo dõi dinh dưỡng và tình trạng phù." action={canReport ? logWeight : undefined} />
    const delta = p.growth[p.growth.length - 1].weightKg - p.growth[p.growth.length - 2].weightKg
    return (
      <Surface padding={18} gap={10}>
        <Heading>Cân nặng gần đây</Heading>
        <TrendChart label="Cân nặng" points={p.growth.slice(-7).map((g) => ({ at: g.at, value: g.weightKg }))} digits={1} unit="kg" height={120} />
        {/* shortcut: 1 kg threshold unsigned by the department, confirm with clinicians */}
        {delta >= 1 ? (
          <Caption color="$caution">{`Tăng ${fmt.num(delta, 1)} kg so với lần cân trước. Nếu bụng to hoặc chân phù thêm, hãy ghi triệu chứng.`}</Caption>
        ) : delta <= -1 ? (
          <Caption>{`Giảm ${fmt.num(-delta, 1)} kg so với lần cân trước. Báo khoa nếu ăn kém kéo dài.`}</Caption>
        ) : null}
        {canReport && (
          <Btn tone="quiet" compact alignSelf="flex-start" onPress={logWeight.onPress}>
            {logWeight.label}
          </Btn>
        )}
      </Surface>
    )
  }
  const hit = q.trim() ? searchTargets.find((t) => t.words.some((w) => fold(q).includes(w) || w.includes(fold(q.trim())))) : undefined

  return (
    <Page>
      {/* Header: whose record this is and today's date; no greeting. */}
      <XStack alignItems="center" gap={12}>
        {p ? <Avatar name={p.name} size={52} /> : <Skeleton width={52} height={52} borderRadius={9999} />}
        <YStack flex={1}>
          <Text fontFamily="$body" fontSize="$5" lineHeight="$5" fontWeight="600" color="$ink" numberOfLines={1}>
            {p ? p.name : 'Đang tải'}
          </Text>
          <Caption fontSize="$2" lineHeight="$2">
            {p ? `${fmt.age(p.dob)}, hôm nay ${fmt.date(new Date().toISOString())}` : ' '}
          </Caption>
        </YStack>
        <IconButton icon={Bell} label="Thông báo" onPress={() => router.push('/nguoi-benh/tin-nhan')} />
      </XStack>

      {viewOnly && p && <Notice tone="info" text={`Bạn có quyền chỉ xem hồ sơ của ${who(p)}. Liên hệ người cấp quyền nếu cần ghi triệu chứng hay nhắn tin.`} />}

      {/* Pale stool is the most urgent sign for a child, so it leads the screen when present. */}
      {paleAlert && stool(true)}

      <YStack gap={8}>
        <SearchField value={q} onChangeText={setQ} placeholder="Tìm thuốc, kết quả" label="Tìm trong ứng dụng" />
        {q.trim() ? (
          hit ? (
            <Btn tone="secondary" compact alignSelf="flex-start" iconAfter={<Icon as={ChevronRight} size={16} color="$brand" />} onPress={() => (setQ(''), router.push(hit.href))}>
              Mở mục phù hợp
            </Btn>
          ) : (
            <Caption>Không thấy mục nào khớp. Thử “thuốc”, “kết quả” hoặc “lịch hẹn”.</Caption>
          )
        ) : null}
      </YStack>

      {/* 1. Next dose: the one action that repeats every day. */}
      {doses.error && <Notice text={doses.error} onClose={doses.clearError} />}
      <Surface padding={20} gap={12}>
        {doses.loading && !doses.data ? (
          <YStack gap={10}>
            <Skeleton width={120} height={14} />
            <Skeleton width={150} height={54} />
            <Skeleton width="80%" height={18} />
            <Skeleton height={44} borderRadius={12} />
          </YStack>
        ) : next ? (
          <>
            <XStack alignItems="center" gap={12}>
              <IconBadge icon={Pill} tint={next.overdue ? 'caution' : 'brand'} size={44} />
              <YStack flex={1}>
                <Caption fontSize="$2" lineHeight="$2" fontWeight="600" color={next.overdue ? '$caution' : '$inkMuted'}>
                  {next.overdue && next.overdueCount > 1 ? `${next.overdueCount} liều quá giờ` : next.overdue ? 'Quá giờ' : 'Liều tiếp theo'}
                </Caption>
                <Caption>
                  {/* "Còn 5 liều" beside "5 liều quá giờ" read as a contradiction when every pending dose is late. */}
                  {next.overdueCount === left ? 'Chưa uống' : 'Còn'}{' '}
                  <Num scale="small" fontSize="$1" color="$inkMuted">
                    {left}
                  </Num>{' '}
                  liều hôm nay
                </Caption>
              </YStack>
              <Num scale="large" tone={next.overdue ? 'caution' : undefined}>
                {next.time}
              </Num>
            </XStack>
            <YStack gap={2}>
              <Body strong>
                {next.med.name}, {next.med.dose}
              </Body>
              {next.med.note && (
                <Body small muted>
                  {next.med.note}
                </Body>
              )}
            </YStack>
            {next.overdueCount > 1 && (
              <Btn
                tone="quiet"
                compact
                height={44}
                alignSelf="flex-start"
                marginVertical={-6}
                iconAfter={<Icon as={ChevronRight} size={16} color="$brand" />}
                onPress={() => router.push('/nguoi-benh/thuoc')}
              >
                {`Xem cả ${next.overdueCount} liều quá giờ`}
              </Btn>
            )}
            {doses.canLog && (
              <Btn icon={Check} tone={joinNow ? 'secondary' : 'primary'} onPress={() => doses.toggle(next)}>
                {p && isChild(p) ? 'Đã cho bé uống' : 'Đã uống'}
              </Btn>
            )}
          </>
        ) : (
          <XStack alignItems="center" gap={12}>
            <IconBadge icon={Check} tint="stable" size={44} />
            <YStack flex={1}>
              <Heading>Đã uống đủ thuốc hôm nay</Heading>
              <Caption>Liều tiếp theo bắt đầu từ sáng mai.</Caption>
            </YStack>
          </XStack>
        )}
      </Surface>

      {/* 2. Next appointment, in the same row form as Lịch hẹn; a video visit can be joined from here. */}
      {upcoming && (
        <Surface overflow="hidden">
          <ApptRow a={upcoming} first />
        </Surface>
      )}

      {/* 3. Context being watched: stool card for children before transplant (moved to the top when pale), weight otherwise. */}
      {p ? (paleAlert ? null : isChild(p) && !p.transplantedAt ? stool(false) : weight(p)) : <Skeleton height={120} borderRadius={22} />}

      {/* 4. Shortcuts, as the reference's category grid. Triệu chứng is the centre FAB. */}
      <XStack gap={10}>
        <Category icon={FileHeart} title="Kết quả" href="/nguoi-benh/ho-so/ket-qua" />
        <Category icon={CalendarClock} title="Lịch hẹn" href="/nguoi-benh/ho-so/lich-hen" />
        <Category icon={Siren} tint="danger" title="Khẩn cấp" href="/nguoi-benh/ho-so/khan-cap" />
      </XStack>

      {/* 5. Rarely needed: behind a disclosure. */}
      {p && (
        <Disclosure label="Xem chẩn đoán">
          <Surface padding={18} gap={12}>
            <Field label="Chẩn đoán">{p.diagnosis}</Field>
          </Surface>
        </Disclosure>
      )}
    </Page>
  )
}
