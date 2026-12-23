'use client'

import { roleLabel } from '@liver-care/core'
import { Btn, Caption, Notice, Segmented, TextField } from '@liver-care/ui'
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { BffError } from '@/lib/client/fetch'
import { changeRole, setStaffStatus, unlockStaff } from '@/lib/client/staff'
import type { Staff } from './RealStaffList'

const ROLES: Staff['role'][] = ['doctor', 'nurse', 'head', 'admin']
const failure = (e: unknown) =>
  e instanceof BffError && e.details.some((d) => d.endsWith(':lastAdmin'))
    ? 'Hệ thống cần ít nhất một quản trị đang hoạt động.'
    : e instanceof BffError && e.status === 400
      ? 'Nhập lý do trước khi lưu.'
      : 'Không lưu được. Thử lại.'

/**
 * FR-901, FR-1008 (M2-L15b): what the admin changes directly — role, lock, deactivate, back to active — and the
 * automatic-lock release of M2-L2. Every change needs a reason except the role (audited either way).
 */
export function StaffActions({ staff: s, onDone }: { staff: Staff; onDone: () => void }) {
  const [role, setRole] = useState(s.role)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const locked = s.lockNeedsAdmin || (!!s.lockedUntil && new Date(s.lockedUntil) > new Date())
  const run = async (f: () => Promise<void>) => {
    setBusy(true)
    setError(undefined)
    try {
      await f()
      setReason('')
      onDone()
    } catch (e) {
      setError(failure(e))
    } finally {
      setBusy(false)
    }
  }
  if (s.status === 'invited') return <Caption>Tài khoản chưa kích hoạt.</Caption>
  const need = !reason.trim()

  return (
    <YStack gap={12} maxWidth={640}>
      {error && <Notice text={error} onClose={() => setError(undefined)} />}
      <YStack gap={6}>
        <Segmented
          label="Vai trò"
          options={ROLES.map((r) => ({ value: r, label: roleLabel[r] }))}
          value={role}
          onChange={setRole}
        />
        {role !== s.role && (
          <Btn size="sm" alignSelf="flex-start" disabled={busy} onPress={() => run(() => changeRole(s.id, role))}>
            {`Đổi sang ${roleLabel[role]}`}
          </Btn>
        )}
        <Caption>Đổi vai trò có hiệu lực ngay ở thao tác kế tiếp của người đó.</Caption>
      </YStack>
      <TextField
        label="Lý do (bắt buộc khi khóa, ngừng, mở lại)"
        value={reason}
        onChangeText={setReason}
        placeholder="Ví dụ: nghỉ phép dài ngày"
      />
      <XStack gap={8} flexWrap="wrap">
        {locked && (
          <Btn size="sm" tone="secondary" disabled={busy || need} onPress={() => run(() => unlockStaff(s.id, reason))}>
            Mở khóa đăng nhập
          </Btn>
        )}
        {s.status === 'active' && (
          <Btn
            size="sm"
            tone="secondary"
            disabled={busy || need}
            onPress={() => run(() => setStaffStatus(s.id, 'locked', reason))}
          >
            Khóa tài khoản
          </Btn>
        )}
        {s.status !== 'deactivated' && (
          <Btn
            size="sm"
            tone="danger"
            disabled={busy || need}
            onPress={() => run(() => setStaffStatus(s.id, 'deactivated', reason))}
          >
            Ngừng hoạt động
          </Btn>
        )}
        {s.status !== 'active' && (
          <Btn size="sm" disabled={busy || need} onPress={() => run(() => setStaffStatus(s.id, 'active', reason))}>
            Mở lại tài khoản
          </Btn>
        )}
      </XStack>
      <Caption>Khóa hoặc ngừng hoạt động kết thúc ngay mọi phiên đang mở của người này.</Caption>
    </YStack>
  )
}
