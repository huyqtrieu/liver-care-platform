'use client'

import { api, can, fmt, hasPerm, type Me } from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  Checkbox,
  Disclosure,
  Field,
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
        {/* The numbers that need someone to act lead; the census line supports them. */}
        <XStack gap={16} flexWrap="wrap">
          <StatCard
            label="Báo cáo nguy hiểm chưa xử lý"
            value={s?.dangerReports}
            tone="danger"
            hint={s ? `trong ${s.openReports} báo cáo mới` : undefined}
            onPress={go('/doctor', hasPerm(me, 'symptom:review'))}
          />
          <StatCard
            label="Kết quả chờ duyệt"
            value={s?.pendingDocs}
            onPress={go('/doctor/review', hasPerm(me, 'document:approve'))}
          />
          <StatCard label="Đăng ký tư vấn ghép mới" value={s?.consultRequests} />
        </XStack>
        <Surface
          paddingVertical={12}
          paddingHorizontal={16}
          columnGap={{ default: 24, xl: 40 }}
          rowGap={12}
          flexDirection="row"
          flexWrap="wrap"
        >
          {s ? (
            <>
              <Field label="Đang theo dõi">
                {`${s.patients} bệnh nhân: ${s.peld} trẻ, ${s.patients - s.peld} người lớn`}
              </Field>
              {/* Same total as the funnel below, so the two numbers on this screen agree. */}
              <Field label="Trong quy trình ghép">{`${s.funnel.reduce((a, f) => a + f.count, 0)} bệnh nhân`}</Field>
              {/* PELD and MELD are different scales: one median each, never pooled. */}
              <Field label="PELD trung vị (trẻ)">{s.medianPeld ?? '—'}</Field>
              <Field label="MELD 3.0 trung vị (người lớn)">{s.medianMeld ?? '—'}</Field>
            </>
          ) : (
            <Skeleton width="60%" height={40} />
          )}
        </Surface>

        {/* api returns security only for admin. */}
        {s?.security && (
          <YStack gap={12}>
            <SectionHead title="Bảo mật" />
            <XStack gap={16} flexWrap="wrap">
              <StatCard
                label="Tài khoản tạm khóa"
                value={s.security.locked}
                tone="danger"
                onPress={go('/admin/staff?trang-thai=tam-khoa', can(me, 'user:read'))}
              />
              <StatCard
                label="Lời mời chưa kích hoạt"
                value={s.security.invited}
                onPress={go('/admin/staff?trang-thai=da-moi', can(me, 'user:read'))}
              />
              <StatCard
                label="Truy cập khẩn cấp chờ xem xét"
                value={s.security.breakGlassUnreviewed}
                tone="caution"
                onPress={go('/admin/audit-log?xem-xet=1', can(me, 'audit:read'))}
              />
            </XStack>
          </YStack>
        )}

        <XStack gap={16} flexDirection={{ default: 'column', lg: 'row' }}>
          <YStack gap={8} flex={{ default: 'none', lg: 1 }} width="100%" minWidth={0}>
            <SectionHead title="Báo cáo triệu chứng mỗi ngày" />
            <Surface flexGrow={1} padding={16}>
              {s ? <DailyBars data={s.reportsByDay} /> : <Skeleton height={160} />}
            </Surface>
          </YStack>

          <YStack gap={8} flex={{ default: 'none', lg: 1 }} width="100%" minWidth={0}>
            <SectionHead title="Bệnh nhân theo bước ghép gan" />
            <Surface flexGrow={1} padding={16} gap={8}>
              {s ? (
                s.funnel.map((f, i, all) => {
                  const max = Math.max(...all.map((x) => x.count), 1)
                  return (
                    <XStack key={f.title} gap={12} alignItems="center">
                      <Num width={20} scale="small" tone="muted">
                        {i + 1}
                      </Num>
                      <Body small width={{ default: 160, sm: 224 }} flexShrink={0} numberOfLines={1}>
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
            </Surface>
          </YStack>
        </XStack>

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
      <Caption>14 ngày gần nhất, tổng {total} báo cáo</Caption>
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
      <SectionHead title="Xuất danh sách bệnh nhân" />
      <Surface padding={16} gap={12}>
        <XStack gap={12} alignItems="flex-end" flexWrap="wrap">
          <YStack flex={1} minWidth={240} maxWidth={560}>
            <TextField
              label="Mục đích xuất"
              value={reason}
              onChangeText={setReason}
              placeholder="Ví dụ: giao ban khoa ngày 16/12"
            />
          </YStack>
          <Btn onPress={exportCsv} disabled={busy || reason.trim().length < 5}>
            {busy ? 'Đang xuất…' : 'Xuất CSV'}
          </Btn>
        </XStack>
        <Caption>Mục đích được ghi vào nhật ký truy cập cùng các cột đã chọn</Caption>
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
      </Surface>
    </YStack>
  )
}
