'use client'

import type { StaffList } from '@liver-care/contracts'
import { roleLabel } from '@liver-care/core'
import { Body, Btn, Caption, Chip, Heading, Notice, SkeletonList, Surface, useQuery } from '@liver-care/ui'
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { BffError } from '@/lib/client/fetch'
import { requestTeams, staffList } from '@/lib/client/staff'

type Staff = StaffList['data'][number]
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))

/**
 * FR-901/FR-902 (M2-L15a): the admin (`team:manage`) asks for a nurse's or doctor's new team set; nothing changes until
 * a head approves (then `access` applies it, and scope follows on the next request).
 */
export function TeamAssign({ teams }: { teams: { teamId: string; teamName: string }[] }) {
  const list = useQuery(() => staffList().catch(() => Promise.reject(new Error('Không tải được nhân sự. Thử lại.'))))
  const [draft, setDraft] = useState<Record<string, string[]>>({})
  const [sent, setSent] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState<string>()
  const [error, setError] = useState<string>()
  const clinical = (list.data?.data ?? []).filter(
    (s) => (s.role === 'nurse' || s.role === 'doctor') && s.status !== 'deactivated',
  )
  const send = async (s: Staff, teamIds: string[]) => {
    setBusy(s.id)
    setError(undefined)
    try {
      await requestTeams(s.id, teamIds)
      setSent({ ...sent, [s.id]: true })
    } catch (e) {
      setError(
        e instanceof BffError && e.status === 409
          ? `${s.name} đã có đề nghị gán nhóm đang chờ trưởng khoa duyệt.`
          : 'Không gửi được đề nghị. Thử lại.',
      )
    } finally {
      setBusy(undefined)
    }
  }

  return (
    <YStack gap={10}>
      <Heading>Gán nhân viên vào nhóm</Heading>
      <Caption>Thay đổi chỉ có hiệu lực sau khi trưởng khoa duyệt.</Caption>
      {error && <Notice text={error} onClose={() => setError(undefined)} />}
      {list.error ? (
        <Notice text={list.error} onRetry={list.reload} />
      ) : list.loading ? (
        <SkeletonList rows={3} label="Đang tải nhân sự" />
      ) : (
        <Surface overflow="hidden">
          {clinical.map((s, i) => {
            const chosen = draft[s.id] ?? s.teamIds
            return (
              <XStack
                key={s.id}
                paddingVertical={12}
                paddingHorizontal={16}
                gap={8}
                alignItems="center"
                flexWrap="wrap"
                borderTopWidth={i ? 1 : 0}
                borderColor="$line"
              >
                <YStack width={{ default: '100%', md: 200 }}>
                  <Body strong>{s.name}</Body>
                  <Caption>{roleLabel[s.role]}</Caption>
                </YStack>
                <XStack gap={8} flexWrap="wrap" flexShrink={1} role="group" aria-label={`Nhóm của ${s.name}`}>
                  {teams.map((t) => (
                    <Chip
                      key={t.teamId}
                      selected={chosen.includes(t.teamId)}
                      onPress={() =>
                        setDraft({
                          ...draft,
                          [s.id]: chosen.includes(t.teamId)
                            ? chosen.filter((x) => x !== t.teamId)
                            : [...chosen, t.teamId],
                        })
                      }
                    >
                      {t.teamName}
                    </Chip>
                  ))}
                </XStack>
                {sent[s.id] ? (
                  <Caption>Đã gửi đề nghị, chờ trưởng khoa duyệt.</Caption>
                ) : (
                  !same(chosen, s.teamIds) && (
                    <Btn size="sm" disabled={busy === s.id} onPress={() => send(s, chosen)}>
                      {busy === s.id ? 'Đang gửi…' : 'Gửi đề nghị'}
                    </Btn>
                  )
                )}
              </XStack>
            )
          })}
        </Surface>
      )}
    </YStack>
  )
}
