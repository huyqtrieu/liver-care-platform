import { api, linkLevelLabel, type Patient } from '@liver-care/core'
import {
  Avatar,
  Btn,
  Caption,
  Disclosure,
  EmptyState,
  Notice,
  Pill,
  SkeletonList,
  Surface,
  TextField,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { Users } from 'lucide-react-native'
import { useState } from 'react'
import { YStack } from 'tamagui'
import { ListRow } from '@/lib/ListRow'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { useCan, usePid } from '@/lib/session'
import { isSelf, who } from '@/lib/who'

/** "Anh Thành" / "Chị Hoa": how a relative refers to the adult patient who granted them access. */
const owner = (p: Pick<Patient, 'name' | 'sex'>, start = false) =>
  `${p.sex === 'nam' ? (start ? 'Anh' : 'anh') : start ? 'Chị' : 'chị'} ${p.name.trim().split(/\s+/).pop()}`

/** Pessimistic: the row disappears only after the server confirms. */
function Revoke({ linkId, onDone, whom }: { linkId: string; onDone: () => void; whom: string }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const revoke = async () => {
    setBusy(true)
    setError(undefined)
    try {
      await api.revokeLink(linkId, reason)
      onDone()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }
  return (
    <Disclosure label="Thu hồi">
      <YStack gap={12} alignSelf="stretch">
        <TextField
          label="Lý do thu hồi"
          value={reason}
          onChangeText={setReason}
          placeholder={`Ví dụ: không còn chăm sóc ${whom}`}
          disabled={busy}
          error={error}
        />
        <Btn tone="danger" alignSelf="flex-start" onPress={revoke} disabled={busy || !reason.trim()}>
          {busy ? 'Đang thu hồi' : 'Thu hồi quyền xem'}
        </Btn>
      </YStack>
    </Disclosure>
  )
}

export default function Relatives() {
  const me = useMe()
  const pid = usePid()
  const canManage = useCan('link:manage')
  const q = useQuery(async () => {
    const [p, links] = await Promise.all([api.patient(pid), api.links(pid)])
    return { p, links }
  }, [pid])

  const mine = me?.links.find((l) => l.patientId === pid)
  const authorised = mine?.basis === 'authorised'
  const p = q.data?.p
  // An authorised relative sees only their own row (the api filters too); owners see everyone else.
  const rows = q.data?.links.filter(
    (l) =>
      (l.status === 'active' || l.status === 'pending') && (authorised ? l.userId === me?.id : l.userId !== me?.id),
  )

  const intro = !p
    ? 'Đang tải'
    : authorised && mine
      ? `${owner(p, true)} cho phép bạn: ${linkLevelLabel[mine.level]}. Chỉ ${owner(p)} thay đổi được.`
      : isSelf(p)
        ? `Những người ${who(p)} cho phép xem hồ sơ`
        : `Người nhà cùng theo dõi hồ sơ của ${who(p)}`

  return (
    <Page onRefresh={q.refresh}>
      <ScreenHeader back="Hồ sơ" title="Người nhà" description={intro} />
      {q.error ? (
        <Notice text={q.error} onRetry={q.reload} />
      ) : !rows ? (
        <SkeletonList rows={2} label="Đang tải người nhà" />
      ) : !rows.length ? (
        <EmptyState
          icon={Users}
          title="Chưa có người nhà nào được cấp quyền."
          body="Muốn thêm người nhà, hãy cùng họ đến quầy điều dưỡng của khoa, mang theo giấy tờ tùy thân."
        />
      ) : (
        <Surface overflow="hidden">
          {rows.map((l, i) => (
            <ListRow
              key={l.id}
              first={!i}
              leading={<Avatar name={l.userName} size={44} />}
              title={authorised ? `${l.userName} (bạn)` : l.userName}
              sub={`${l.relation} · ${l.phoneMasked}`}
              trailing={
                <Pill tint={l.status === 'pending' ? 'caution' : 'neutral'}>
                  {l.status === 'pending' ? 'Chờ xác minh' : linkLevelLabel[l.level]}
                </Pill>
              }
            >
              {/* Self links are never revoked here; only owners (self, guardian, legal rep) see the action. */}
              {canManage && !authorised && l.basis !== 'self' ? (
                <Revoke linkId={l.id} onDone={q.reload} whom={p ? who(p) : 'người bệnh'} />
              ) : null}
            </ListRow>
          ))}
        </Surface>
      )}
      {canManage && !authorised && !!rows?.length && (
        <Caption>Muốn thêm người nhà, hãy cùng họ đến quầy điều dưỡng của khoa, mang theo giấy tờ tùy thân.</Caption>
      )}
      {authorised ? <Caption>Muốn đổi quyền, hãy nhờ {p ? owner(p) : 'người bệnh'} báo với khoa.</Caption> : null}
    </Page>
  )
}
