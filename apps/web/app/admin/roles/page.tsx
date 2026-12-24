'use client'

import { api, grants, type Perm, permGroups, permLabel, type Role, roleLabel, sensitivePerms } from '@liver-care/core'
import { Caption, Icon, Notice, Num, Surface, useQuery } from '@liver-care/ui'
import { Check } from 'lucide-react-native'
import { Text, XStack, YStack } from 'tamagui'
import { PageHead, Shell } from '@/components/Shell'

const roles: Role[] = ['caregiver', 'nurse', 'doctor', 'head', 'admin']
// Only notes that add something to the permission's own label.
const sensitiveNote: Partial<Record<Perm, string>> = {
  'access:breakGlass': 'Mở hồ sơ ngoài nhóm, được ghi lại',
  // GAP-21 (M2-L7): proposed SRS 6.7 change, pending BA.
  'link:record': 'Nhân viên ghi nhận, không tự quyết; không có qua truy cập khẩn cấp',
  'consent:record': 'Nhân viên ghi nhận, không tự quyết; không có qua truy cập khẩn cấp',
}
const ROLE_W = 84
const roleCell = { width: ROLE_W, flexShrink: 0, alignItems: 'center' as const, justifyContent: 'center' as const }
const row = { paddingHorizontal: 20, gap: 8, alignItems: 'center' as const }

export default function RolesPage() {
  const staff = useQuery(() => api.staff())
  const count = (r: Role) => staff.data?.filter((u) => u.role === r).length

  return (
    <Shell>
      <PageHead
        title="Vai trò và quyền"
        description="Quyền được cố định trong hệ thống. Liên hệ nhóm phát triển để thay đổi."
      />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={48} gap={12} maxWidth={1100}>
        {staff.error && <Notice text={staff.error} onRetry={staff.reload} />}
        {/* No overflow hidden here: it would stop the header row from sticking. Phones scroll the table sideways instead. */}
        <YStack {...({ overflowX: { default: 'auto', md: 'visible' } } as object)}>
          <Surface role="table" aria-label="Quyền theo vai trò" minWidth={{ default: 680, md: 0 }}>
            <XStack
              role="row"
              {...row}
              position={'sticky' as never}
              top={0}
              zIndex={2}
              paddingVertical={12}
              backgroundColor="$surfaceMuted"
              borderBottomWidth={1}
              borderColor="$line"
              borderTopLeftRadius={12}
              borderTopRightRadius={12}
            >
              <Caption role="columnheader" flex={1} minWidth={200} fontWeight="600">
                Quyền
              </Caption>
              {roles.map((r) => (
                <YStack key={r} role="columnheader" {...roleCell} gap={2}>
                  <Caption fontWeight="600" textAlign="center" color="$ink" numberOfLines={2}>
                    {r === 'caregiver' ? 'Người bệnh, người nhà' : roleLabel[r]}
                  </Caption>
                  {/* Patient-side accounts are not staff; their count lives on another screen. */}
                  <Num scale="small" tone="muted">
                    {r === 'caregiver' ? '—' : (count(r) ?? '…')}
                  </Num>
                </YStack>
              ))}
            </XStack>

            {/* Static group headers: a reference table has nothing to hide, and 'Ẩn hồ sơ' read like a permission. */}
            {permGroups.map((g, gi) => (
              <YStack key={g.label} borderTopWidth={gi ? 1 : 0} borderColor="$line">
                <XStack {...row} paddingVertical={6} backgroundColor="$surfaceMuted">
                  <Caption fontWeight="600" color="$ink">
                    {g.label}
                  </Caption>
                </XStack>
                <YStack>
                  {g.perms.map((p) => {
                    const sensitive = sensitivePerms.includes(p)
                    return (
                      <XStack
                        key={p}
                        role="row"
                        {...row}
                        minHeight={36}
                        paddingVertical={4}
                        borderTopWidth={1}
                        borderColor="$line"
                      >
                        <YStack role="cell" flex={1} minWidth={200} gap={2}>
                          <XStack gap={8} alignItems="center">
                            {sensitive && (
                              <YStack
                                width={8}
                                height={8}
                                borderRadius={9999}
                                backgroundColor="$caution"
                                aria-label="Quyền nhạy cảm"
                              />
                            )}
                            <Text fontFamily="$body" fontSize="$2" lineHeight="$2" color="$ink" flexShrink={1}>
                              {permLabel[p]}
                            </Text>
                          </XStack>
                          {sensitive && sensitiveNote[p] ? (
                            <Caption paddingLeft={16}>{sensitiveNote[p]}</Caption>
                          ) : null}
                        </YStack>
                        {roles.map((r) => (
                          <YStack key={r} role="cell" {...roleCell}>
                            {grants[r].includes(p) ? (
                              <Icon as={Check} size={18} color="$brand" label={`${roleLabel[r]}: có`} />
                            ) : (
                              <Caption color="$inkSubtle" aria-label={`${roleLabel[r]}: không`}>
                                –
                              </Caption>
                            )}
                          </YStack>
                        ))}
                      </XStack>
                    )
                  })}
                </YStack>
              </YStack>
            ))}
          </Surface>
        </YStack>

        <YStack gap={4} paddingHorizontal={4}>
          <Caption>Chấm cam: quyền nhạy cảm, được xem xét trong nhật ký truy cập.</Caption>
          <Caption>
            Người nhà chỉ xem: chỉ xem hồ sơ và gọi video. Người nhà được ủy quyền: không mời người khác, không đổi đồng
            ý.
          </Caption>
        </YStack>
      </YStack>
    </Shell>
  )
}
