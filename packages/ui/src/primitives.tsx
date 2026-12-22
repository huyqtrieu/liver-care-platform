import { fmt } from '@liver-care/core'
import type { LucideIcon } from 'lucide-react-native'
import type { ComponentProps, ReactNode } from 'react'
import { Button, getTokens, isWeb, Separator, styled, Text, useMedia, XStack, YStack } from 'tamagui'
import { elevation } from './config'
import { Skeleton } from './skeleton'

export const Screen = styled(YStack, { name: 'Screen', flex: 1, backgroundColor: '$paper' })

/** The one card: white, large radius, soft wide shadow, near-invisible edge. */
export const Surface = styled(YStack, {
  name: 'Surface',
  backgroundColor: '$surface',
  borderColor: '$line',
  borderWidth: 1,
  borderRadius: 18,
  boxShadow: elevation.card,
})

/** Reading order: Title > Heading > Body > Caption. One Title per screen. */
export const Title = styled(Text, {
  name: 'Title',
  role: 'heading',
  fontFamily: '$body',
  fontSize: '$6',
  lineHeight: '$6',
  fontWeight: '600',
  letterSpacing: -0.4,
  color: '$ink',
})

export const Heading = styled(Text, {
  name: 'Heading',
  role: 'heading',
  fontFamily: '$body',
  fontSize: '$3',
  lineHeight: '$3',
  fontWeight: '600',
  color: '$ink',
})

export const Body = styled(Text, {
  name: 'Body',
  fontFamily: '$body',
  fontSize: '$3',
  lineHeight: '$3',
  color: '$ink',
  variants: {
    muted: { true: { color: '$inkMuted' } },
    small: { true: { fontSize: '$2', lineHeight: '$2' } },
    strong: { true: { fontWeight: '600' } },
  } as const,
})

export const Caption = styled(Text, {
  name: 'Caption',
  fontFamily: '$body',
  fontSize: 13,
  lineHeight: '18px',
  color: '$inkMuted',
})

/**
 * Every clinical number goes through Num. tabular-nums turns on Plus Jakarta Sans' tnum
 * feature, so digits keep one width and columns do not jiggle.
 */
export const Num = styled(Text, {
  name: 'Num',
  fontFamily: '$body',
  fontVariant: ['tabular-nums'],
  color: '$ink',
  fontSize: '$3',
  lineHeight: '$3',
  variants: {
    // Not named "size": Tamagui treats a "size" variant specially and misreads numeric font sizes.
    scale: {
      hero: { fontSize: '$9', lineHeight: '$9', fontWeight: '600', letterSpacing: '$9' },
      large: { fontSize: '$7', lineHeight: '$7', fontWeight: '600' },
      body: {},
      small: { fontSize: '$2', lineHeight: '$2' },
    },
    tone: {
      danger: { color: '$danger' },
      caution: { color: '$caution' },
      muted: { color: '$inkMuted' },
    },
  } as const,
})

export const Row = styled(XStack, { name: 'Row', alignItems: 'center', gap: 12 })
export const Divider = styled(Separator, { borderColor: '$line' })

/** Resolve "$token" to a raw colour for non-Tamagui children (SVG icons, charts). */
export function tokenColor(c: string): string {
  if (!c.startsWith('$')) return c
  // Let SVG fills/strokes inherit the active theme on web; raw tokens bypass the Care theme.
  if (isWeb) return `var(--c-color-${c.slice(1)})`
  const t = (getTokens().color as Record<string, { val: string } | undefined>)[c.slice(1)]
  return t?.val ?? c
}

/** Lucide line icon coloured from tokens. Decorative unless a label is given. */
export function Icon({
  as: C,
  size = 18,
  color = '$inkMuted',
  strokeWidth = 2,
  label,
}: {
  as: LucideIcon
  size?: number
  color?: string
  strokeWidth?: number
  label?: string
}) {
  return <C size={size} color={tokenColor(color)} strokeWidth={strokeWidth} aria-hidden={!label} aria-label={label} />
}

export type Tint = 'brand' | 'danger' | 'caution' | 'stable' | 'info' | 'neutral' | 'orange' | 'pink' | 'sky' | 'mint'
const tintBg: Record<Tint, string> = {
  brand: '$brandSoft',
  danger: '$dangerSoft',
  caution: '$cautionSoft',
  stable: '$stableSoft',
  info: '$infoSoft',
  neutral: '$surfaceMuted',
  orange: '$orangeSoft',
  pink: '$pinkSoft',
  sky: '$skySoft',
  mint: '$mintSoft',
}
const tintFg: Record<Tint, string> = {
  brand: '$brand',
  danger: '$danger',
  caution: '$caution',
  stable: '$stable',
  info: '$info',
  neutral: '$inkMuted',
  orange: '$orange',
  pink: '$pink',
  sky: '$sky',
  mint: '$mint',
}

// Only states carry colour in an icon chip; every other tint renders neutral so red stays the loudest thing.
const badgeTint = (t: Tint): Tint => (t === 'danger' || t === 'caution' || t === 'stable' ? t : 'neutral')

/** Icon in a round chip: marks a section or a stat. Coloured only for a clinical state. */
export function IconBadge({
  icon,
  tint: requested = 'brand',
  size = 40,
}: {
  icon: LucideIcon
  tint?: Tint
  size?: number
}) {
  const tint = badgeTint(requested)
  return (
    <YStack
      width={size}
      height={size}
      borderRadius={9999}
      backgroundColor={tintBg[tint]}
      alignItems="center"
      justifyContent="center"
      flexShrink={0}
    >
      <Icon as={icon} size={Math.round(size * 0.48)} color={tintFg[tint]} strokeWidth={2.1} />
    </YStack>
  )
}

/** Round icon-only button (bell, back, call). Always named for screen readers. */
export function IconButton({
  icon,
  label,
  onPress,
  tone = 'plain',
  badge,
}: {
  icon: LucideIcon
  label: string
  onPress?: () => void
  tone?: 'plain' | 'brand'
  badge?: number
}) {
  const media = useMedia()
  const touch = !!media.touchable
  const size = touch ? 44 : 36
  const glyph = touch ? 20 : 18
  return (
    <YStack
      role="button"
      aria-label={label}
      tabIndex={0}
      onPress={onPress}
      cursor="pointer"
      width={size}
      height={size}
      borderRadius={9999}
      alignItems="center"
      justifyContent="center"
      backgroundColor={
        tone === 'brand'
          ? { default: '$brand', hover: '$brandHover', press: '$brandPress' }
          : { default: '$surface', hover: '$surfaceMuted' }
      }
      boxShadow={tone === 'brand' ? elevation.lift : elevation.chip}
      scale={{ press: 0.95 }}
      outlineColor={{ 'focus-visible': '$brand' }}
      outlineWidth={{ 'focus-visible': 2 }}
      outlineStyle={{ 'focus-visible': 'solid' }}
      outlineOffset={2}
      position="relative"
    >
      <Icon as={icon} size={glyph} color={tone === 'brand' ? '$surface' : '$brand'} />
      {badge ? (
        <YStack
          position="absolute"
          top={-2}
          right={-2}
          minWidth={18}
          height={18}
          paddingHorizontal={4}
          borderRadius={9999}
          backgroundColor="$danger"
          alignItems="center"
          justifyContent="center"
          borderWidth={2}
          borderColor="$surface"
        >
          <Text fontFamily="$body" fontSize={10} lineHeight="12px" fontWeight="600" color="$surface">
            {badge}
          </Text>
        </YStack>
      ) : null}
    </YStack>
  )
}

const initials = (name: string) => {
  const parts = name
    .replace(/^(BS|ĐD)\.\s*/, '')
    .trim()
    .split(/\s+/)
  return ((parts.length > 1 ? parts[parts.length - 2][0] : '') + parts[parts.length - 1][0]).toUpperCase()
}
// Calm avatar tints; never red, so an avatar is never read as an alert.
const avatarTints = ['#DCE8FD', '#FDE7D2', '#D9F2EC', '#FCE1EE', '#E2F1FB', '#EDE7DA']
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)

/** Initials avatar with an optional online dot. The name always sits beside it, so it is decorative. */
export function Avatar({ name, size = 44, online }: { name: string; size?: number; online?: boolean }) {
  return (
    <YStack
      width={size}
      height={size}
      borderRadius={9999}
      backgroundColor={avatarTints[hash(name) % avatarTints.length]}
      alignItems="center"
      justifyContent="center"
      flexShrink={0}
      aria-hidden
      position="relative"
      borderWidth={2}
      borderColor="$surface"
      boxShadow={elevation.chip}
    >
      <Text
        fontFamily="$body"
        fontSize={Math.round(size * 0.34)}
        lineHeight={`${Math.round(size * 0.34)}px`}
        fontWeight="600"
        color="$ink"
      >
        {initials(name)}
      </Text>
      {online ? (
        <YStack
          position="absolute"
          top={0}
          right={0}
          width={Math.max(10, size * 0.24)}
          height={Math.max(10, size * 0.24)}
          borderRadius={9999}
          backgroundColor="$online"
          borderWidth={2}
          borderColor="$surface"
        />
      ) : null}
    </YStack>
  )
}

/** Small status label: colour plus words. */
export function Pill({ tint = 'neutral', children, icon }: { tint?: Tint; children: ReactNode; icon?: LucideIcon }) {
  return (
    <XStack
      backgroundColor={tintBg[tint]}
      borderRadius={9999}
      paddingHorizontal={10}
      paddingVertical={3}
      alignItems="center"
      gap={5}
      alignSelf="flex-start"
    >
      {icon && <Icon as={icon} size={13} color={tintFg[tint]} strokeWidth={2.25} />}
      <Text fontFamily="$body" fontSize={13} lineHeight="16px" fontWeight="600" color={tintFg[tint]}>
        {children}
      </Text>
    </XStack>
  )
}

/** KPI card, compact: icon chip, then the number with its label beside it. */
export function StatCard({
  label,
  value,
  icon,
  tint = 'brand',
  hint,
  onPress,
}: {
  label: string
  value?: ReactNode
  icon: LucideIcon
  tint?: Tint
  hint?: string
  onPress?: () => void
}) {
  const interactive = onPress
    ? ({
        role: 'button',
        tabIndex: 0,
        onPress,
        cursor: 'pointer',
        boxShadow: { default: elevation.card, hover: elevation.raised },
        y: { default: 0, hover: -2 },
        transition: 'quick',
      } as const)
    : {}
  // Red only when there is something to act on: "0 báo cáo nguy hiểm" is good news.
  const alarm = tint === 'danger' && typeof value === 'number' && value > 0
  return (
    <Surface
      flex={1}
      minWidth={170}
      paddingVertical={12}
      paddingHorizontal={14}
      gap={12}
      flexDirection="row"
      alignItems="flex-start"
      {...interactive}
    >
      <IconBadge icon={icon} tint={alarm ? 'danger' : tint === 'danger' ? 'neutral' : tint} size={40} />
      {value === undefined ? (
        <YStack gap={6} flex={1} aria-busy>
          <Skeleton width={40} height={22} />
          <Skeleton width="70%" height={10} />
        </YStack>
      ) : (
        <YStack flex={1} minWidth={0}>
          <Num scale="large" fontSize="$6" lineHeight="$6" color={alarm ? '$danger' : '$ink'}>
            {value}
          </Num>
          <Caption numberOfLines={1} fontWeight="500">
            {label}
          </Caption>
          {hint ? (
            <Caption numberOfLines={1} color="$inkSubtle">
              {hint}
            </Caption>
          ) : null}
        </YStack>
      )}
    </Surface>
  )
}

type Tone = 'primary' | 'secondary' | 'quiet' | 'danger'
type BtnSize = 'sm' | 'md'
const tones: Record<Tone, ComponentProps<typeof Button>> = {
  primary: {
    backgroundColor: { default: '$brand', hover: '$brandHover', press: '$brandPress' },
    color: '$surface',
    borderWidth: 0,
  },
  secondary: {
    backgroundColor: { default: '$brandSoft', hover: '$brandTint', press: '$brandTint' },
    color: '$brand',
    borderWidth: 0,
  },
  quiet: {
    backgroundColor: { default: 'transparent', hover: '$brandSoft', press: '$brandTint' },
    color: '$brand',
    borderWidth: 0,
  },
  danger: {
    backgroundColor: { default: '$danger', hover: '#A02016', press: '#8B1A12' },
    color: '$surface',
    borderWidth: 0,
  },
}
const iconColor: Record<Tone, string> = {
  primary: '$surface',
  secondary: '$brand',
  quiet: '$brand',
  danger: '$surface',
}

export function Btn({
  tone = 'primary',
  size = 'md',
  icon,
  ...props
}: Omit<ComponentProps<typeof Button>, 'icon' | 'size'> & { tone?: Tone; size?: BtnSize; icon?: LucideIcon }) {
  const dense = size === 'sm'
  const strong = tone === 'primary' || tone === 'danger'
  // Two densities: touch follows the thumb, pointer keeps the desktop table compact.
  const metrics = dense
    ? {
        height: { default: 32, touchable: 44 },
        minHeight: { default: 32, touchable: 44 },
        paddingHorizontal: 12,
        paddingVertical: { default: 6, touchable: 11 },
        fontSize: { default: '$2', touchable: 15 },
        lineHeight: { default: '$2', touchable: '20px' },
      }
    : strong
      ? {
          height: { default: 40, touchable: 48 },
          minHeight: { default: 40, touchable: 48 },
          paddingHorizontal: 20,
          paddingVertical: { default: 8, touchable: 12 },
          fontSize: '$3',
          lineHeight: '$3',
        }
      : {
          height: { default: 36, touchable: 44 },
          minHeight: { default: 36, touchable: 44 },
          paddingHorizontal: { default: 14, touchable: 16 },
          paddingVertical: { default: 8, touchable: 11 },
          fontSize: { default: '$2', touchable: 15 },
          lineHeight: { default: '$2', touchable: '22px' },
        }
  return (
    <Button
      fontFamily="$body"
      fontWeight="600"
      {...metrics}
      gap={8}
      borderRadius={12}
      outlineColor={{ 'focus-visible': '$brand' }}
      outlineWidth={{ 'focus-visible': 2 }}
      outlineStyle={{ 'focus-visible': 'solid' }}
      outlineOffset={2}
      opacity={{ disabled: 0.5 }}
      icon={icon ? <Icon as={icon} size={dense ? 16 : 18} color={iconColor[tone]} /> : undefined}
      {...tones[tone]}
      {...props}
    />
  )
}

/** Label/value pair. Label sits directly above its value (proximity); unit is set small, the as-of date under it. */
export function Field({
  label,
  unit,
  at,
  children,
}: {
  label: string
  unit?: string
  at?: string
  children: ReactNode
}) {
  const value = typeof children === 'string' ? <Body>{children}</Body> : children
  return (
    <YStack gap={2}>
      <Caption>{label}</Caption>
      {unit ? (
        <XStack alignItems="baseline" gap={3}>
          {value}
          <Caption>{unit}</Caption>
        </XStack>
      ) : (
        value
      )}
      {at ? <Caption color="$inkSubtle">{fmt.date(at)}</Caption> : null}
    </YStack>
  )
}

/** Section header: icon badge, heading, optional count and action. */
export function SectionHead({
  title,
  icon,
  tint = 'brand',
  action,
  count,
}: {
  title: string
  icon?: LucideIcon
  tint?: Tint
  action?: ReactNode
  count?: number
}) {
  return (
    // minHeight matches a small Btn, so heads with and without an action line up across columns.
    <XStack
      alignItems="center"
      justifyContent="space-between"
      gap={12}
      flexWrap="wrap"
      minHeight={{ default: 32, touchable: 44 }}
    >
      <XStack alignItems="center" gap={10} flexShrink={1}>
        {icon && <IconBadge icon={icon} tint={tint} size={30} />}
        <Heading>{title}</Heading>
        {count ? (
          <Num scale="small" color="$inkMuted" fontWeight="600">
            {count}
          </Num>
        ) : null}
      </XStack>
      {action}
    </XStack>
  )
}
