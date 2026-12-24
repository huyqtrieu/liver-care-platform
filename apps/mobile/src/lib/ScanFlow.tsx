import { api, type DocKind, docKindLabel, ForbiddenError, fmt } from '@liver-care/core'
import {
  Avatar,
  Body,
  Btn,
  Caption,
  Chip,
  EmptyState,
  Heading,
  Icon,
  IconButton,
  Notice,
  Pill,
  Skeleton,
  Surface,
  TextField,
  useQuery,
} from '@liver-care/ui'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { Camera, FileText, ImageIcon, Plus, X } from 'lucide-react-native'
import { type ReactNode, useState } from 'react'
import { Linking, Modal, Platform } from 'react-native'
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context'
import { ScrollView, Text, XStack, YStack } from 'tamagui'
import { Page } from './Page'
import { CameraDeniedError, type PageShot, pickPages, takePage } from './pickPhotos'
import { ScreenHeader } from './ScreenHeader'
import { useStaffLocked } from './StaffLock'
import { useCan } from './session'
import { tap } from './tap'
import { who } from './who'

const kinds = Object.keys(docKindLabel) as DocKind[]
const MAX_PAGES = 20
/** Short side below this is usually too small to read the fine print on a lab sheet. */
const SMALL_PX = 1000

/**
 * Seed pages are web-relative SVGs (apps/web/public/demo-docs); the web dev server serves them.
 * shortcut: a phone on the LAN needs EXPO_PUBLIC_WEB_ORIGIN set to the computer's address; real pages come from storage.
 */
const WEB_ORIGIN = process.env.EXPO_PUBLIC_WEB_ORIGIN ?? (__DEV__ ? 'http://localhost:3100' : undefined)
const pageSrc = (uri?: string) =>
  uri?.startsWith('/demo-docs') ? (WEB_ORIGIN ? `${WEB_ORIGIN}${uri}` : undefined) : uri
/** Whether this page can be shown on the phone; review needs the original in view. */
export const viewable = (uri?: string) => !!pageSrc(uri)

/** One page thumbnail, 88×120: number badge, optional warning Pill; tap opens the full-screen viewer. */
export function PageThumb({ uri, n, note, onPress }: { uri: string; n: number; note?: string; onPress: () => void }) {
  return (
    <YStack
      {...tap(onPress)}
      aria-label={`Xem trang ${n}${note ? `, ${note}` : ''}`}
      position="relative"
      width={88}
      height={120}
      borderRadius={12}
      overflow="hidden"
      backgroundColor="$surfaceMuted"
      borderWidth={1}
      borderColor="$line"
      alignItems="center"
      justifyContent="center"
      opacity={{ press: 0.7 }}
      flexShrink={0}
    >
      {viewable(uri) ? (
        <Image source={{ uri: pageSrc(uri) }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
      ) : (
        <Icon as={FileText} size={28} color="$inkMuted" />
      )}
      <YStack
        position="absolute"
        top={6}
        left={6}
        minWidth={22}
        minHeight={22}
        borderRadius={9999}
        backgroundColor="$surface"
        alignItems="center"
        justifyContent="center"
        paddingHorizontal={4}
      >
        <Text
          fontFamily="$body"
          fontSize={12}
          lineHeight="16px"
          fontWeight="600"
          color="$ink"
          fontVariant={['tabular-nums']}
        >
          {n}
        </Text>
      </YStack>
      {note ? (
        <YStack position="absolute" bottom={6} left={6}>
          <Pill tint="caution">{note}</Pill>
        </YStack>
      ) : null}
    </YStack>
  )
}

/** Full-screen page viewer; actions (retake, reorder, approve flow…) come in as children. */
export function PageViewer({
  uri,
  label,
  onClose,
  children,
}: {
  uri?: string
  label: string
  onClose: () => void
  children?: ReactNode
}) {
  const { bottom } = useSafeAreaInsets()
  const locked = useStaffLocked()
  const [failed, setFailed] = useState<string>()
  // The modal covers the whole window, so it needs the window's inset even where a banner already used the screen's.
  const top = initialWindowMetrics?.insets.top ?? 0
  return (
    <Modal visible={!locked} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      {/* Web: the Modal portal sits outside TamaguiProvider's font scope, so it re-declares it. */}
      <YStack
        className="font_body"
        flex={1}
        backgroundColor="$paper"
        paddingTop={top + 8}
        paddingBottom={bottom + 12}
        paddingHorizontal={16}
        gap={12}
      >
        <XStack alignItems="center" justifyContent="space-between" gap={12}>
          <Heading>{label}</Heading>
          <IconButton icon={X} label="Đóng" onPress={onClose} />
        </XStack>
        <YStack
          flex={1}
          borderRadius={16}
          overflow="hidden"
          backgroundColor="$surface"
          alignItems="center"
          justifyContent="center"
          gap={8}
        >
          {uri && failed === uri ? (
            <Caption>Không mở được ảnh. Đóng rồi mở lại.</Caption>
          ) : viewable(uri) ? (
            <Image
              source={{ uri: pageSrc(uri) }}
              style={{ width: '100%', height: '100%' }}
              contentFit="contain"
              // Never on disk: a result sheet is patient data.
              cachePolicy="memory"
              onError={() => setFailed(uri)}
              accessibilityLabel={label}
            />
          ) : (
            <>
              <Icon as={FileText} size={48} color="$inkMuted" />
              <Caption>Trang mẫu, chỉ xem được trên máy tính.</Caption>
            </>
          )}
        </YStack>
        {children}
      </YStack>
    </Modal>
  )
}

/**
 * Photograph a result sheet page by page and send it for review (spec §10.1).
 * Patient side: own record. Staff side (`staff`): a patient in their list, with the patient bar as a wrong-record guard.
 * The API stamps the uploader and decides `reader: 'manual'` when AI-reading consent is missing.
 */
export function ScanFlow({
  patientId,
  staff,
  initialKind,
}: {
  patientId: string
  staff?: boolean
  initialKind?: string
}) {
  // UX gate for deep links; api.uploadDocument's guard('document:upload') is the real check.
  const canUpload = useCan('document:upload')
  const q = useQuery(() => api.patient(patientId), [patientId])
  const consent = useQuery(() => api.consentGranted(patientId, 'aiReading'), [patientId])
  const [pages, setPages] = useState<PageShot[]>([])
  const [kind, setKind] = useState<DocKind>(
    kinds.includes(initialKind as DocKind) ? (initialKind as DocKind) : 'xetNghiem',
  )
  // Empty by default: a "today" default filed old sheets on the wrong day.
  const [date, setDate] = useState('')
  const [open, setOpen] = useState<{ i: number; loop?: boolean }>()
  const [denied, setDenied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ text: string; retry: boolean }>()
  const p = q.data
  const at = fmt.parseDay(date)
  const dateError = date.trim() && !at ? 'Nhập đủ ngày, tháng, năm (ví dụ 05/12/2026), không sau hôm nay.' : undefined
  const full = pages.length >= MAX_PAGES

  /** Camera shot; with `replace` it retakes that page. Each new shot opens the viewer with "next page / done". */
  const shoot = async (replace?: number) => {
    // The viewer stays open under the camera: iOS drops a camera presented while the viewer is still closing.
    try {
      const [shot] = await takePage()
      setDenied(false)
      if (!shot) return
      if (replace !== undefined) {
        setPages(pages.map((x, k) => (k === replace ? shot : x)))
        setOpen({ i: replace })
      } else {
        setPages([...pages, shot])
        setOpen({ i: pages.length, loop: true })
      }
    } catch (e) {
      setOpen(undefined)
      if (e instanceof CameraDeniedError) setDenied(true)
      else setError({ text: 'Không mở được camera. Thử chọn ảnh từ thư viện.', retry: false })
    }
  }
  const pick = async () => setPages([...pages, ...(await pickPages(MAX_PAGES - pages.length))])
  const move = (i: number, d: -1 | 1) => {
    const next = [...pages]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    setPages(next)
    setOpen({ i: i + d })
  }
  const remove = (i: number) => {
    setPages(pages.filter((_, k) => k !== i))
    setOpen(undefined)
  }

  const submit = async () => {
    if (!pages.length || dateError) return
    setBusy(true)
    setError(undefined)
    try {
      // Mobile never calls the web AI route (other origin, separate mock DB); the mock reader runs in the API.
      // `at` is required; with no typed date it is the send time, and the sheet date stays unset for staff to fill.
      await api.uploadDocument({
        patientId,
        kind,
        title: docKindLabel[kind],
        at: at ?? new Date().toISOString(),
        pages: pages.length,
        pageList: pages,
        source: 'camera',
      })
      // Replace, not back: opened from a link or notification, back would skip the list that shows the new row.
      router.replace(staff ? `/staff/patients/${patientId}` : `/patient/record/results?da-gui=${pages.length}`)
    } catch (e) {
      // A permission error will not pass on retry; anything else might.
      setError(
        e instanceof ForbiddenError
          ? { text: e.message, retry: false }
          : { text: 'Gửi lỗi. Ảnh vẫn còn, bấm gửi lại.', retry: true },
      )
      setBusy(false)
    }
  }

  const shown = open && pages[open.i]
  if (!canUpload)
    return (
      <Page>
        <ScreenHeader back={staff ? 'hồ sơ' : 'Kết quả'} title="Chụp kết quả" />
        <EmptyState
          title="Bạn chỉ có quyền xem kết quả"
          body="Nhờ người chăm sóc chính gửi kết quả, hoặc mang phiếu đến khoa."
        />
      </Page>
    )
  return (
    <Page
      footer={
        pages.length ? (
          <YStack paddingHorizontal={16} paddingVertical={8}>
            <Btn disabled={busy || !!dateError} onPress={submit}>
              {busy ? 'Đang gửi…' : `Gửi ${pages.length} trang cho khoa`}
            </Btn>
          </YStack>
        ) : undefined
      }
    >
      <ScreenHeader
        back={staff ? 'hồ sơ' : 'Kết quả'}
        title="Chụp kết quả"
        description={p ? `Kết quả của ${staff ? p.name : who(p)}. Nhân viên y tế duyệt trước khi lưu.` : 'Đang tải'}
      />
      {q.error && <Notice text={q.error} onRetry={q.reload} />}

      {staff &&
        (p ? (
          <Surface padding={12}>
            <XStack gap={12} alignItems="center">
              <Avatar name={p.name} size={40} />
              <YStack flex={1} minWidth={0}>
                <Body strong numberOfLines={1}>
                  {p.name}
                </Body>
                <Caption>
                  {p.code}, {fmt.age(p.dob)}
                </Caption>
              </YStack>
            </XStack>
          </Surface>
        ) : (
          <Skeleton height={64} borderRadius={16} />
        ))}

      {denied && (
        <Notice
          tone="caution"
          text="Chưa cho phép dùng camera. Mở Cài đặt hoặc chọn ảnh từ thư viện."
          action={Platform.OS === 'web' ? undefined : { label: 'Mở Cài đặt', onPress: () => Linking.openSettings() }}
        />
      )}
      {error && (
        <Notice text={error.text} onRetry={error.retry ? submit : undefined} onClose={() => setError(undefined)} />
      )}

      {pages.length === 0 ? (
        <Surface padding={16} gap={12}>
          <EmptyState
            icon={Camera}
            title="Chụp phiếu kết quả"
            body="Chụp từng trang: thẳng, đủ sáng, thấy rõ họ tên, ngày sinh, ngày lấy mẫu"
          />
          <Btn icon={Camera} onPress={() => shoot()}>
            Chụp trang
          </Btn>
          <Btn tone="secondary" icon={ImageIcon} onPress={pick}>
            Chọn từ thư viện
          </Btn>
        </Surface>
      ) : (
        <YStack gap={12}>
          <Heading>Các trang</Heading>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {pages.map((pg, i) => (
              <PageThumb
                key={`${pg.uri}-${i}`}
                uri={pg.uri}
                n={i + 1}
                note={Math.min(pg.width, pg.height) < SMALL_PX ? 'Ảnh nhỏ' : undefined}
                onPress={() => setOpen({ i })}
              />
            ))}
          </ScrollView>
          <XStack gap={8} flexWrap="wrap">
            <Btn tone="secondary" icon={Plus} disabled={full} onPress={() => shoot()}>
              Chụp thêm trang
            </Btn>
            <Btn tone="quiet" icon={ImageIcon} disabled={full} onPress={pick}>
              Chọn từ thư viện
            </Btn>
          </XStack>
          {full && <Caption>{`Tối đa ${MAX_PAGES} trang mỗi lần gửi.`}</Caption>}
        </YStack>
      )}

      {consent.data !== undefined && (
        <Body small muted>
          {consent.data ? 'AI hỗ trợ đọc kết quả: đã đồng ý' : 'AI không đọc: khoa sẽ nhập tay'}
        </Body>
      )}

      <YStack gap={8}>
        <Heading>Loại kết quả</Heading>
        <XStack flexWrap="wrap" gap={8}>
          {kinds.map((k) => (
            <Chip key={k} role="radio" selected={kind === k} onPress={() => setKind(k)}>
              {docKindLabel[k]}
            </Chip>
          ))}
        </XStack>
      </YStack>

      <YStack gap={8}>
        <TextField
          label="Ngày làm (không bắt buộc)"
          value={date}
          onChangeText={(v) => setDate(fmt.typeDay(v))}
          inputMode="numeric"
          placeholder="ngày/tháng/năm"
          error={dateError}
          width={220}
        />
        <Caption>Nhân viên y tế đối chiếu ngày trên phiếu.</Caption>
      </YStack>

      {open && shown && (
        <PageViewer uri={shown.uri} label={`Trang ${open.i + 1}/${pages.length}`} onClose={() => setOpen(undefined)}>
          {open.loop && (
            <XStack gap={8}>
              <Btn flex={1} icon={Camera} disabled={full} onPress={() => shoot()}>
                Chụp trang tiếp
              </Btn>
              <Btn flex={1} tone="secondary" onPress={() => setOpen(undefined)}>
                Xong
              </Btn>
            </XStack>
          )}
          <XStack gap={8} flexWrap="wrap">
            <Btn tone="quiet" onPress={() => shoot(open.i)}>
              Chụp lại
            </Btn>
            <Btn tone="quiet" disabled={open.i === 0} onPress={() => move(open.i, -1)}>
              Lên
            </Btn>
            <Btn tone="quiet" disabled={open.i === pages.length - 1} onPress={() => move(open.i, 1)}>
              Xuống
            </Btn>
            {/* Destructive but quiet: the filled button stays for the safe next step. */}
            <Btn tone="quiet" color="$danger" marginLeft="auto" onPress={() => remove(open.i)}>
              Xóa trang
            </Btn>
          </XStack>
        </PageViewer>
      )}
    </Page>
  )
}
