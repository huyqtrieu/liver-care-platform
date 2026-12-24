import Svg, { G, Path, Rect } from 'react-native-svg'
import { Text, XStack, YStack } from 'tamagui'
import { Caption } from './primitives'

// Copied verbatim from the logo source (mark.svg): a liver silhouette with a cross cut out.
const MARK =
  'M6 16C9 10 20 8 29 9.5C32 10 34 11.5 37 11.5C44 11.5 51 10.5 55.5 12.5C61.5 15 62 23 56 26.5L43 33.5C39.5 35.4 37.5 37.2 36.5 39.5C33.5 48 27 54.5 18 54.5C8 54.5 3 44.5 3 31.5C3 24 4 19 6 16ZM17.0 21.0H25.0V28.0H32.0V36.0H25.0V43.0H17.0V36.0H10.0V28.0H17.0Z'

// Same value as $brand; the app icon and favicon files carry it too, so change them together.
const LOGO_BLUE = '#3A6CAE'

/** 'mark' = blue mark alone; 'tile' = white mark on a rounded blue tile (favicon geometry). */
export function LogoMark({ size = 32, variant = 'mark' }: { size?: number; variant?: 'mark' | 'tile' }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Ghép Gan">
      {variant === 'tile' ? (
        <>
          <Rect width={64} height={64} rx={14} fill={LOGO_BLUE} />
          <G transform="translate(4.05 4.82) scale(0.86)">
            <Path d={MARK} fill="#FFFFFF" fillRule="evenodd" />
          </G>
        </>
      ) : (
        <Path d={MARK} fill={LOGO_BLUE} fillRule="evenodd" />
      )}
    </Svg>
  )
}

/** Tile plus name; the sign-in screens also name the department. */
export function AppLogo({
  size = 34,
  subtitle = 'Khoa Gan mật tụy &\u00A0Ghép\u00A0gan',
}: {
  size?: number
  subtitle?: string | null
}) {
  return (
    <XStack gap={10} alignItems="center">
      <YStack flexShrink={0}>
        <LogoMark size={size} variant="tile" />
      </YStack>
      <YStack flexShrink={1} minWidth={0}>
        <Text fontFamily="$body" fontSize="$4" lineHeight="$4" fontWeight="600" color="$ink">
          Ghép Gan
        </Text>
        {subtitle ? <Caption>{subtitle}</Caption> : null}
      </YStack>
    </XStack>
  )
}
