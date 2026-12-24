import {
  fmt,
  type LabFlag,
  type LabKey,
  type LabPoint,
  labDefaultRef,
  labMeta,
  labRange,
  labStatus,
  labValueText,
  type Severity,
  type StoolColor,
  scoreBand,
  severityLabel,
  stoolSwatch,
  type TransplantStep,
} from '@liver-care/core'
import { AlertTriangle, Check, CheckCircle2, Eye } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { Sparkline } from './charts'
import { Body, Caption, Icon, Num, Pill } from './primitives'

export const severityColor: Record<Severity, string> = { danger: '$danger', caution: '$caution', stable: '$stable' }
const severityIcon = { danger: AlertTriangle, caution: Eye, stable: CheckCircle2 } as const

/** Words for scoreBand, so the band never relies on the number's colour alone. */
export const scoreBandLabel = {
  high: 'Mức cao (tham khảo nội bộ)',
  moderate: 'Mức trung bình',
  low: 'Mức thấp',
} as const

/** Shown with every score (DESIGN.md, HZ-22): the number supports, it does not decide. */
export const decisionSupportLabel = 'Công cụ hỗ trợ — bác sĩ quyết định cuối cùng'

/** Direction sign and word for a lab flag, as LabTable prints them beside the value. */
export const flagMark: Record<LabFlag, { sign: string; word: string; color: string }> = {
  high: { sign: '↑', word: 'cao', color: '$danger' },
  low: { sign: '↓', word: 'thấp', color: '$danger' },
  pos: { sign: '+', word: 'dương tính', color: '$danger' },
}

const signed = (d: number) => fmt.signed(d)

/**
 * PELD/MELD drawn one way everywhere: red only in the high band, ink otherwise.
 * 'cell' stacks kind (and change) under the value for tables; 'large'/'hero' put kind beside it
 * and add the band in words. The formula caption stays with each caller.
 */
export function ScoreValue({
  kind,
  value,
  size,
  delta,
}: {
  kind?: 'PELD' | 'MELD'
  value?: number
  size: 'cell' | 'large' | 'hero'
  delta?: number
}) {
  const name = kind ?? 'Điểm'
  const band = value === undefined ? undefined : scoreBand(value)
  const high = band === 'high'
  const tone = high ? 'danger' : undefined
  const shown = value === undefined ? '–' : fmt.num(value)
  const change = typeof delta === 'number' ? ` · ${signed(delta)}` : ''
  const label = band ? `${name} ${shown}, ${scoreBandLabel[band]}` : `${name} chưa tính được`
  if (size === 'cell') {
    return (
      <YStack alignItems="flex-end" aria-label={label}>
        <Num fontSize={18} lineHeight="22px" fontWeight="600" tone={tone}>
          {shown}
        </Num>
        <Caption fontVariant={['tabular-nums']}>
          {name}
          {change}
        </Caption>
      </YStack>
    )
  }
  return (
    <YStack gap={2} aria-label={label}>
      <XStack alignItems="baseline" gap={6}>
        <Num scale={size} tone={tone}>
          {shown}
        </Num>
        <Caption>{name}</Caption>
      </XStack>
      {band && (
        <Body small strong color={high ? '$danger' : '$ink'}>
          {scoreBandLabel[band]}
        </Body>
      )}
      {change ? <Caption fontVariant={['tabular-nums']}>{signed(delta!)} so với lần trước</Caption> : null}
      {band && <Caption>{decisionSupportLabel}</Caption>}
    </YStack>
  )
}

/** Colour, icon and words: severity never relies on colour alone. */
export function SeverityTag({ severity }: { severity: Severity }) {
  return (
    <Pill tint={severity} icon={severityIcon[severity]}>
      {severityLabel[severity]}
    </Pill>
  )
}

/**
 * The stool colour card. 1–3 (pale) are grouped apart from 4–7 so the abnormal
 * range reads as one block before any label is read.
 */
export function StoolCardPicker({ value, onChange }: { value?: StoolColor; onChange: (c: StoolColor) => void }) {
  const swatch = (c: StoolColor) => {
    const selected = value === c
    return (
      <YStack
        key={c}
        role="radio"
        aria-checked={selected}
        aria-label={`Màu phân số ${c}${c <= 3 ? ', bạc màu' : ''}`}
        tabIndex={0}
        onPress={() => onChange(c)}
        flex={1}
        height={60}
        backgroundColor={stoolSwatch[c]}
        borderRadius={12}
        borderWidth={selected ? 3 : 1}
        borderColor={selected ? '$brand' : 'rgba(15,28,42,0.08)'}
        alignItems="center"
        justifyContent="flex-end"
        paddingBottom={6}
        cursor="pointer"
        opacity={{ press: 0.85 }}
        outlineColor={{ 'focus-visible': '$brand' }}
        outlineWidth={{ 'focus-visible': 2 }}
        outlineStyle={{ 'focus-visible': 'solid' }}
        outlineOffset={2}
      >
        <Num scale="small" fontWeight="600" color={c >= 6 ? '$surface' : '$ink'}>
          {c}
        </Num>
      </YStack>
    )
  }
  return (
    <YStack role="radiogroup" aria-label="Thẻ màu phân" gap={8}>
      <XStack gap={16}>
        <YStack flex={3} gap={8}>
          <XStack gap={6}>{([1, 2, 3] as const).map(swatch)}</XStack>
          <XStack gap={4} alignItems="center">
            <Icon as={AlertTriangle} size={13} color="$danger" />
            <Caption color="$danger">Bạc màu: báo khoa ngay</Caption>
          </XStack>
        </YStack>
        <YStack flex={4} gap={8}>
          <XStack gap={6}>{([4, 5, 6, 7] as const).map(swatch)}</XStack>
          <Caption>Có màu: bình thường</Caption>
        </YStack>
      </XStack>
    </YStack>
  )
}

const weekday = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

/**
 * History of stool colours, oldest left. Pale days get a red underline.
 * 'row' is the compact table form with the pale count under it; 'card' gives each day a wide
 * swatch with its colour number and weekday, and leaves the summary to the caller.
 */
export function StoolStrip({
  history,
  size = 'row',
}: {
  history: { at: string; color: StoolColor }[]
  size?: 'row' | 'card'
}) {
  if (!history.length) return <Caption color="$inkSubtle">–</Caption>
  const pale = history.filter((c) => c.color <= 3).length
  const label = `Màu phân ${history.length} ngày gần nhất: ${history.map((h) => h.color).join(', ')}; ${pale} ngày bạc màu`
  if (size === 'card') {
    return (
      <XStack gap={6} width="100%" aria-label={label}>
        {history.map((h) => (
          <YStack key={h.at} flex={1} flexBasis={0} gap={4} alignItems="center">
            <YStack alignSelf="stretch" gap={3}>
              <YStack
                height={28}
                borderRadius={8}
                backgroundColor={stoolSwatch[h.color]}
                borderWidth={1}
                borderColor="rgba(15,28,42,0.08)"
                alignItems="center"
                justifyContent="center"
              >
                <Num scale="small" color={h.color >= 6 ? '$surface' : '$ink'}>
                  {h.color}
                </Num>
              </YStack>
              <YStack height={2} borderRadius={1} backgroundColor={h.color <= 3 ? '$danger' : 'transparent'} />
            </YStack>
            <Caption fontSize={11} lineHeight="14px">
              {weekday[new Date(h.at).getDay()]}
            </Caption>
          </YStack>
        ))}
      </XStack>
    )
  }
  return (
    <YStack gap={2} aria-label={label}>
      <XStack gap={4}>
        {history.map((h) => (
          <YStack key={h.at} gap={3}>
            <YStack
              width={16}
              height={16}
              borderRadius={4}
              backgroundColor={stoolSwatch[h.color]}
              borderWidth={1}
              borderColor="rgba(15,28,42,0.08)"
            />
            <YStack height={2} borderRadius={1} backgroundColor={h.color <= 3 ? '$danger' : 'transparent'} />
          </YStack>
        ))}
      </XStack>
      {pale > 0 && (
        <XStack gap={3} alignItems="baseline">
          <Num scale="small" tone="danger">
            {pale}/{history.length}
          </Num>
          <Caption color="$danger">bạc màu</Caption>
        </XStack>
      )}
    </YStack>
  )
}

/**
 * One compact line per lab: name over its reference range, latest value with its direction sign
 * and the change since the previous result under it, then the trend line beside it.
 */
/** `adult` switches flags and fallback ranges to adult limits (callers pass scoreKind(p) === 'MELD'). */
export function LabTrend({
  lab,
  points,
  height = 28,
  adult = false,
}: {
  lab: LabKey
  points: LabPoint[]
  height?: number
  adult?: boolean
}) {
  const m = labMeta[lab]
  const latest = points[points.length - 1]
  if (!latest) return null
  const flag = labStatus(lab, latest, adult)
  const mark = flag ? flagMark[flag] : undefined
  const flagged = !!flag
  const prev = points[points.length - 2]
  const delta = prev ? latest.value - prev.value : 0
  const ref = latest.ref ?? labDefaultRef(lab, adult)
  const band = labRange(lab, adult)
  return (
    <XStack gap={12} alignItems="center" minHeight={height + 14}>
      <YStack width={88} flexShrink={0} gap={1}>
        <Caption numberOfLines={1}>{m.label}</Caption>
        {ref ? (
          // " *" marks the app's fallback range, as in LabTable, so it is not read as the lab sheet's own.
          <Caption fontSize={11} lineHeight="14px" color="$inkSubtle" numberOfLines={1} fontVariant={['tabular-nums']}>
            {ref}
            {latest.ref ? '' : ' *'}
          </Caption>
        ) : null}
      </YStack>
      <YStack width={104} flexShrink={0} gap={1}>
        <XStack
          alignItems="baseline"
          gap={3}
          aria-label={`${labValueText(lab, latest)}${mark ? ', ' + mark.word : ''}`}
        >
          <Num fontSize={18} lineHeight="22px" fontWeight="600" tone={flagged ? 'danger' : undefined}>
            {fmt.num(latest.value, m.digits)}
          </Num>
          {mark ? (
            <Text fontFamily="$body" fontSize={14} fontWeight="600" color={mark.color} aria-hidden>
              {mark.sign}
            </Text>
          ) : null}
          {m.unit ? <Caption fontSize={11}>{m.unit}</Caption> : null}
        </XStack>
        {prev ? (
          <Caption fontSize={11} color={flagged ? '$danger' : '$inkSubtle'} fontVariant={['tabular-nums']}>
            {fmt.signed(delta, m.digits)} · {fmt.date(prev.at).slice(0, 5)}
          </Caption>
        ) : null}
      </YStack>
      <Sparkline points={points} flagged={flagged} height={height} low={band.low} high={band.high} />
    </XStack>
  )
}

/**
 * A real sequence, so it is numbered; a rail joins the steps. Finished steps go quiet so the
 * active one leads. `activeSlot` replaces the active step's "Còn thiếu" line (e.g. per-item actions).
 */
export function StepList({ steps, activeSlot }: { steps: TransplantStep[]; activeSlot?: ReactNode }) {
  return (
    <YStack role="list">
      {steps.map((s, i) => {
        const done = s.status === 'done'
        const active = s.status === 'active'
        const last = i === steps.length - 1
        return (
          <XStack key={s.key} role="listitem" gap={14} alignItems="stretch">
            <YStack alignItems="center" width={30}>
              <YStack
                width={30}
                height={30}
                borderRadius={9999}
                alignItems="center"
                justifyContent="center"
                backgroundColor={done || active ? '$brandSoft' : '$surfaceMuted'}
                borderWidth={active ? 2 : 1}
                borderColor={done || active ? '$brand' : '$line'}
              >
                {done ? (
                  <Icon as={Check} size={16} color="$brand" strokeWidth={2.75} />
                ) : (
                  // optical: figures sit high in a circle; nudge 1px down
                  <Num scale="small" fontWeight="600" marginTop={1} color={active ? '$brand' : '$inkSubtle'}>
                    {i + 1}
                  </Num>
                )}
              </YStack>
              {!last && (
                <YStack
                  flex={1}
                  width={2}
                  minHeight={14}
                  marginVertical={4}
                  borderRadius={1}
                  backgroundColor={done ? '$brand' : '$line'}
                />
              )}
            </YStack>
            <YStack flex={1} gap={2} paddingTop={5} paddingBottom={last ? 0 : done ? 10 : 16}>
              {done ? (
                <XStack justifyContent="space-between" alignItems="baseline" gap={8}>
                  <Body small color="$inkMuted" flexShrink={1}>
                    {s.title}
                  </Body>
                  {s.date ? (
                    <Num scale="small" color="$inkSubtle">
                      {fmt.date(s.date)}
                    </Num>
                  ) : null}
                </XStack>
              ) : active ? (
                <XStack gap={8} flexWrap="wrap" alignItems="center">
                  <Body strong color="$ink">
                    {s.title}
                  </Body>
                  {!s.missing?.length && <Pill tint="brand">Đang thực hiện</Pill>}
                </XStack>
              ) : (
                <Body color="$inkMuted">{s.title}</Body>
              )}
              {active && activeSlot ? (
                activeSlot
              ) : s.missing?.length ? (
                <XStack gap={4} alignItems="flex-start">
                  <YStack marginTop={2}>
                    <Icon as={AlertTriangle} size={13} color="$caution" />
                  </YStack>
                  <Caption color="$caution" flex={1} flexShrink={1}>
                    Còn thiếu: {s.missing.join(', ')}
                  </Caption>
                </XStack>
              ) : null}
            </YStack>
          </XStack>
        )
      })}
    </YStack>
  )
}
