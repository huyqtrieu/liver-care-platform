import { type ConsentKind, consentLabel } from '@liver-care/core'
import { Body, Surface } from '@liver-care/ui'
import { Switch, XStack, YStack } from 'tamagui'

const about: Record<ConsentKind, string> = {
  care: 'Bắt buộc để khoa theo dõi',
  aiReading: 'Máy đọc kết quả xét nghiệm bạn tải lên; điều dưỡng hoặc bác sĩ kiểm tra trước khi lưu vào hồ sơ.',
  research: 'Dữ liệu đã bỏ tên được dùng cho nghiên cứu của khoa.',
}

/** The consent switches (research is post-V1 and rejected by the api, FR-1601, so not offered), shared by first login (activate) and Quyền riêng tư. Care is locked on. */
export function ConsentRows({
  value,
  onChange,
  disabled,
}: {
  value: Record<ConsentKind, boolean>
  onChange: (kind: Exclude<ConsentKind, 'care'>, granted: boolean) => void
  disabled?: boolean
}) {
  return (
    <Surface overflow="hidden">
      {(['care', 'aiReading'] as const).map((k, i) => {
        const locked = k === 'care'
        const on = locked || value[k]
        return (
          <XStack
            key={k}
            paddingHorizontal={16}
            paddingVertical={12}
            gap={12}
            minHeight={56}
            alignItems="center"
            borderTopWidth={i ? 1 : 0}
            borderTopColor="$line"
          >
            <YStack flex={1} gap={4}>
              <Body strong>{consentLabel[k]}</Body>
              <Body small muted>
                {about[k]}
              </Body>
              {k === 'aiReading' && !on ? (
                <Body small color="$caution">
                  Tài liệu tải lên sẽ do nhân viên nhập tay, kết quả có thể chậm hơn.
                </Body>
              ) : null}
            </YStack>
            {/* Explicit sizes: the size-token path collapses the track to a dot. */}
            <Switch
              checked={on}
              onCheckedChange={(v) => !locked && onChange(k as Exclude<ConsentKind, 'care'>, v)}
              disabled={locked || disabled}
              aria-label={consentLabel[k]}
              width={44}
              height={26}
              padding={2}
              borderRadius={9999}
              borderWidth={0}
              backgroundColor={on ? '$brand' : '$control'}
              opacity={locked || disabled ? 0.6 : 1}
              hitSlop={11}
              cursor={locked || disabled ? 'not-allowed' : 'pointer'}
            >
              <Switch.Thumb width={22} height={22} borderRadius={9999} backgroundColor="$surface" />
            </Switch>
          </XStack>
        )
      })}
    </Surface>
  )
}
