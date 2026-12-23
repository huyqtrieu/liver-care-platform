'use client'

import type { UncoveredPatients } from '@liver-care/contracts'
import { hasPerm } from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  EmptyState,
  Heading,
  Notice,
  Num,
  Pill,
  Segmented,
  SkeletonList,
  Surface,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { PageHead, Shell } from '@/components/Shell'
import { BffError } from '@/lib/client/fetch'
import { assignTeam, teamCoverage, uncoveredPatients } from '@/lib/client/teams'
import { TeamAssign } from './TeamAssign'

/**
 * /admin/teams on the real API (M2-L11). Every team with its active nurses/doctors and patient count (head, admin);
 * the head also gets the patients of teams nobody active covers, with a move to a covered team (FR-902). The report is
 * a measure proposed for HZ-58 beyond SRS (owner decision 2026-12-22 — pending PO + CSO). The admin asks for team
 * changes here; a head approves them (M2-L15a).
 */
export function RealTeamCoverage() {
  const me = useMe()
  const head = hasPerm(me, 'patient:assign')
  const failed = (what: string) => () => Promise.reject(new Error(`Không tải được ${what}. Thử lại.`))
  const coverage = useQuery(() => teamCoverage().catch(failed('danh sách nhóm')), [])
  const uncovered = useQuery(
    () => (head ? uncoveredPatients().catch(failed('danh sách người bệnh')) : Promise.resolve(undefined)),
    [head],
  )
  const covered = coverage.data?.data.filter((t) => t.activeClinicalStaff > 0) ?? []
  const reload = () => {
    coverage.reload()
    uncovered.reload()
  }

  return (
    <Shell need="report:view">
      <PageHead
        title="Nhóm điều trị"
        description="Nhóm không còn bác sĩ hay điều dưỡng đang hoạt động thì người bệnh của nhóm không ai mở được hồ sơ"
      />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={48} gap={16} maxWidth={1280}>
        {coverage.error ? (
          <Notice text={coverage.error} onRetry={coverage.reload} />
        ) : coverage.loading ? (
          <SkeletonList rows={4} label="Đang tải nhóm" />
        ) : (
          <Surface overflow="hidden">
            {coverage.data?.data.map((t) => (
              <XStack
                key={t.teamId}
                padding={14}
                gap={12}
                alignItems="center"
                borderBottomWidth={1}
                borderColor="$line"
              >
                <YStack flex={1}>
                  <Body strong>{t.teamName}</Body>
                  <Caption>
                    <Num scale="small">{t.patientCount}</Num> người bệnh
                  </Caption>
                </YStack>
                {t.activeClinicalStaff === 0 ? (
                  <Pill tint="danger">Không còn nhân viên lâm sàng</Pill>
                ) : (
                  <Caption>
                    <Num scale="small">{t.activeClinicalStaff}</Num> bác sĩ, điều dưỡng đang hoạt động
                  </Caption>
                )}
              </XStack>
            ))}
          </Surface>
        )}
        {hasPerm(me, 'team:manage') && coverage.data && (
          <TeamAssign teams={coverage.data.data.map((t) => ({ teamId: t.teamId, teamName: t.teamName }))} />
        )}
        {head && (
          <Uncovered
            data={uncovered.data}
            error={uncovered.error}
            loading={uncovered.loading}
            targets={covered}
            onRetry={uncovered.reload}
            onMoved={reload}
          />
        )}
      </YStack>
    </Shell>
  )
}

function Uncovered({
  data,
  error,
  loading,
  targets,
  onRetry,
  onMoved,
}: {
  data?: UncoveredPatients
  error?: string
  loading: boolean
  targets: { teamId: string; teamName: string }[]
  onRetry: () => void
  onMoved: () => void
}) {
  const [target, setTarget] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string>()
  const [failure, setFailure] = useState<string>()
  const move = async (p: { id: string; version: number }) => {
    const teamId = target[p.id]
    if (!teamId) return
    setBusy(p.id)
    setFailure(undefined)
    try {
      await assignTeam(p.id, { teamId, version: p.version })
      onMoved()
    } catch (e) {
      setFailure(
        e instanceof BffError && e.code === 'VERSION_CONFLICT'
          ? 'Hồ sơ vừa được người khác thay đổi. Danh sách đã tải lại, hãy chọn lại.'
          : 'Không chuyển được nhóm. Thử lại.',
      )
      if (e instanceof BffError && e.code === 'VERSION_CONFLICT') onMoved()
    } finally {
      setBusy(undefined)
    }
  }
  const patients = data?.data.flatMap((t) => t.patients.map((p) => ({ ...p, teamName: t.teamName }))) ?? []

  return (
    <YStack gap={10}>
      <Heading>Người bệnh chưa có nhóm phụ trách</Heading>
      {failure && <Notice text={failure} onClose={() => setFailure(undefined)} />}
      {error ? (
        <Notice text={error} onRetry={onRetry} />
      ) : loading ? (
        <SkeletonList rows={2} label="Đang tải người bệnh" />
      ) : !patients.length ? (
        <EmptyState title="Không có" body="Mọi người bệnh đều thuộc nhóm còn bác sĩ hoặc điều dưỡng đang hoạt động." />
      ) : (
        <Surface overflow="hidden">
          {patients.map((p) => (
            <YStack key={p.id} padding={14} gap={10} borderBottomWidth={1} borderColor="$line">
              <XStack gap={12} alignItems="center">
                <YStack flex={1}>
                  <Body strong>{p.name}</Body>
                  <Caption>
                    {p.code} · {p.teamName}
                  </Caption>
                </YStack>
              </XStack>
              {targets.length ? (
                <XStack gap={10} flexWrap="wrap" alignItems="center">
                  <Segmented
                    label={`Chuyển ${p.code} sang nhóm`}
                    value={target[p.id]}
                    onChange={(v) => setTarget({ ...target, [p.id]: v })}
                    options={targets.map((t) => ({ value: t.teamId, label: t.teamName }))}
                  />
                  <Btn size="sm" onPress={() => move(p)} disabled={!target[p.id] || busy === p.id}>
                    {busy === p.id ? 'Đang chuyển…' : 'Chuyển nhóm'}
                  </Btn>
                </XStack>
              ) : (
                <Caption>Chưa có nhóm nào còn nhân viên lâm sàng đang hoạt động để chuyển sang.</Caption>
              )}
            </YStack>
          ))}
        </Surface>
      )}
    </YStack>
  )
}
