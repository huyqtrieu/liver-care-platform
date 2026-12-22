'use client'

import { api, can, fmt, hasPerm, type Me } from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  Checkbox,
  Disclosure,
  Notice,
  Num,
  SectionHead,
  Skeleton,
  StatCard,
  Surface,
  TextField,
  useMe,
  useQuery,
} from '@liver-care/ui'
import {
  AlertTriangle,
  BarChart3,
  ClipboardCheck,
  Download,
  Gauge,
  HeartHandshake,
  ListChecks,
  Lock,
  MailPlus,
  ShieldAlert,
  Users,
} from 'lucide-react-native'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { PageHead, Shell } from '@/components/Shell'

export default function AdminOverview() {
  const q = useQuery(() => api.adminStats())
  const s = q.data
  const router = useRouter()
  const me = useMe()
  // A card links only where its reader may go: admin must never be routed into clinical pages.
  const go = (href: string, ok: boolean) => (ok ? () => router.push(href) : undefined)

  return (
    <Shell>
      <PageHead title="Tổng quan khoa" description={`Số liệu đến ${fmt.date(new Date().toISOString())}`} />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={32} gap={20} maxWidth={1680}>
        {/* The numbers that need someone to act lead; the census row supports them. */}
        <XStack gap={16} flexWrap="wrap">
          <StatCard
            label="Báo cáo nguy hiểm chưa xử lý"
            value={s?.dangerReports}
            icon={AlertTriangle}
            tint="danger"
            hint={s ? `trong ${s.openReports} báo cáo mới` : undefined}
            onPress={go('/doctor', hasPerm(me, 'symptom:review'))}
          />
          <StatCard
            label="Kết quả chờ duyệt"
            value={s?.pendingDocs}
            icon={ClipboardCheck}
            tint="orange"
            hint="cần bác sĩ hoặc điều dưỡng duyệt"
            onPress={go('/doctor/review', hasPerm(me, 'document:approve'))}
          />
        </XStack>
        <XStack gap={16} flexWrap="wrap">
          <StatCard
            label="Bệnh nhân đang theo dõi"
            value={s?.patients}
            icon={Users}
            tint="brand"
            hint={s ? `${s.peld} trẻ (PELD) · ${s.patients - s.peld} người lớn (MELD)` : undefined}
          />
          {/* Same total as the funnel below, so the two numbers on this screen agree. */}
          <StatCard
            label="Đang trong quy trình ghép"
            value={s?.funnel.reduce((a, f) => a + f.count, 0)}
            icon={ListChecks}
            tint="mint"
            hint={s ? `trong ${s.patients} bệnh nhân` : undefined}
          />
          <StatCard label="Đăng ký tư vấn ghép mới" value={s?.consultRequests} icon={HeartHandshake} tint="pink" />
          {/* PELD and MELD are different scales: one median each, never pooled. */}
          <StatCard
            label="PELD trung vị"
            value={s ? (s.medianPeld ?? '—') : undefined}
            icon={Gauge}
            tint="sky"
            hint={s ? `${s.peld} trẻ` : undefined}
          />
          <StatCard
            label="MELD 3.0 trung vị"
            value={s ? (s.medianMeld ?? '—') : undefined}
            icon={Gauge}
            tint="sky"
            hint={s ? `${s.patients - s.peld} người lớn` : undefined}
          />
        </XStack>

        {/* api returns security only for admin. */}
        {s?.security && (
          <YStack gap={12}>
            <SectionHead title="Bảo mật" icon={ShieldAlert} tint="neutral" />
            <XStack gap={16} flexWrap="wrap">
              <StatCard
                label="Tài khoản tạm khóa"
                value={s.security.locked}
                icon={Lock}
                tint="danger"
                onPress={go('/admin/staff?trang-thai=tam-khoa', can(me, 'user:read'))}
              />
              <StatCard
                label="Lời mời chưa kích hoạt"
                value={s.security.invited}
                icon={MailPlus}
                tint="neutral"
                onPress={go('/admin/staff?trang-thai=da-moi', can(me, 'user:read'))}
              />
              <StatCard
                label="Truy cập khẩn cấp chờ xem xét"
                value={s.security.breakGlassUnreviewed}
                icon={ShieldAlert}
                tint={s.security.breakGlassUnreviewed > 0 ? 'caution' : 'neutral'}
                onPress={go('/admin/audit-log?xem-xet=1', can(me, 'audit:read'))}
              />
            </XStack>
          </YStack>
        )}

        <YStack gap={12}>
          <SectionHead title="Báo cáo triệu chứng mỗi ngày" icon={BarChart3} tint="sky" />
          <Surface padding={24}>{s ? <DailyBars data={s.reportsByDay} /> : <Skeleton height={160} />}</Surface>
        </YStack>

        <YStack gap={12}>
          <SectionHead title="Bệnh nhân theo bước ghép gan" icon={ListChecks} tint="brand" />
          <Surface padding={24} gap={10}>
            {s ? (
              s.funnel.map((f, i, all) => {
                const max = Math.max(...all.map((x) => x.count), 1)
                return (
                  <XStack key={f.title} gap={12} alignItems="center">
                    <Num width={20} scale="small" tone="muted">
                      {i + 1}
                    </Num>
                    <Body small width={240} flexShrink={0} numberOfLines={1}>
                      {f.title}
                    </Body>
                    <Num
                      width={32}
                      textAlign="right"
                      scale="small"
                      tone={f.count ? undefined : 'muted'}
                      fontWeight={f.count === max ? '600' : '400'}
                    >
                      {f.count}
                    </Num>
                    <XStack flex={1} alignItems="center">
                      {/* Accent only on the busiest step: that is where the queue backs up. */}
                      <YStack
                        height={10}
                        borderRadius={4}
                        backgroundColor={f.count === max ? '$brand' : '$brandTint'}
                        width={`${(f.count / max) * 100}%`}
                        minWidth={f.count ? 4 : 0}
                      />
                    </XStack>
                  </XStack>
                )
              })
            ) : (
              <Skeleton height={120} />
            )}
            <Caption>Số bệnh nhân đang ở mỗi bước, tính theo bước đang làm.</Caption>
          </Surface>
        </YStack>

        {me && can(me, 'report:export') ? (
          <ExportPanel me={me} />
        ) : (
          <Caption>Chỉ trưởng khoa xuất được danh sách có tên người bệnh.</Caption>
        )}
      </YStack>
    </Shell>
  )
}

function DailyBars({ data }: { data: { day: string; count: number }[] }) {
  const max = Math.max(...data.map((d) => d.count), 1)
  const total = data.reduce((a, d) => a + d.count, 0)
  return (
    <YStack gap={8}>
      <Caption>
        14 ngày gần nhất, tổng <Num scale="small">{total}</Num> báo cáo
      </Caption>
      <XStack
        height={160}
        alignItems="flex-end"
        gap={6}
        role="img"
        aria-label={`Báo cáo mỗi ngày: ${data.map((d) => `${fmt.date(d.day)} ${d.count}`).join(', ')}`}
      >
        {data.map((d, i) => (
          <YStack key={d.day} flex={1} alignItems="center" gap={4} justifyContent="flex-end" height="100%">
            <Num scale="small" tone="muted">
              {d.count}
            </Num>
            <YStack
              width="100%"
              height={(d.count / max) * 120}
              borderRadius={8}
              backgroundColor={i === data.length - 1 ? '$brand' : '$brandTint'}
            />
          </YStack>
        ))}
      </XStack>
      <XStack gap={6}>
        {data.map((d, i) => (
          <Num key={d.day} flex={1} textAlign="center" scale="small" fontSize="$1" tone="muted">
            {i % 2 === 1 || i === data.length - 1 ? fmt.date(d.day).slice(0, 5) : ''}
          </Num>
        ))}
      </XStack>
    </YStack>
  )
}

/** Basic export first; column choices only for those who open the advanced options. */
function ExportPanel({ me }: { me: Me }) {
  const [cols, setCols] = useState({ labs: false, transplant: false, caregiver: false })
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function exportCsv() {
    setBusy(true)
    setError(undefined)
    const head = ['Mã hồ sơ', 'Họ tên', 'Ngày sinh', 'Chẩn đoán', 'Loại điểm', 'Điểm']
    if (cols.labs) head.push('Bilirubin (µmol/L)', 'Albumin (g/L)', 'INR')
    if (cols.transplant) head.push('Bước ghép hiện tại')
    if (cols.caregiver) head.push('Người liên hệ', 'Quan hệ', 'Số điện thoại')
    try {
      // The api logs report.export with the purpose and the columns.
      const rows = await api.exportPatients(reason, head)
      const last = (p: (typeof rows)[number], k: 'bilirubin' | 'albumin' | 'inr') => p.labs[k]?.at(-1)?.value ?? ''
      const body = rows.map((p) => {
        const r: (string | number)[] = [
          p.code,
          p.name,
          fmt.date(p.dob),
          p.diagnosis,
          p.score?.kind ?? '',
          p.score?.value ?? '',
        ]
        if (cols.labs) r.push(last(p, 'bilirubin'), last(p, 'albumin'), last(p, 'inr'))
        if (cols.transplant) r.push(p.transplant.find((x) => x.status === 'active')?.title ?? '')
        if (cols.caregiver) r.push(p.caregiver.name, p.caregiver.relation, p.caregiver.phone)
        return r
      })
      const csv = [head, ...body].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
      // BOM so Excel opens Vietnamese text as UTF-8.
      const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
      // Me has no username; the id still ties the file to the person who exported it.
      const a = Object.assign(document.createElement('a'), {
        href: url,
        download: `patients-${fmt.todayKey()}-${me.id}.csv`,
      })
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const option = (key: keyof typeof cols, label: string) => (
    <Checkbox key={key} checked={cols[key]} onChange={(v) => setCols({ ...cols, [key]: v })} label={label} />
  )

  return (
    <YStack gap={12}>
      <SectionHead title="Xuất báo cáo" icon={Download} tint="mint" />
      <Surface padding={24} gap={16}>
        <Body muted maxWidth={560}>
          Danh sách bệnh nhân kèm điểm PELD/MELD hiện tại, dạng CSV mở được bằng Excel. Dùng cho giao ban khoa và báo
          cáo chất lượng.
        </Body>
        <YStack maxWidth={560}>
          <TextField
            label="Mục đích xuất"
            value={reason}
            onChangeText={setReason}
            placeholder="Ví dụ: giao ban khoa ngày 16/12"
            hint="Ghi vào nhật ký truy cập cùng các cột đã chọn."
          />
        </YStack>
        <Disclosure label="Tùy chọn nâng cao">
          <YStack gap={8} paddingBottom={8}>
            {option('labs', 'Thêm xét nghiệm gần nhất (bilirubin, albumin, INR)')}
            {option('transplant', 'Thêm bước ghép gan hiện tại')}
            {option('caregiver', 'Thêm người liên hệ (tên, quan hệ, số điện thoại)')}
            {cols.caregiver && (
              <Caption color="$caution">
                File sẽ chứa số điện thoại của người bệnh hoặc người nhà. Chỉ chia sẻ trong khoa.
              </Caption>
            )}
          </YStack>
        </Disclosure>
        {error && <Notice text={error} onRetry={exportCsv} onClose={() => setError(undefined)} />}
        <Btn alignSelf="flex-start" onPress={exportCsv} disabled={busy || reason.trim().length < 5}>
          {busy ? 'Đang xuất…' : 'Xuất CSV'}
        </Btn>
      </Surface>
    </YStack>
  )
}
