import { AlertCircle, AlertTriangle, ChevronDown, ChevronUp, Inbox, Info, type LucideIcon } from 'lucide-react-native'
import { type ReactNode, useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { Body, Btn, Caption, Heading, Icon, IconBadge } from './primitives'
import { Skeleton } from './skeleton'

/** Same geometry as a list row: avatar, two text lines, trailing number. */
export function SkeletonRow() {
  return (
    <XStack paddingVertical={10} paddingHorizontal={16} gap={12} alignItems="center">
      <Skeleton width={34} height={34} borderRadius={9999} />
      <YStack flex={1} gap={8}>
        <Skeleton width="40%" height={15} />
        <Skeleton width="65%" height={12} />
      </YStack>
      <Skeleton width={44} height={26} borderRadius={8} />
    </XStack>
  )
}

export function SkeletonList({ rows = 5, label = 'Đang tải' }: { rows?: number; label?: string }) {
  return (
    <YStack role="progressbar" aria-label={label} aria-busy>
      {Array.from({ length: rows }, (_, i) => (
        <YStack key={i} borderTopWidth={i ? 1 : 0} borderColor="$line">
          <SkeletonRow />
        </YStack>
      ))}
    </YStack>
  )
}

/**
 * Empty screens say what will appear here and how to get it there.
 * `compact` is for a sub-panel inside a card, so an empty panel is not the loudest block in its row.
 */
export function EmptyState({
  title,
  body,
  action,
  icon = Inbox,
  compact,
}: {
  title: string
  body: string
  action?: { label: string; onPress: () => void }
  icon?: LucideIcon
  compact?: boolean
}) {
  if (compact) {
    return (
      <YStack paddingVertical={14} paddingHorizontal={14} gap={2} alignItems="flex-start" alignSelf="stretch">
        <Body small strong>
          {title}
        </Body>
        <Caption>{body}</Caption>
        {action && (
          <Btn tone="quiet" size="sm" marginTop={4} onPress={action.onPress}>
            {action.label}
          </Btn>
        )}
      </YStack>
    )
  }
  return (
    <YStack paddingVertical={28} paddingHorizontal={24} gap={8} alignItems="center" alignSelf="center" maxWidth={460}>
      <IconBadge icon={icon} tint="neutral" size={48} />
      <Heading textAlign="center" marginTop={4}>
        {title}
      </Heading>
      <Body muted textAlign="center">
        {body}
      </Body>
      {action && (
        <Btn tone="secondary" size="sm" marginTop={6} onPress={action.onPress}>
          {action.label}
        </Btn>
      )}
    </YStack>
  )
}

const noticeTone = {
  danger: { bg: '$dangerSoft', text: '$danger', icon: AlertCircle, iconColor: '$danger' },
  caution: { bg: '$cautionSoft', text: '$caution', icon: AlertTriangle, iconColor: '$caution' },
  info: { bg: '$brandSoft', text: '$ink', icon: Info, iconColor: '$brand' },
} as const

/**
 * Inline banner. Default (danger) is for a failed write: states what was undone and offers a retry.
 * Only danger interrupts screen readers (role alert); caution and info are polite (role status).
 */
export function Notice({
  text,
  onRetry,
  onClose,
  tone = 'danger',
  action,
}: {
  // ReactNode so times and counts can sit in <Num> (pass the tone's colour, Num defaults to $ink).
  text: ReactNode
  onRetry?: () => void
  onClose?: () => void
  tone?: 'danger' | 'caution' | 'info'
  action?: { label: string; onPress: () => void }
}) {
  const t = noticeTone[tone]
  return (
    <XStack
      role={tone === 'danger' ? 'alert' : 'status'}
      backgroundColor={t.bg}
      borderRadius={12}
      paddingVertical={10}
      paddingHorizontal={14}
      gap={10}
      alignItems="center"
      flexWrap="wrap"
    >
      <Icon as={t.icon} size={18} color={t.iconColor} />
      <Body small flex={1} minWidth={180} color={t.text}>
        {text}
      </Body>
      {action && (
        <Btn tone="quiet" size="sm" onPress={action.onPress}>
          {action.label}
        </Btn>
      )}
      {onRetry && (
        <Btn tone="quiet" size="sm" onPress={onRetry}>
          Thử lại
        </Btn>
      )}
      {onClose && (
        <Btn tone="quiet" size="sm" onPress={onClose}>
          Đóng
        </Btn>
      )}
    </XStack>
  )
}

/** Progressive disclosure: the summary is always visible, details on request. */
export function Disclosure({
  label,
  openLabel,
  children,
  defaultOpen = false,
}: {
  label: string
  /** Label while open; default "Ẩn <label>". Pass it when that reads wrong, as for a question. */
  openLabel?: string
  children: ReactNode
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <YStack>
      <Btn
        tone="quiet"
        size="sm"
        alignSelf="flex-start"
        paddingHorizontal={8}
        marginLeft={-8}
        textAlign="left"
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        iconAfter={<Icon as={open ? ChevronUp : ChevronDown} size={16} color="$brand" />}
      >
        {open ? (openLabel ?? `Ẩn ${label[0].toLowerCase()}${label.slice(1)}`) : label}
      </Btn>
      {open && <YStack paddingTop={8}>{children}</YStack>}
    </YStack>
  )
}

export { Skeleton }
