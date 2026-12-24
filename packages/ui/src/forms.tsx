import { Search } from 'lucide-react-native'
import { type ReactNode, useId } from 'react'
import { Input, Text, TextArea, XStack, YStack } from 'tamagui'
import { Body, Caption, Icon, Num } from './primitives'

const focusRing = {
  outlineColor: { 'focus-visible': '$brand' },
  outlineWidth: { 'focus-visible': 2 },
  outlineStyle: { 'focus-visible': 'solid' },
  outlineOffset: 2,
} as const

/** Label above, hint or error below: the three always travel together. */
export function TextField({
  label,
  value,
  onChangeText,
  hint,
  error,
  multiline,
  placeholder,
  suffix,
  inputMode,
  width,
  secure,
  autoComplete,
  prefix,
  tabular,
  maxLength,
  disabled,
  onSubmit,
}: {
  label: string
  value: string
  onChangeText: (v: string) => void
  hint?: string
  error?: string
  multiline?: boolean
  placeholder?: string
  suffix?: string
  inputMode?: 'text' | 'decimal' | 'numeric' | 'tel'
  width?: number | string
  /** Password field: masked on native, type=password on web. */
  secure?: boolean
  autoComplete?: string
  /** Fixed text before the input, e.g. '+84'. */
  prefix?: string
  /** Codes and OTPs: one digit width, spaced. */
  tabular?: boolean
  maxLength?: number
  disabled?: boolean
  onSubmit?: () => void
}) {
  const id = useId()
  const otp = autoComplete === 'one-time-code' || autoComplete === 'sms-otp'
  const Field = multiline ? TextArea : Input
  return (
    <YStack gap={6} width={width as number}>
      <Text render="label" htmlFor={id} fontFamily="$body" fontSize="$2" lineHeight="$2" fontWeight="500" color="$ink">
        {label}
      </Text>
      <XStack alignItems="center" gap={8}>
        {prefix ? <Caption>{prefix}</Caption> : null}
        <Field
          id={id}
          // htmlFor/id only links the label on the web; native screen readers need the name on the field itself.
          aria-label={label}
          flex={1}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          // Explicit: Tamagui's default falls back to $color4/$color5, which this theme does not define.
          placeholderTextColor="$inkSubtle"
          inputMode={inputMode}
          keyboardType={
            inputMode === 'decimal'
              ? 'decimal-pad'
              : inputMode === 'numeric'
                ? 'number-pad'
                : inputMode === 'tel'
                  ? 'phone-pad'
                  : 'default'
          }
          minHeight={multiline ? 96 : 44}
          fontFamily="$body"
          fontSize="$3"
          color="$ink"
          backgroundColor="$surface"
          borderWidth={1}
          borderColor={error ? '$danger' : { default: '$line', hover: '$lineStrong', focus: '$brand' }}
          outlineColor={{ focus: '$brandTint' }}
          outlineWidth={{ focus: 3 }}
          outlineStyle={{ focus: 'solid' }}
          borderRadius={14}
          paddingHorizontal={12}
          aria-invalid={!!error}
          type={secure ? 'password' : undefined}
          secureTextEntry={secure}
          autoComplete={autoComplete as never}
          textContentType={otp ? 'oneTimeCode' : undefined}
          fontVariant={(tabular ? ['tabular-nums'] : undefined) as never}
          letterSpacing={tabular ? 2 : undefined}
          maxLength={maxLength}
          disabled={disabled}
          opacity={disabled ? 0.6 : 1}
          onSubmitEditing={onSubmit ? () => onSubmit() : undefined}
        />
        {suffix ? <Caption>{suffix}</Caption> : null}
      </XStack>
      {error ? (
        <Caption color="$danger" role="alert">
          {error}
        </Caption>
      ) : hint ? (
        <Caption>{hint}</Caption>
      ) : null}
    </YStack>
  )
}

/** Parse "38,5" or "38.5". Returns undefined for anything that is not a number. */
export function parseDecimal(s: string): number | undefined {
  const n = Number(s.trim().replace(',', '.').replace('−', '-'))
  return s.trim() === '' || Number.isNaN(n) ? undefined : n
}

/** Square checkbox with its label; the whole row is the 44px hit area. */
export function Checkbox({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: ReactNode
  disabled?: boolean
}) {
  const toggle = () => !disabled && onChange(!checked)
  return (
    <XStack
      role="checkbox"
      aria-checked={checked}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : 0}
      onPress={toggle}
      {...{
        onKeyDown: (e: { key: string; preventDefault?: () => void }) => {
          if (e.key !== ' ' && e.key !== 'Enter') return
          e.preventDefault?.()
          toggle()
        },
      }}
      cursor={disabled ? 'not-allowed' : 'pointer'}
      opacity={disabled ? 0.6 : 1}
      minHeight={44}
      gap={10}
      alignItems="center"
      borderRadius={6}
      {...focusRing}
    >
      <YStack
        width={18}
        height={18}
        borderRadius={5}
        flexShrink={0}
        alignItems="center"
        justifyContent="center"
        borderWidth={1}
        borderColor={checked ? '$brand' : '$lineStrong'}
        backgroundColor={checked ? '$brand' : '$surface'}
      >
        {checked && (
          <Text fontSize={11} lineHeight="11px" fontWeight="600" color="$surface" aria-hidden>
            ✓
          </Text>
        )}
      </YStack>
      <Body small flex={1}>
        {label}
      </Body>
    </XStack>
  )
}

/** Toggleable option. Selected state is shown by fill and weight, not colour alone. */
export function Chip({
  selected,
  onPress,
  children,
  tone = 'brand',
  role = 'checkbox',
  disabled,
}: {
  selected: boolean
  onPress: () => void
  children: ReactNode
  tone?: 'brand' | 'danger'
  role?: 'checkbox' | 'radio'
  disabled?: boolean
}) {
  return (
    <XStack
      role={role}
      aria-checked={selected}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : 0}
      onPress={disabled ? undefined : onPress}
      cursor={disabled ? 'not-allowed' : 'pointer'}
      opacity={disabled ? 0.5 : 1}
      minHeight={{ default: 32, touchable: 44 }}
      paddingHorizontal={14}
      alignItems="center"
      gap={6}
      borderRadius={9999}
      borderWidth={1}
      borderColor={selected ? `$${tone}` : '$line'}
      backgroundColor={
        selected ? (tone === 'danger' ? '$dangerSoft' : '$brandSoft') : { default: '$surface', hover: '$paper' }
      }
      {...focusRing}
    >
      {selected && (
        <Text fontSize={13} lineHeight="13px" fontWeight="600" color={`$${tone}`} aria-hidden>
          ✓
        </Text>
      )}
      <Text
        fontFamily="$body"
        fontSize={{ default: '$2', touchable: 15 }}
        lineHeight={{ default: '$2', touchable: '20px' }}
        fontWeight={selected ? '600' : '400'}
        color={selected ? `$${tone}` : '$ink'}
      >
        {children}
      </Text>
    </XStack>
  )
}

/** One choice out of a few, all visible. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[]
  value?: T
  onChange: (v: T) => void
  label: string
}) {
  return (
    <XStack
      role="radiogroup"
      aria-label={label}
      backgroundColor="$surfaceMuted"
      borderWidth={1}
      borderColor="$line"
      borderRadius={10}
      padding={3}
      gap={2}
      alignSelf="flex-start"
      flexWrap="wrap"
      maxWidth="100%"
      flexShrink={1}
      minWidth={0}
    >
      {options.map((o) => {
        const on = o.value === value
        return (
          <XStack
            key={o.value}
            role="radio"
            aria-checked={on}
            tabIndex={0}
            onPress={() => onChange(o.value)}
            cursor="pointer"
            minHeight={{ default: 32, touchable: 44 }}
            paddingHorizontal={12}
            alignItems="center"
            borderRadius={8}
            backgroundColor={on ? '$surface' : { default: 'transparent', hover: '$line' }}
            boxShadow={on ? '0 1px 2px rgba(15,28,42,0.08)' : undefined}
            {...focusRing}
            outlineOffset={-2}
          >
            <Text
              fontFamily="$body"
              fontSize={{ default: '$2', touchable: 15 }}
              lineHeight={{ default: '$2', touchable: '20px' }}
              fontWeight={on ? '600' : '500'}
              color={on ? '$brand' : '$inkMuted'}
            >
              {o.label}
            </Text>
          </XStack>
        )
      })}
    </XStack>
  )
}

/**
 * Section tabs for long records, as pills in a white track. The count says what waits behind a tab;
 * it is red (tone 'danger') only for open clinical problems, neutral for work to do.
 * `fill` stretches the track to the row and keeps it on one line (narrow screens).
 */
export function TabBar<T extends string>({
  tabs,
  value,
  onChange,
  fill,
}: {
  tabs: { value: T; label: string; count?: number; tone?: 'neutral' | 'danger' }[]
  value: T
  onChange: (v: T) => void
  fill?: boolean
}) {
  return (
    <XStack
      role="tablist"
      backgroundColor="$surface"
      borderRadius={15}
      padding={fill ? 3 : 4}
      gap={fill ? 2 : 4}
      flexWrap={fill ? 'nowrap' : 'wrap'}
      alignSelf={fill ? 'stretch' : 'flex-start'}
      boxShadow="0 6px 18px rgba(40, 62, 110, 0.06)"
      borderWidth={1}
      borderColor="$line"
    >
      {tabs.map((t) => {
        const on = t.value === value
        const danger = t.tone === 'danger'
        const badge = fill ? 18 : 20
        return (
          <XStack
            key={t.value}
            role="tab"
            aria-selected={on}
            tabIndex={0}
            onPress={() => onChange(t.value)}
            cursor="pointer"
            height={{ default: 32, touchable: 44 }}
            paddingHorizontal={fill ? 6 : 14}
            gap={fill ? 4 : 8}
            alignItems="center"
            // fill: grow from content width (basis auto), not equal cells, so long labels keep room for a badge
            {...(fill ? { flexGrow: 1, flexShrink: 1, minWidth: 0, justifyContent: 'center' } : {})}
            borderRadius={11}
            backgroundColor={on ? '$brand' : { default: 'transparent', hover: '$surfaceMuted' }}
            boxShadow={on ? '0 1px 2px rgba(15,28,42,0.08)' : undefined}
            outlineColor={{ 'focus-visible': '$brand' }}
            outlineWidth={{ 'focus-visible': 2 }}
            outlineStyle={{ 'focus-visible': 'solid' }}
            outlineOffset={2}
          >
            <Text
              fontFamily="$body"
              fontSize="$2"
              lineHeight="$2"
              fontWeight={on ? '600' : '500'}
              color={on ? '$surface' : '$inkMuted'}
              numberOfLines={fill ? 1 : undefined}
            >
              {t.label}
            </Text>
            {t.count ? (
              <YStack
                minWidth={badge}
                height={badge}
                paddingHorizontal={fill ? 4 : 5}
                borderRadius={9999}
                alignItems="center"
                justifyContent="center"
                flexShrink={0}
                backgroundColor={on ? 'rgba(255,255,255,0.25)' : danger ? '$dangerSoft' : '$surfaceMuted'}
              >
                <Num
                  scale="small"
                  fontSize={11}
                  lineHeight="13px"
                  fontWeight="600"
                  color={on ? '$surface' : danger ? '$danger' : '$inkMuted'}
                >
                  {t.count}
                </Num>
              </YStack>
            ) : null}
          </XStack>
        )
      })}
    </XStack>
  )
}

/** Pill search box with a leading icon, as in the reference. */
export function SearchField({
  value,
  onChangeText,
  placeholder,
  label,
  width,
}: {
  value: string
  onChangeText: (v: string) => void
  placeholder: string
  label: string
  width?: number | string
}) {
  return (
    <XStack
      alignItems="center"
      gap={10}
      minHeight={{ default: 40, touchable: 44 }}
      paddingHorizontal={14}
      borderRadius={14}
      backgroundColor="$surface"
      boxShadow="0 6px 18px rgba(40, 62, 110, 0.06)"
      width={width as number}
      borderWidth={1}
      borderColor="$line"
    >
      <Icon as={Search} size={18} color="$inkSubtle" />
      <Input
        flex={1}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="$inkSubtle"
        aria-label={label}
        fontFamily="$body"
        fontSize={{ default: '$2', touchable: '$3' }}
        color="$ink"
        backgroundColor="transparent"
        borderWidth={0}
        outlineWidth={0}
        minHeight={{ default: 38, touchable: 44 }}
      />
    </XStack>
  )
}
