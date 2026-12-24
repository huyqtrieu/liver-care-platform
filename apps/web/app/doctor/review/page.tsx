'use client'

import { api, docKindLabel, fmt } from '@liver-care/core'
import {
  Avatar,
  Btn,
  Caption,
  EmptyState,
  Icon,
  Notice,
  Num,
  Pill,
  SkeletonList,
  Surface,
  TabBar,
  useOptimistic,
  useQuery,
} from '@liver-care/ui'
import { ChevronRight } from 'lucide-react-native'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { Intake } from '@/components/intake/Intake'
import { RealDocuments } from '@/components/record/RealDocuments'
import { PageHead, Shell } from '@/components/Shell'
import { REAL_AUTH } from '@/lib/mode'

type Tab = 'can-duyet' | 'dang-doc'

export default function Page() {
  // useSearchParams needs a Suspense boundary in the app router.
  return (
    <Suspense>
      <Inbox />
    </Suspense>
  )
}

function Inbox() {
  const search = useSearchParams()
  const q = useQuery(() => api.reviewQueue())
  const [tab, setTab] = useState<Tab>('can-duyet')
  const [upload, setUpload] = useState(false)
  const [notice, setNotice] = useState(() => {
    const n = search.get('da-luu')
    if (n !== null) return Number(n) ? `Đã lưu ${n} chỉ số vào hồ sơ` : 'Đã lưu vào hồ sơ'
    return search.get('da-xu-ly') ? 'Đã yêu cầu gửi lại.' : undefined
  })
  // The review page already rejected it; hide the row now so a stale list never shows it again.
  const opt = useOptimistic(q.data, q.setData)
  const handled = search.get('da-xu-ly')
  useEffect(() => {
    if (handled && q.data?.some((d) => d.id === handled))
      opt.run(
        q.data.filter((d) => d.id !== handled),
        async () => {},
      )
  }, [handled, q.data]) // eslint-disable-line react-hooks/exhaustive-deps

  const rows = q.data ?? []
  const reading = rows.filter((d) => d.ai === 'reading')
  const toReview = rows.filter((d) => d.ai === 'extracted')
  const shown = tab === 'can-duyet' ? toReview : reading

  // Poll while the AI is still reading something.
  useEffect(() => {
    if (!reading.length) return
    const t = setTimeout(q.reload, 1500)
    return () => clearTimeout(t)
  }, [q.data]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Shell>
      <PageHead
        title="Tài liệu chờ duyệt"
        action={
          <Btn tone="secondary" size="sm" aria-expanded={upload} onPress={() => setUpload(!upload)}>
            Tải tài liệu
          </Btn>
        }
      />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={32} gap={12} maxWidth={1280}>
        {notice && <Notice tone="info" text={notice} onClose={() => setNotice(undefined)} />}
        {upload && (REAL_AUTH ? <RealDocuments /> : <Intake onUploaded={() => q.reload()} />)}
        <TabBar
          tabs={[
            { value: 'can-duyet', label: 'Cần duyệt', count: toReview.length },
            { value: 'dang-doc', label: 'Đang đọc', count: reading.length },
          ]}
          value={tab}
          onChange={setTab}
        />
        {q.error && !q.data ? (
          <Notice text={q.error} onRetry={q.reload} />
        ) : q.loading && !q.data ? (
          <Surface>
            <SkeletonList rows={5} label="Đang tải tài liệu chờ duyệt" />
          </Surface>
        ) : !shown.length ? (
          <Surface>
            <EmptyState
              title={tab === 'can-duyet' ? 'Không còn tài liệu chờ duyệt' : 'Không có tài liệu đang đọc'}
              body="Tài liệu người bệnh, người nhà hoặc khoa tải lên sẽ vào đây sau khi AI đọc xong."
            />
          </Surface>
        ) : (
          <Surface overflow="hidden">
            {shown.map((d, i) => (
              <Link key={d.id} href={`/doctor/review/${d.id}`} style={{ textDecoration: 'none' }}>
                <XStack
                  minHeight={52}
                  paddingHorizontal={16}
                  paddingVertical={6}
                  gap={12}
                  alignItems="center"
                  borderTopWidth={i ? 1 : 0}
                  borderColor="$line"
                  backgroundColor={{ default: 'transparent', hover: '$paper' }}
                >
                  <Avatar name={d.patient.name} size={28} />
                  {/* On phones the document sits under its patient, so neither is cut to a few letters. */}
                  <YStack
                    flex={1}
                    minWidth={0}
                    gap={{ default: 4, md: 12 }}
                    flexDirection={{ default: 'column', md: 'row' }}
                  >
                    <YStack width={{ default: '100%', md: 160, xl: 220 }} minWidth={0}>
                      <Text
                        fontFamily="$body"
                        fontSize="$2"
                        lineHeight="$2"
                        fontWeight="600"
                        color="$ink"
                        numberOfLines={1}
                      >
                        {d.patient.name}
                      </Text>
                      <Caption numberOfLines={1}>
                        {fmt.age(d.patient.dob)} · {d.patient.code}
                      </Caption>
                    </YStack>
                    <YStack flex={{ default: 'none', md: 1 }} minWidth={0}>
                      <Text fontFamily="$body" fontSize="$2" lineHeight="$2" color="$ink" numberOfLines={1}>
                        {d.title}
                      </Text>
                      <Caption numberOfLines={1}>
                        {docKindLabel[d.kind]}
                        {d.sheetDate ? (
                          <>
                            {' · '}
                            {fmt.date(d.sheetDate)}
                          </>
                        ) : null}
                      </Caption>
                    </YStack>
                  </YStack>
                  <Num
                    scale="small"
                    width={64}
                    textAlign="right"
                    color="$inkMuted"
                    display={{ default: 'none', md: 'flex' }}
                  >
                    {`${d.pages} trang`}
                  </Num>
                  <XStack
                    width={{ default: 'auto', md: 120, xl: 200 }}
                    gap={6}
                    justifyContent="flex-end"
                    flexWrap="wrap"
                  >
                    {d.ai === 'extracted' && d.check.blocked ? (
                      <Pill tint="danger">Sai người</Pill>
                    ) : d.ai === 'extracted' && d.check.needsTick ? (
                      <Pill tint="caution">Cần đối chiếu</Pill>
                    ) : null}
                    {d.reader === 'demo' && <Pill>Số liệu mẫu</Pill>}
                    {d.reader === 'manual' && <Pill>Nhập tay</Pill>}
                  </XStack>
                  <Icon as={ChevronRight} size={18} color="$inkSubtle" />
                </XStack>
              </Link>
            ))}
          </Surface>
        )}
      </YStack>
    </Shell>
  )
}
