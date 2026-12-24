import { Search } from 'lucide-react-native'
import { type ReactNode, useId, useState } from 'react'
import { Input, Text, TextArea, XStack, YStack } from 'tamagui'
import { Notice } from './feedback'
import { Avatar, Body, Btn, Caption, Icon, Num, Surface } from './primitives'

const focusRing = {
  outlineColor: { 'focus-visible': '$brand' },
  outlineWidth: { 'focus-visible': 2 },
  outlineStyle: { 'focus-visible': 'solid' },
  outlineOffset: 2,
} as const

/** The label of every field, also above chips and segments, which only name themselves to screen readers. */
export function FieldLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <Text
      render={htmlFor ? 'label' : 'span'}
      htmlFor={htmlFor}
      fontFamily="$body"
      fontSize="$2"
      lineHeight="$2"
      fontWeight="500"
      color="$ink"
    >
      {children}
    </Text>
  )
}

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
    <YStack gap={6} width={width as number} maxWidth="100%">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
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
          borderColor={error ? '$danger' : { default: '$control', hover: '$inkMuted', focus: '$brand' }}
          outlineColor={{ focus: '$brandTint' }}
          outlineWidth={{ focus: 3 }}
          outlineStyle={{ focus: 'solid' }}
          borderRadius={12}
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
      borderRadius={4}
      {...focusRing}
    >
      <YStack
        width={18}
        height={18}
        borderRadius={4}
        flexShrink={0}
        alignItems="center"
        justifyContent="center"
        borderWidth={1}
        borderColor={checked ? '$brand' : '$control'}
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
      paddingHorizontal={12}
      alignItems="center"
      gap={6}
      borderRadius={9999}
      borderWidth={1}
      borderColor={selected ? `$${tone}` : '$lineStrong'}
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
      borderRadius={12}
      padding={4}
      gap={4}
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
 * Section tabs for long records, in a white track; the open one is tinted so primary buttons stay the only solid fill. The count says what waits behind a tab;
 * it is red (tone 'danger') only for open clinical problems, neutral for work to do.
 * `fill` stretches the track to the row and keeps it on one line (narrow screens). `scroll` (web): below md the track is
 * one line that scrolls sideways, for more tabs than a phone can show.
 */
export function TabBar<T extends string>({
  tabs,
  value,
  onChange,
  fill,
  scroll,
}: {
  tabs: { value: T; label: string; count?: number; tone?: 'neutral' | 'danger' }[]
  value: T
  onChange: (v: T) => void
  fill?: boolean
  scroll?: boolean
}) {
  return (
    <XStack
      role="tablist"
      backgroundColor="$surface"
      borderRadius={12}
      padding={4}
      gap={4}
      flexWrap={fill ? 'nowrap' : scroll ? { default: 'nowrap', md: 'wrap' } : 'wrap'}
      maxWidth="100%"
      {...(scroll ? ({ overflowX: { default: 'auto', md: 'visible' } } as object) : {})}
      alignSelf={fill ? 'stretch' : 'flex-start'}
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
            paddingHorizontal={fill ? 6 : 12}
            gap={fill ? 4 : 8}
            alignItems="center"
            // fill: grow from content width (basis auto), not equal cells, so long labels keep room for a badge
            {...(fill ? { flexGrow: 1, flexShrink: 1, minWidth: 0, justifyContent: 'center' } : { flexShrink: 0 })}
            borderRadius={8}
            backgroundColor={on ? '$brandSoft' : { default: 'transparent', hover: '$surfaceMuted' }}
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
              color={on ? '$brand' : '$inkMuted'}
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
                backgroundColor={danger ? '$dangerSoft' : on ? '$surface' : '$surfaceMuted'}
              >
                <Num
                  scale="small"
                  fontSize={11}
                  lineHeight="13px"
                  fontWeight="600"
                  color={danger ? '$danger' : on ? '$brand' : '$inkMuted'}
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
      paddingHorizontal={12}
      borderRadius={12}
      backgroundColor="$surface"
      width={width as number}
      borderWidth={1}
      borderColor={{ default: '$control', 'focus-within': '$brand' }}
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
        paddingHorizontal={0}
        minHeight={{ default: 38, touchable: 44 }}
      />
    </XStack>
  )
}

/** Lock screen form of the web and the staff app (AF-15): the caller owns the lock, the API call and the error text. */
export function UnlockForm({
  name,
  text,
  error,
  busy,
  onUnlock,
  onSignOut,
  demo,
  wide,
}: {
  name: string
  text: string
  error?: string
  busy: boolean
  /** Settles when the attempt is over; the code is single-use, so it is cleared then. */
  onUnlock: (password: string, code: string) => Promise<void>
  onSignOut: () => void
  /** Demo builds only: the secrets to show under the form. */
  demo?: { password: string; totp: string }
  /** Centred card on a desktop page; without it the card fills the phone's width. */
  wide?: boolean
}) {
  const [pw, setPw] = useState('')
  const [code, setCode] = useState('')
  const submit = async () => {
    if (busy) return
    await onUnlock(pw, code)
    setCode('')
  }
  return (
    <Surface {...(wide ? { width: '100%', maxWidth: 380, padding: 24, gap: 12 } : { padding: 16, gap: 12 })}>
      <YStack alignItems="center" gap={wide ? 6 : 8}>
        <Avatar name={name} size={48} />
        <Body strong>{name}</Body>
        <Caption textAlign="center">{text}</Caption>
      </YStack>
      {error && <Notice text={error} />}
      <TextField
        label="Mật khẩu"
        value={pw}
        onChangeText={setPw}
        secure
        autoComplete="current-password"
        onSubmit={submit}
      />
      <TextField
        label="Mã xác thực"
        value={code}
        onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
        inputMode="numeric"
        tabular
        maxLength={6}
        autoComplete="one-time-code"
        onSubmit={submit}
      />
      <Btn onPress={submit} disabled={busy || !pw || code.length !== 6}>
        {busy ? 'Đang kiểm tra…' : 'Mở khóa'}
      </Btn>
      <Btn tone="quiet" size="sm" alignSelf="center" onPress={onSignOut}>
        Đăng nhập tài khoản khác
      </Btn>
      {demo && (
        <Caption textAlign="center">
          Thử: <Num scale="small">{demo.password}</Num> · <Num scale="small">{demo.totp}</Num>
        </Caption>
      )}
    </Surface>
  )
}
