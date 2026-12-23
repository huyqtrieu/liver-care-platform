'use client'

import { api, type CareTeam, normName, roleLabel, type StaffUser } from '@liver-care/core'
import {
  Avatar,
  Body,
  Btn,
  Caption,
  EmptyState,
  Heading,
  IconButton,
  Notice,
  Num,
  SearchField,
  Skeleton,
  Surface,
  TextField,
  useOptimistic,
  useQuery,
} from '@liver-care/ui'
import { Plus, Users, X } from 'lucide-react-native'
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { PageHead, Shell } from '@/components/Shell'
import { RealTeamCoverage } from '@/components/teams/RealTeamCoverage'
import { REAL_AUTH } from '@/lib/mode'

type Team = CareTeam & { patientCount: number }

// Two cards per row on lg: half the row minus half the 16px gap.
const cardWidth = { default: '100%', lg: 'calc(50% - 8px)' } as never

export default function Page() {
  return REAL_AUTH ? <RealTeamCoverage /> : <TeamsPage />
}

function TeamsPage() {
  const teams = useQuery(() => api.teams())
  // All statuses, so a locked member still shows in its team; only active doctors and nurses can be added.
  const staff = useQuery(() => api.staff())
  const { run, error, clearError } = useOptimistic(teams.data, teams.setData)
  const [draft, setDraft] = useState<string>()

  const save = (t: Team) =>
    run(
      teams.data!.map((x) => (x.id === t.id ? t : x)),
      () => api.saveTeam(t),
    )
  const loadError = teams.error ?? staff.error

  return (
    <Shell>
      <PageHead
        title="Nhóm điều trị"
        description="Bác sĩ và điều dưỡng chỉ xem được người bệnh thuộc nhóm của mình"
        action={
          <Btn icon={Plus} onPress={() => setDraft('')} disabled={draft !== undefined}>
            Tạo nhóm
          </Btn>
        }
      />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={48} gap={16} maxWidth={1280}>
        {error && <Notice text={`${error} Thay đổi nhóm đã được hoàn lại.`} onClose={clearError} />}
        {loadError ? (
          <Notice text={loadError} onRetry={() => (teams.reload(), staff.reload())} />
        ) : teams.loading || staff.loading ? (
          <XStack flexWrap="wrap" gap={16} role="progressbar" aria-label="Đang tải nhóm điều trị" aria-busy>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} width={cardWidth} height={140} borderRadius={20} />
            ))}
          </XStack>
        ) : !teams.data?.length && draft === undefined ? (
          <Surface>
            <EmptyState
              icon={Users}
              title="Chưa có nhóm điều trị"
              body="Tạo nhóm rồi thêm bác sĩ, điều dưỡng. Người bệnh được giao cho nhóm ở hồ sơ người bệnh."
              action={{ label: 'Tạo nhóm đầu tiên', onPress: () => setDraft('') }}
            />
          </Surface>
        ) : (
          <XStack flexWrap="wrap" gap={16} alignItems="flex-start">
            {draft !== undefined && (
              <DraftCard
                onCancel={() => setDraft(undefined)}
                onSaved={(t) => {
                  teams.setData([...(teams.data ?? []), { ...t, patientCount: 0 }])
                  setDraft(undefined)
                }}
              />
            )}
            {teams.data!.map((t) => (
              <TeamCard key={t.id} team={t} staff={staff.data ?? []} onSave={save} />
            ))}
          </XStack>
        )}
        <Caption>Trưởng khoa chuyển nhóm cho người bệnh bằng nút Chuyển nhóm trong hồ sơ.</Caption>
      </YStack>
    </Shell>
  )
}

/** A new team needs a server id before members can be added, so creation waits for the save. */
function DraftCard({ onCancel, onSaved }: { onCancel: () => void; onSaved: (t: CareTeam) => void }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string>()
  const submit = async () => {
    setBusy(true)
    setErr(undefined)
    try {
      onSaved(await api.saveTeam({ name, memberIds: [] }))
    } catch (e) {
      setErr((e as Error).message)
      setBusy(false)
    }
  }
  return (
    <Surface width={cardWidth} padding={20} gap={12}>
      <TextField
        label="Tên nhóm"
        value={name}
        onChangeText={setName}
        placeholder="Ví dụ: Ghép gan người lớn"
        error={err}
        onSubmit={submit}
      />
      <XStack gap={8}>
        <Btn tone="secondary" size="sm" onPress={submit} disabled={busy}>
          {busy ? 'Đang lưu…' : 'Lưu'}
        </Btn>
        <Btn tone="quiet" size="sm" onPress={onCancel} disabled={busy}>
          Hủy
        </Btn>
      </XStack>
    </Surface>
  )
}

function TeamCard({ team, staff, onSave }: { team: Team; staff: StaffUser[]; onSave: (t: Team) => void }) {
  const [name, setName] = useState<string>()
  const [q, setQ] = useState('')
  const [confirm, setConfirm] = useState<StaffUser>()
  const members = team.memberIds.map((id) => staff.find((s) => s.id === id)).filter((s): s is StaffUser => !!s)
  const needle = normName(q, false)
  const hits = needle
    ? staff
        .filter(
          (s) =>
            s.status === 'active' &&
            (s.role === 'doctor' || s.role === 'nurse') &&
            !team.memberIds.includes(s.id) &&
            normName(s.name, false).includes(needle),
        )
        .slice(0, 5)
    : []

  const remove = (s: StaffUser) => {
    setConfirm(undefined)
    onSave({ ...team, memberIds: team.memberIds.filter((m) => m !== s.id) })
  }
  // Without a doctor, only the head of department still sees the team's patients.
  const leavesNoDoctor = (s: StaffUser) =>
    team.patientCount > 0 && s.role === 'doctor' && !members.some((m) => m.id !== s.id && m.role === 'doctor')
  const askRemove = (s: StaffUser) => (leavesNoDoctor(s) ? setConfirm(s) : remove(s))
  const rename = () => {
    if (name?.trim() && name.trim() !== team.name) onSave({ ...team, name: name.trim() })
    setName(undefined)
  }

  return (
    <Surface width={cardWidth} padding={20} gap={14}>
      <XStack gap={12} alignItems="flex-start" justifyContent="space-between">
        {name === undefined ? (
          <YStack flex={1} gap={2} minWidth={0}>
            <Heading>{team.name}</Heading>
            <XStack gap={4} alignItems="baseline">
              <Num scale="small">{team.patientCount}</Num>
              <Caption>người bệnh</Caption>
            </XStack>
          </YStack>
        ) : (
          <YStack flex={1}>
            <TextField label="Tên nhóm" value={name} onChangeText={setName} onSubmit={rename} />
          </YStack>
        )}
        {name === undefined ? (
          <Btn tone="quiet" size="sm" onPress={() => setName(team.name)}>
            Đổi tên
          </Btn>
        ) : (
          <Btn tone="quiet" size="sm" marginTop={26} onPress={rename}>
            Lưu
          </Btn>
        )}
      </XStack>

      <YStack>
        {members.length === 0 ? (
          <Caption paddingVertical={8}>Nhóm chưa có thành viên.</Caption>
        ) : (
          members.map((s, i) => (
            <XStack
              key={s.id}
              gap={12}
              alignItems="center"
              paddingVertical={8}
              borderTopWidth={i ? 1 : 0}
              borderColor="$line"
            >
              <Avatar name={s.name} size={36} />
              <YStack flex={1} minWidth={0}>
                <Body small strong numberOfLines={1}>
                  {s.name}
                </Body>
                <Caption>
                  {s.status === 'active' ? roleLabel[s.role] : `${roleLabel[s.role]} · tài khoản không hoạt động`}
                </Caption>
              </YStack>
              <IconButton icon={X} label={`Bỏ ${s.name} khỏi nhóm`} onPress={() => askRemove(s)} />
            </XStack>
          ))
        )}
      </YStack>

      {confirm && leavesNoDoctor(confirm) && (
        <Notice
          tone="caution"
          text={`Nhóm sẽ không còn bác sĩ. ${team.patientCount} người bệnh chỉ còn trưởng khoa xem được.`}
          action={{ label: 'Vẫn bỏ', onPress: () => remove(confirm) }}
          onClose={() => setConfirm(undefined)}
        />
      )}

      <YStack gap={6}>
        <SearchField
          value={q}
          onChangeText={setQ}
          placeholder="Thêm thành viên: tên bác sĩ, điều dưỡng"
          label={`Thêm thành viên vào ${team.name}`}
        />
        {needle && !hits.length ? <Caption>Không có bác sĩ hay điều dưỡng phù hợp ngoài nhóm.</Caption> : null}
        {hits.map((s) => (
          <XStack
            key={s.id}
            role="button"
            tabIndex={0}
            aria-label={`Thêm ${s.name} vào nhóm`}
            onPress={() => {
              setQ('')
              onSave({ ...team, memberIds: [...team.memberIds, s.id] })
            }}
            cursor="pointer"
            gap={10}
            alignItems="center"
            paddingHorizontal={8}
            paddingVertical={6}
            borderRadius={12}
            backgroundColor={{ default: 'transparent', hover: '$surfaceMuted' }}
          >
            <Avatar name={s.name} size={30} />
            <Body small flex={1} numberOfLines={1}>
              {s.name}
            </Body>
            <Caption>{roleLabel[s.role]}</Caption>
          </XStack>
        ))}
      </YStack>
    </Surface>
  )
}
