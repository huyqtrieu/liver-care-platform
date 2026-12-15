import { animationsCSS } from '@tamagui/config/v5-css'
import { defaultConfig, settings } from '@tamagui/config/v5'
import { createFont, createTamagui, isWeb } from 'tamagui'

/**
 * Palette after the client's reference: bright medical blue on a pale grey-blue ground,
 * white cards, colourful round icon chips. Blue is #2563EB (not a lighter sky blue) so white
 * button text keeps AA contrast. Caution is amber-brown, never yellow: yellow means jaundice here.
 * Red is reserved for danger and out-of-range values.
 */
export const palette = {
  brand: '#2563EB',
  brandHover: '#1D4ED8',
  brandPress: '#1E40AF',
  brandSoft: '#EAF1FE',
  brandTint: '#D5E4FD',
  ink: '#1B2437',
  inkMuted: '#5F6B80',
  inkSubtle: '#98A2B3',
  paper: '#EEF2F7',
  surface: '#FFFFFF',
  surfaceMuted: '#F4F7FB',
  line: '#EBEFF5',
  lineStrong: '#D9E0EA',
  skeleton: '#E6EBF2',
  online: '#22C55E',
  danger: '#DC2626',
  dangerSoft: '#FDEEEE',
  caution: '#B45309',
  cautionSoft: '#FEF4E6',
  stable: '#16A34A',
  stableSoft: '#E9F7EE',
  info: '#2563EB',
  infoSoft: '#EAF1FE',
  // Decorative chip colours for categories (never for status).
  orange: '#F59E0B',
  orangeSoft: '#FFF5E6',
  pink: '#EC4899',
  pinkSoft: '#FDEDF6',
  sky: '#0EA5E9',
  skySoft: '#E6F6FD',
  mint: '#14B8A6',
  mintSoft: '#E5F8F5',
} as const

/** Soft, wide elevation like the reference; borders stay near-invisible. */
export const elevation = {
  card: '0 10px 30px rgba(40, 62, 110, 0.06), 0 1px 2px rgba(40, 62, 110, 0.04)',
  raised: '0 16px 40px rgba(40, 62, 110, 0.10), 0 2px 4px rgba(40, 62, 110, 0.04)',
  chip: '0 4px 12px rgba(40, 62, 110, 0.08)',
  // Small neutral lift for the one floating action (FAB, send). No coloured glow.
  lift: '0 4px 12px rgba(40, 62, 110, 0.14)',
} as const

// Type scale after Bringhurst's classic progression.
const size = { 1: 12, 2: 14, 3: 16, 4: 18, 5: 21, 6: 24, 7: 30, 8: 36, 9: 48, true: 16 }
const lineHeight = { 1: 16, 2: 20, 3: 24, 4: 26, 5: 28, 6: 30, 7: 36, 8: 42, 9: 54, true: 24 }

const sans = createFont({
  // Web: next/font exposes the family as a CSS variable.
  // var() needs its own fallback: Expo web has no --font-sans and would drop the whole declaration.
  family: isWeb ? 'var(--font-sans, PlusJakartaSans_400Regular), "Plus Jakarta Sans", system-ui, sans-serif' : 'PlusJakartaSans_400Regular',
  size,
  lineHeight,
  weight: { 1: '400', 3: '500', 5: '600', 7: '700', true: '400' },
  letterSpacing: { 1: 0, 7: -0.3, 9: -0.8, true: 0 },
  // Android needs one family name per weight.
  face: {
    400: { normal: 'PlusJakartaSans_400Regular' },
    500: { normal: 'PlusJakartaSans_500Medium' },
    600: { normal: 'PlusJakartaSans_600SemiBold' },
    700: { normal: 'PlusJakartaSans_700Bold' },
  },
})

const base = defaultConfig.themes.light
const light = {
  ...base,
  background: palette.paper,
  backgroundHover: palette.surface,
  backgroundPress: palette.brandSoft,
  backgroundFocus: palette.brandSoft,
  color: palette.ink,
  colorHover: palette.ink,
  colorPress: palette.ink,
  borderColor: palette.line,
  borderColorHover: palette.lineStrong,
  borderColorFocus: palette.brand,
  placeholderColor: palette.inkMuted,
  outlineColor: palette.brand,
}

export const config = createTamagui({
  ...defaultConfig,
  animations: animationsCSS,
  fonts: { body: sans, heading: sans },
  tokens: {
    ...defaultConfig.tokens,
    color: palette,
  },
  // shortcut: light theme only; add a dark theme after clinical review of contrast.
  themes: { ...defaultConfig.themes, light, dark: light },
  settings: {
    ...settings,
    onlyAllowShorthands: false,
    allowedStyleValues: false,
    shouldAddPrefersColorThemes: false,
  },
})

export type AppConfig = typeof config

declare module 'tamagui' {
  interface TamaguiCustomConfig extends AppConfig {}
}

export default config
