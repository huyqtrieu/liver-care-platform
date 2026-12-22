import {
  api,
  appetiteLabel,
  contacts,
  fmt,
  type GrowthEntry,
  type StoolColor,
  type SymptomKey,
  symptomLabel,
  triage,
  type UrineAmount,
  urineLabel,
} from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  Chip,
  EmptyState,
  Heading,
  Icon,
  Notice,
  parseDecimal,
  Segmented,
  SeverityTag,
  Skeleton,
  StoolCardPicker,
  Surface,
  TextField,
  Title,
  useQuery,
} from '@liver-care/ui'
import { router } from 'expo-router'
import { Check } from 'lucide-react-native'
import { useState } from 'react'
import { Linking } from 'react-native'
import { XStack, YStack } from 'tamagui'
import { Page } from '@/lib/Page'
import { pickPhotos } from '@/lib/pickPhotos'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { useCan, usePid } from '@/lib/session'
import { isChild, isSelf, who, whoTitle } from '@/lib/who'

// Urine amount has its own control, so the plain "tiểu ít" chip is not repeated.
const symptoms = (Object.keys(symptomLabel) as SymptomKey[]).filter((k) => k !== 'nuocTieuIt')
// Signs that send the patient to hospital in triage; their chips read red.
const dangerKeys: SymptomKey[] = ['xuatHuyet', 'lomo', 'luLan', 'khoTho', 'quenThuoc', 'phanBac']
// Only relevant after a transplant.
const postTransplantKeys: SymptomKey[] = ['vetMo', 'tieuChay', 'quenThuoc']
const urineOptions = (Object.keys(urineLabel) as UrineAmount[]).map((value) => ({ value, label: urineLabel[value] }))
const appetiteOptions = (Object.keys(appetiteLabel) as NonNullable<GrowthEntry['appetite']>[]).map((value) => ({
  value,
  label: appetiteLabel[value],
}))

type Sent = { at: string; state: 'sending' | 'sent' | 'failed' }

export default function SymptomReport() {
  const pid = usePid()
  // UX gate for deep links (the FAB is hidden for view-only); api.submitReport's guard is the real check.
  const canReport = useCan('symptom:report')
  const pq = useQuery(() => api.patient(pid), [pid])
  const p = pq.data
  const [stool, setStool] = useState<StoolColor>()
  const [picked, setPicked] = useState<SymptomKey[]>([])
  const [noSymptoms, setNoSymptoms] = useState(false)
  const [urine, setUrine] = useState<UrineAmount>()
  const [temp, setTemp] = useState('')
  const [weight, setWeight] = useState('')
  // Unset until picked, so a report never claims "ăn tốt" nobody chose.
  const [appetite, setAppetite] = useState<GrowthEntry['appetite']>()
  const [note, setNote] = useState('')
  const [photos, setPhotos] = useState(0)
  const [sent, setSent] = useState<Sent>()

  const temperature = parseDecimal(temp)
  const tempError =
    temp.trim() && !(temperature !== undefined && temperature >= 34 && temperature <= 43)
      ? 'Nhập nhiệt độ từ 34 đến 43 °C, ví dụ 38,5.'
      : undefined
  const weightKg = parseDecimal(weight)
  const weightError =
    weight.trim() && !(weightKg !== undefined && weightKg > 1 && weightKg < 250)
      ? `Nhập cân nặng bằng kg, ví dụ ${fmt.num(p?.weightKg ?? 60, 1)}.`
      : undefined
  // FR-201 (same rule as the contract): a report needs a sign or "no symptoms"; note, photos, weight and appetite
  // only travel with one. A note-only report would be rejected by the server and never reach the department.
  const hasContent = noSymptoms || stool !== undefined || picked.length > 0 || urine !== undefined
  const extrasOnly =
    !hasContent && (note.trim().length > 0 || photos > 0 || weightKg !== undefined || appetite !== undefined)
  const input = {
    symptoms: noSymptoms ? [] : picked,
    temperature: noSymptoms ? undefined : picked.includes('sot') ? temperature : undefined,
    stoolColor: noSymptoms ? undefined : stool,
    urine: noSymptoms ? undefined : urine,
    noSymptoms: noSymptoms || undefined,
  }

  const toggle = (k: SymptomKey) => {
    setNoSymptoms(false)
    setPicked((xs) => (xs.includes(k) ? xs.filter((x) => x !== k) : [...xs, k]))
  }

  const chooseNoSymptoms = () => {
    if (!noSymptoms) {
      setPicked([])
      setUrine(undefined)
      setStool(undefined)
      setTemp('')
      setAppetite(undefined)
    }
    setNoSymptoms(!noSymptoms)
  }

  // Optimistic: the result shows at once; the upload finishes in the background.
  const submit = async () => {
    const at = new Date().toISOString()
    setSent({ at, state: 'sending' })
    try {
      await api.submitReport({
        ...input,
        patientId: pid,
        at,
        appetite,
        note: note.trim() || undefined,
        photoCount: photos,
      })
      if (weightKg !== undefined) await api.addGrowth(pid, { weightKg, appetite })
      setSent({ at, state: 'sent' })
    } catch {
      setSent({ at, state: 'failed' })
    }
  }

  const reset = () => {
    setStool(undefined)
    setPicked([])
    setNoSymptoms(false)
    setUrine(undefined)
    setTemp('')
    setWeight('')
    setAppetite(undefined)
    setNote('')
    setPhotos(0)
    setSent(undefined)
  }

  if (!canReport) {
    return (
      <Page>
        <ScreenHeader back="trang trước" title="Ghi triệu chứng" />
        <EmptyState
          title="Bạn chỉ có quyền xem"
          body={`Nhờ người được cấp quyền ghi triệu chứng${p ? ` cho ${who(p)}` : ''}, hoặc gọi khoa ${contacts.department}.`}
        />
      </Page>
    )
  }

  if (!p) {
    return (
      <Page>
        <Skeleton width="70%" height={30} />
        <Skeleton height={90} borderRadius={22} />
        <Skeleton height={140} borderRadius={22} />
      </Page>
    )
  }

  const child = isChild(p)
  const last = p.growth.at(-1)
  // Children pick pale stool on the colour card, so the chip would repeat it.
  // A child too young to talk cannot be "confused, talking nonsense"; 'lơ mơ, li bì' covers it.
  const chips = symptoms.filter(
    (k) =>
      !(child && k === 'phanBac') &&
      !(child && k === 'luLan' && fmt.ageMonths(p.dob) < 36) &&
      (!!p.transplantedAt || !postTransplantKeys.includes(k)),
  )
  const commonChips = chips.filter((k) => !dangerKeys.includes(k))
  const dangerChips = chips.filter((k) => dangerKeys.includes(k))

  if (sent) {
    const result = triage(input)
    return (
      <Page>
        <YStack gap={8}>
          <SeverityTag severity={result.severity} />
          <Title>
            {result.callNow
              ? 'Gọi khoa ngay'
              : result.severity === 'danger'
                ? isSelf(p)
                  ? 'Đến bệnh viện ngay'
                  : `Đưa ${who(p)} đến bệnh viện ngay`
                : result.severity === 'caution'
                  ? 'Khoa sẽ xem trong ngày'
                  : 'Đã ghi nhận'}
          </Title>
          {result.reasons.length > 0 && <Body>{result.reasons.join(', ')}.</Body>}
        </YStack>

        {result.callNow && (
          <Surface padding={16} gap={12} borderColor="$danger" backgroundColor="$dangerSoft">
            <Body>
              Gọi khoa để được hướng dẫn ngay, không chờ khoa trả lời tin nhắn. Không gọi được khoa thì đến cấp cứu gần
              nhất.
            </Body>
            <Btn tone="danger" onPress={() => Linking.openURL(`tel:${contacts.department.replace(/\s/g, '')}`)}>
              {`Gọi khoa ${contacts.department}`}
            </Btn>
            <Btn tone="secondary" onPress={() => router.push('/patient/record/emergency')}>
              Xem khi khẩn cấp
            </Btn>
          </Surface>
        )}
        {result.severity === 'danger' && !result.callNow && (
          <Surface padding={16} gap={12} borderColor="$danger" backgroundColor="$dangerSoft">
            <Body>Không chờ khoa trả lời. Đến cấp cứu gần nhất hoặc gọi cấp cứu.</Body>
            <Btn tone="danger" onPress={() => Linking.openURL(`tel:${contacts.emergency}`)}>
              {`Gọi cấp cứu ${contacts.emergency}`}
            </Btn>
            <Btn tone="secondary" onPress={() => router.push('/patient/record/emergency')}>
              Xem cần làm gì khi đi cấp cứu
            </Btn>
          </Surface>
        )}
        {result.severity === 'caution' && (
          <Body muted>Nếu {who(p)} mệt hơn, sốt cao hoặc có dấu hiệu mới, ghi báo cáo mới ngay.</Body>
        )}
        {result.severity === 'stable' && <Body muted>Tiếp tục theo dõi và ghi lại mỗi ngày.</Body>}

        {sent.state === 'failed' ? (
          <Notice text="Báo cáo chưa gửi được tới khoa. Kiểm tra mạng rồi gửi lại." onRetry={submit} />
        ) : (
          <Caption>
            {sent.state === 'sending' ? 'Đang gửi tới khoa…' : `Đã gửi tới khoa lúc ${fmt.time(sent.at)}`}
          </Caption>
        )}

        {/* optical: pull the quiet button's padding out so its text lines up with the title */}
        <Btn tone="quiet" alignSelf="flex-start" paddingHorizontal={8} marginLeft={-8} onPress={reset}>
          Ghi báo cáo khác
        </Btn>
      </Page>
    )
  }

  return (
    <Page
      footer={
        <YStack paddingHorizontal={16} paddingVertical={8}>
          {extrasOnly && (
            <Caption>Chọn ít nhất một triệu chứng, màu phân, nước tiểu hoặc "Không có triệu chứng" để gửi.</Caption>
          )}
          <Btn disabled={!hasContent || !!tempError || !!weightError} onPress={submit}>
            Gửi cho khoa
          </Btn>
        </YStack>
      }
    >
      <ScreenHeader
        title={`${whoTitle(p)} hôm nay thế nào?`}
        description="Chỉ cần chọn những gì đang gặp. Khoa đọc mọi báo cáo."
      />

      {/* Children: stool colour first, the strongest warning sign at this age. */}
      {child && (
        <YStack gap={10}>
          <Heading>Màu phân lần gần nhất</Heading>
          <Caption>So với màu thật dưới ánh sáng ban ngày.</Caption>
          <StoolCardPicker
            value={stool}
            onChange={(v) => {
              setNoSymptoms(false)
              setStool(v)
            }}
          />
        </YStack>
      )}

      <YStack gap={12}>
        <Heading>{child ? 'Bé có dấu hiệu nào?' : 'Có dấu hiệu nào?'}</Heading>
        {!child && (
          <YStack
            role="radio"
            aria-checked={noSymptoms}
            tabIndex={0}
            onPress={chooseNoSymptoms}
            cursor="pointer"
            minHeight={64}
            paddingHorizontal={14}
            paddingVertical={12}
            gap={10}
            flexDirection="row"
            alignItems="flex-start"
            borderRadius={16}
            borderWidth={1}
            borderColor={noSymptoms ? '$brand' : '$line'}
            backgroundColor={noSymptoms ? '$brandSoft' : '$surface'}
            outlineColor={{ 'focus-visible': '$brand' }}
            outlineWidth={{ 'focus-visible': 2 }}
            outlineStyle={{ 'focus-visible': 'solid' }}
            outlineOffset={2}
          >
            <YStack
              width={24}
              height={24}
              borderRadius={9999}
              borderWidth={2}
              borderColor={noSymptoms ? '$brand' : '$lineStrong'}
              backgroundColor={noSymptoms ? '$brand' : '$surface'}
              alignItems="center"
              justifyContent="center"
              flexShrink={0}
            >
              {noSymptoms && <Icon as={Check} size={14} color="$surface" strokeWidth={2.6} />}
            </YStack>
            <YStack flex={1}>
              <Body strong={noSymptoms}>Hôm nay không có dấu hiệu bất thường</Body>
              <Caption>Chọn mục này nếu không có dấu hiệu nào bên dưới.</Caption>
            </YStack>
          </YStack>
        )}
        <YStack gap={7}>
          <Caption fontWeight="600">Thường gặp</Caption>
          <XStack flexWrap="wrap" gap={8}>
            {commonChips.map((k) => (
              <Chip key={k} selected={picked.includes(k)} onPress={() => toggle(k)}>
                {symptomLabel[k]}
              </Chip>
            ))}
          </XStack>
        </YStack>
        <YStack gap={7}>
          <Caption fontWeight="600" color="$danger">
            Dấu hiệu nguy hiểm
          </Caption>
          <XStack flexWrap="wrap" gap={8}>
            {dangerChips.map((k) => (
              <Chip key={k} selected={picked.includes(k)} tone="danger" onPress={() => toggle(k)}>
                {symptomLabel[k]}
              </Chip>
            ))}
          </XStack>
        </YStack>
      </YStack>

      {/* Progressive disclosure: temperature only matters once fever is ticked. */}
      {picked.includes('sot') && (
        <TextField
          label="Nhiệt độ"
          value={temp}
          onChangeText={setTemp}
          inputMode="decimal"
          placeholder="38,5"
          suffix="°C"
          error={tempError || undefined}
          width={180}
        />
      )}

      <YStack gap={10}>
        <Heading>Lượng nước tiểu trong ngày</Heading>
        {/* Chips, not Segmented: the long labels wrap inside a segmented track. */}
        <XStack role="radiogroup" aria-label="Lượng nước tiểu" flexWrap="wrap" gap={8}>
          {urineOptions.map((o) => (
            <Chip
              key={o.value}
              role="radio"
              selected={urine === o.value}
              tone={o.value === 'ratIt' ? 'danger' : 'brand'}
              onPress={() => {
                setNoSymptoms(false)
                setUrine(urine === o.value ? undefined : o.value)
              }}
            >
              {o.label}
            </Chip>
          ))}
        </XStack>
      </YStack>

      <YStack gap={10}>
        <Heading>Ăn uống và cân nặng</Heading>
        <Segmented
          label="Ăn uống"
          options={appetiteOptions}
          value={appetite}
          onChange={(v) => {
            setNoSymptoms(false)
            setAppetite(v)
          }}
        />
        <TextField
          label="Cân nặng hôm nay"
          value={weight}
          onChangeText={setWeight}
          inputMode="decimal"
          suffix="kg"
          error={weightError || undefined}
          // 240 keeps the hint on one line up to a 3-digit weight; it also sets the hint's width
          width={240}
          hint={
            last
              ? `Không bắt buộc · lần trước ${fmt.num(last.weightKg, 1)} kg, ${fmt.date(last.at).slice(0, 5)}`
              : 'Không bắt buộc'
          }
        />
      </YStack>

      <YStack gap={10}>
        <TextField
          label="Ghi chú"
          value={note}
          onChangeText={setNote}
          multiline
          placeholder={
            child ? 'Ví dụ: bé bú ít từ chiều, ngủ nhiều hơn mọi ngày.' : 'Ví dụ: chân phù nhiều hơn, đêm qua khó ngủ.'
          }
        />
        <XStack gap={12} alignItems="center">
          <Btn tone="secondary" size="sm" onPress={async () => setPhotos(await pickPhotos())}>
            {photos ? 'Chọn lại ảnh' : 'Đính kèm ảnh'}
          </Btn>
          {photos > 0 && <Caption>Đã chọn {photos} ảnh</Caption>}
        </XStack>
      </YStack>
    </Page>
  )
}
