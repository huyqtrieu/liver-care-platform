'use client'

import type { StaffApproval } from '@liver-care/contracts'
import { fmt, roleLabel } from '@liver-care/core'
import { Body, Btn, Caption, Notice, SectionHead, Surface, useQuery } from '@liver-care/ui'
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { BffError } from '@/lib/client/fetch'
import { decideApproval, staffApprovals } from '@/lib/client/staff'

const KIND: Record<StaffApproval['kind'], string> = {
  invite: 'Lời mời tài khoản',
  teams: 'Gán nhóm điều trị',
  mfaReset: 'Đặt lại xác thực 2 bước',
}
// What approving does, said before the click (FR-901): the head is the second person.
const EFFECT: Record<StaffApproval['kind'], string> = {
  invite: 'Duyệt thì liên kết kích hoạt được gửi qua SMS.',
  teams: 'Duyệt thì nhóm của người này thay bằng nhóm trên; quyền xem hồ sơ đổi theo.',
  mfaReset: 'Duyệt thì mọi phiên của người này kết thúc và liên kết cài lại được gửi qua SMS.',
}

/**
 * FR-901 (M2-L14, L15a): requests that wait for the head (`staff:approve`) — clinical invites, team sets, MFA
 * resets. Nothing shows when the list is empty.
 */
export function RealStaffApprovals() {
  const list = useQuery(() => staffApprovals())
  const [busy, setBusy] = useState<string>()
  const [error, setError] = useState<string>()
  const [unsent, setUnsent] = useState<string>()
  const decide = async (a: StaffApproval, approve: boolean) => {
    setBusy(a.id)
    setError(undefined)
    try {
      const result = await decideApproval(a.id, approve)
      if (result?.link === 'failed') setUnsent(a.target.name)
      list.setData({ data: (list.data?.data ?? []).filter((x) => x.id !== a.id) })
    } catch (e) {
      setError(
        e instanceof BffError && e.status === 409
          ? 'Đề nghị này đã được quyết định. Tải lại danh sách.'
          : e instanceof BffError && e.status === 403
            ? 'Bạn không duyệt được đề nghị do chính mình tạo hoặc đề nghị về chính mình.'
            : 'Không lưu được quyết định. Thử lại.',
      )
    } finally {
      setBusy(undefined)
    }
  }
  // Kept when the last request leaves the list: the head still has to tell an admin.
  const unsentNotice = unsent && (
    <Notice
      tone="caution"
      text={`${unsent}: Đã duyệt, chưa gửi được link. Quản trị có thể gửi lại.`}
      onClose={() => setUnsent(undefined)}
    />
  )
  if (list.loading || !list.data?.data.length)
    return list.error ? <Notice text={list.error} onRetry={list.reload} /> : unsentNotice || null
  return (
    <YStack gap={10}>
      {unsentNotice}
      <SectionHead title="Chờ trưởng khoa duyệt" count={list.data.data.length} />
      {error && <Notice text={error} onClose={() => setError(undefined)} />}
      <Surface overflow="hidden">
        {list.data.data.map((a, i) => (
          <XStack
            key={a.id}
            paddingHorizontal={16}
            paddingVertical={10}
            gap={12}
            alignItems="center"
            flexWrap="wrap"
            borderTopWidth={i ? 1 : 0}
            borderColor="$line"
          >
            <YStack flex={1} minWidth={220} gap={2}>
              <Body small strong>
                {KIND[a.kind]}: {a.target.name} ({roleLabel[a.target.role]})
              </Body>
              {a.teams && (
                <Body small>
                  Nhóm mới: {a.teams.length ? a.teams.map((t) => t.name).join(', ') : 'không thuộc nhóm nào'}
                </Body>
              )}
              <Caption>
                {a.target.username} · đề nghị bởi {a.requestedBy.name ?? 'không rõ'} · {fmt.ago(a.requestedAt)}
              </Caption>
              <Caption>{EFFECT[a.kind]}</Caption>
            </YStack>
            <XStack gap={8}>
              <Btn size="sm" onPress={() => decide(a, true)} disabled={busy === a.id}>
                Duyệt
              </Btn>
              <Btn size="sm" tone="secondary" onPress={() => decide(a, false)} disabled={busy === a.id}>
                Từ chối
              </Btn>
            </XStack>
          </XStack>
        ))}
      </Surface>
    </YStack>
  )
}
