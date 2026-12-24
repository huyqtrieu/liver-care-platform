'use client'

import type { IdentityCheck, IdMatch, Patient, ReadIdentity } from '@liver-care/core'
import { Caption, Heading, Pill, Surface } from '@liver-care/ui'
import { Text, XStack, YStack } from 'tamagui'

const verdict: Record<IdMatch, { label: string; tint: 'stable' | 'neutral' | 'danger' }> = {
  match: { label: 'Khớp', tint: 'stable' },
  unsure: { label: 'Không ghi', tint: 'neutral' },
  mismatch: { label: 'Không khớp', tint: 'danger' },
}

// 'yyyy-mm-dd' as printed, without a Date round trip that could shift the day.
const day = (d: string) => d.slice(0, 10).split('-').reverse().join('/')

/** Identity verdict first: the sheet's patient block next to the record, field by field. */
export function IdentityCard({
  patient,
  identity,
  check,
}: {
  patient: Pick<Patient, 'name' | 'dob' | 'code'>
  identity?: ReadIdentity
  check: IdentityCheck
}) {
  const rows = [
    { label: 'Họ tên', sheet: identity?.name, record: patient.name, v: check.name },
    {
      label: 'Ngày sinh',
      sheet: identity?.dob ? day(identity.dob) : identity?.birthYear ? `Năm sinh ${identity.birthYear}` : undefined,
      record: day(patient.dob),
      v: check.dob,
    },
    { label: 'Mã', sheet: identity?.code, record: patient.code, v: check.code, outside: check.codeOutside },
  ]
  return (
    <Surface padding={16} gap={6}>
      <Heading>Đối chiếu người bệnh</Heading>
      <XStack gap={12} paddingVertical={2}>
        <Caption width={72} fontWeight="600" display={{ default: 'none', xl: 'flex' }}>
          Mục
        </Caption>
        <Caption flex={1} fontWeight="600">
          Trên phiếu
        </Caption>
        <Caption flex={1} fontWeight="600">
          Hồ sơ
        </Caption>
        <YStack width={96} />
      </XStack>
      {rows.map((r) => (
        <XStack
          key={r.label}
          columnGap={12}
          alignItems="center"
          // Narrow cards: the item name sits above its two values, so a name or a date stays on one line.
          flexWrap={{ default: 'wrap', xl: 'nowrap' }}
          paddingVertical={{ default: 4, xl: 0 }}
          minHeight={32}
          borderTopWidth={1}
          borderColor="$line"
        >
          <Caption width={{ default: '100%', xl: 72 }}>{r.label}</Caption>
          <Text flex={1} fontFamily="$body" fontSize="$2" color={r.sheet ? '$ink' : '$inkSubtle'}>
            {r.sheet ?? '—'}
          </Text>
          <Text flex={1} fontFamily="$body" fontSize="$2" color="$inkMuted">
            {r.record}
          </Text>
          <YStack width={96} alignItems="flex-start">
            {/* Another lab's PID is printed but cannot be compared: say so instead of "Không ghi". */}
            {r.outside ? (
              <Caption>Mã của nơi xét nghiệm khác</Caption>
            ) : (
              <Pill tint={verdict[r.v].tint}>{verdict[r.v].label}</Pill>
            )}
          </YStack>
        </XStack>
      ))}
    </Surface>
  )
}
