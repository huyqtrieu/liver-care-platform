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
  borderRadius: 16,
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
  // Let SVG fills/strokes inherit the active theme on web.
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

/** Initials avatar. The name always sits beside it, so it is decorative. */
export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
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
    </YStack>
  )
}

/** Small status label: colour plus words. */
export function Pill({ tint = 'neutral', children, icon }: { tint?: Tint; children: ReactNode; icon?: LucideIcon }) {
  return (
    <XStack
      backgroundColor={tintBg[tint]}
      borderRadius={9999}
      maxWidth="100%"
      paddingHorizontal={10}
      paddingVertical={3}
      alignItems="center"
      gap={4}
      // Hugs its text without leaving the row's vertical centring; native has no fit-content.
      {...(isWeb ? { width: 'fit-content' as never } : { alignSelf: 'flex-start' })}
    >
      {icon && <Icon as={icon} size={13} color={tintFg[tint]} strokeWidth={2.25} />}
      <Text flexShrink={1} fontFamily="$body" fontSize={13} lineHeight="16px" fontWeight="600" color={tintFg[tint]}>
        {children}
      </Text>
    </XStack>
  )
}

/** KPI card: the number, with its label and one line of context beside it. */
export function StatCard({
  label,
  value,
  tone,
  hint,
  onPress,
}: {
  label: string
  value?: ReactNode
  /** Colours the number, and only while it is above zero: "0 báo cáo nguy hiểm" is good news. */
  tone?: 'danger' | 'caution'
  hint?: string
  onPress?: () => void
}) {
  const interactive = onPress
    ? ({
        role: 'button',
        tabIndex: 0,
        onPress,
        cursor: 'pointer',
        backgroundColor: { default: '$surface', hover: '$surfaceMuted' },
        outlineColor: { 'focus-visible': '$brand' },
        outlineWidth: { 'focus-visible': 2 },
        outlineStyle: { 'focus-visible': 'solid' },
      } as const)
    : {}
  const alarm = tone && typeof value === 'number' && value > 0
  return (
    <Surface
      flex={1}
      minWidth={168}
      paddingVertical={12}
      paddingHorizontal={16}
      gap={12}
      flexDirection="row"
      alignItems="center"
      {...interactive}
    >
      {value === undefined ? (
        <YStack gap={8} flex={1} aria-busy>
          <Skeleton width={40} height={20} />
          <Skeleton width="70%" height={12} />
        </YStack>
      ) : (
        <>
          <Num scale="large" color={alarm ? `$${tone}` : '$ink'}>
            {value}
          </Num>
          <YStack flex={1} minWidth={0}>
            <Body small fontWeight="500">
              {label}
            </Body>
            {hint ? <Caption>{hint}</Caption> : null}
          </YStack>
        </>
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
    // The tint under a hovered label needs the darker blue to stay above 4.5:1.
    color: { default: '$brand', hover: '$brandHover', press: '$brandHover' },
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
  // Touch height is auto over minHeight, so a label grows with the phone's text size instead of being cut.
  const metrics = dense
    ? {
        height: { default: 32, touchable: 'auto' },
        minHeight: { default: 32, touchable: 44 },
        paddingHorizontal: 12,
        paddingVertical: { default: 6, touchable: 11 },
        fontSize: { default: '$2', touchable: 15 },
        lineHeight: { default: '$2', touchable: '20px' },
      }
    : strong
      ? {
          height: { default: 40, touchable: 'auto' },
          minHeight: { default: 40, touchable: 48 },
          paddingHorizontal: 20,
          paddingVertical: { default: 8, touchable: 12 },
          fontSize: '$3',
          lineHeight: '$3',
        }
      : {
          height: { default: 36, touchable: 'auto' },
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

/** Section header: heading, optional count and action. */
export function SectionHead({ title, action, count }: { title: string; action?: ReactNode; count?: number }) {
  return (
    // minHeight matches a small Btn, so heads with and without an action line up across columns.
    <XStack
      alignItems="center"
      justifyContent="space-between"
      gap={12}
      flexWrap="wrap"
      minHeight={{ default: 32, touchable: action ? 44 : 24 }}
    >
      <XStack alignItems="center" gap={8} flexShrink={1}>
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
