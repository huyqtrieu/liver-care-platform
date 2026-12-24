'use client'

import {
  api,
  type Consent,
  type ConsentKind,
  can,
  consentLabel,
  fmt,
  type LinkBasis,
  linkBasisLabel,
  linkLevelLabel,
  type Patient,
  type PatientLink,
} from '@liver-care/core'
import {
  Avatar,
  Body,
  Btn,
  Caption,
  Chip,
  Disclosure,
  EmptyState,
  FieldLabel,
  Notice,
  Num,
  Pill,
  SectionHead,
  Segmented,
  SkeletonList,
  Surface,
  TextField,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'

const RELATIONS = ['Bản thân', 'Mẹ', 'Bố', 'Vợ/Chồng', 'Con', 'Anh/Chị/Em', 'Khác']
// What staff checked at the counter, worded as the paper in hand (rows use linkBasisLabel).
const BASIS: { value: LinkBasis; label: string }[] = [
  { value: 'self', label: 'Người bệnh tự dùng' },
  { value: 'guardian', label: 'Giấy khai sinh / giám hộ' },
  { value: 'authorised', label: 'Người bệnh đồng ý trực tiếp' },
  { value: 'legalRep', label: 'Quyết định đại diện pháp lý' },
]
const STATUS: Partial<Record<PatientLink['status'], string>> = {
  pending: 'Chờ xác minh',
  invited: 'Đã mời',
  reconfirm: 'Cần xác nhận lại',
}
const KINDS: ConsentKind[] = ['care', 'aiReading', 'research']

/**
 * Who may use the app for this patient (spec §12.11, §6.1 A). Every write is pessimistic:
 * rows change only after the api confirms. Staff RECORD the subject's decision (`link:record`, GAP-21, M2-L7); the api
 * re-checks it; [backend] must too,
 * and revoking must also end that relative's sessions for this patient.
 */
export function FamilyAccessCard({ patient }: { patient: Patient }) {
  const links = useQuery(() => api.links(patient.id), [patient.id])
  const consents = useQuery(() => api.consents(patient.id), [patient.id])
  const manage = can(useMe(), 'link:record', patient)
  const shown = links.data?.filter((l) => l.status !== 'revoked' && l.status !== 'expired') ?? []

  // Latest decision per kind.
  const latest = KINDS.map((k) =>
    (consents.data ?? [])
      .filter((c) => c.kind === k)
      .reduce<Consent | undefined>((a, c) => (!a || c.at > a.at ? c : a), undefined),
  )
  const newest = latest.reduce<Consent | undefined>((a, c) => (c && (!a || c.at > a.at) ? c : a), undefined)

  return (
    <YStack gap={12}>
      <SectionHead title="Người nhà và quyền truy cập" count={shown.length || undefined} />
      <Surface overflow="hidden">
        {links.loading && !links.data ? (
          <SkeletonList rows={2} />
        ) : links.error ? (
          <YStack padding={14}>
            <Notice text={links.error} onRetry={links.reload} />
          </YStack>
        ) : shown.length === 0 ? (
          <EmptyState compact title="Chưa có người nhà" body="Chưa có người nhà nào được cấp quyền." />
        ) : (
          shown.map((l, i) => (
            <LinkRow
              key={l.id}
              link={l}
              first={i === 0}
              manage={manage && l.basis !== 'self'}
              onRevoked={links.reload}
            />
          ))
        )}
        <XStack
          paddingVertical={10}
          paddingHorizontal={14}
          gap={8}
          borderTopWidth={1}
          borderColor="$line"
          flexWrap="wrap"
          alignItems="baseline"
        >
          <Caption fontWeight="600">Đồng ý</Caption>
          {consents.loading && !consents.data ? (
            <Caption>Đang tải…</Caption>
          ) : !newest ? (
            <Caption>Chưa ghi nhận</Caption>
          ) : (
            <>
              <Body small>
                {KINDS.map((k, i) => `${consentLabel[k]} ${latest[i]?.granted ? '✓' : '✗'}`).join(' · ')}
              </Body>
              <Caption>
                {newest.noticeVersion} · {fmt.date(newest.at)}
              </Caption>
            </>
          )}
        </XStack>
      </Surface>
      {manage && <AddLink patient={patient} onAdded={links.reload} />}
    </YStack>
  )
}

// manage is false on the patient's own row: revoking 'self' would lock an adult out of their own record.
function LinkRow({
  link: l,
  first,
  manage,
  onRevoked,
}: {
  link: PatientLink & { userName: string; phoneMasked: string; userLocked?: boolean }
  first: boolean
  manage: boolean
  onRevoked: () => void
}) {
  const [reason, setReason] = useState('')
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function revoke() {
    setBusy(true)
    setError(undefined)
    try {
      await api.revokeLink(l.id, reason.trim())
      onRevoked()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <YStack paddingVertical={10} paddingHorizontal={14} gap={6} borderTopWidth={first ? 0 : 1} borderColor="$line">
      <XStack gap={12} alignItems="center" flexWrap="wrap">
        <Avatar name={l.userName} size={36} />
        <YStack flex={1} minWidth={160} gap={2}>
          <Body small strong>
            {l.userName} · {l.relation}
          </Body>
          <Caption>{linkBasisLabel[l.basis]}</Caption>
        </YStack>
        <Num scale="small" tone="muted">
          {l.phoneMasked}
        </Num>
        <Pill>{linkLevelLabel[l.level]}</Pill>
        {STATUS[l.status] && <Pill tint="caution">{STATUS[l.status]}</Pill>}
        {l.userLocked && <Pill tint="caution">Tài khoản tạm khóa</Pill>}
        {manage && (
          <Btn tone="quiet" size="sm" aria-expanded={open} onPress={() => setOpen(!open)}>
            {open ? 'Đóng' : 'Thu hồi'}
          </Btn>
        )}
      </XStack>
      {manage && open && (
        <YStack gap={10} paddingTop={4}>
          <TextField
            label="Lý do thu hồi"
            value={reason}
            onChangeText={setReason}
            placeholder="Ví dụ: người bệnh yêu cầu"
          />
          {error && <Notice text={error} onClose={() => setError(undefined)} />}
          <Btn tone="secondary" size="sm" alignSelf="flex-start" disabled={!reason.trim() || busy} onPress={revoke}>
            {busy ? 'Đang thu hồi…' : `Thu hồi quyền của ${l.userName}`}
          </Btn>
        </YStack>
      )}
    </YStack>
  )
}

function AddLink({ patient, onAdded }: { patient: Patient; onAdded: () => void }) {
  const pid = patient.id
  // Defaults follow age: a child's parent is a guardian; an adult's relative is authorised by the patient.
  // The 18-year line is an open decision; api.addLink enforces the same rule.
  const adult = fmt.ageMonths(patient.dob) >= 216
  const [name, setName] = useState('')
  const [relation, setRelation] = useState(adult ? 'Vợ/Chồng' : 'Mẹ')
  const [phone, setPhone] = useState('')
  const [level, setLevel] = useState<'full' | 'view'>('full')
  const [basis, setBasis] = useState<LinkBasis>(adult ? 'authorised' : 'guardian')
  const [evidence, setEvidence] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const needEvidence = basis === 'guardian' || basis === 'legalRep'
  const phoneOk = /^0\d{9}$/.test(phone.replace(/\s/g, ''))
  const valid = name.trim() && phoneOk && (!needEvidence || evidence.trim())

  async function add() {
    setBusy(true)
    setError(undefined)
    try {
      await api.addLink(pid, { name, phone, relation, basis, level, evidence: needEvidence ? evidence : undefined })
      setName('')
      setPhone('')
      setEvidence('')
      onAdded()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Disclosure label="Thêm người nhà">
      <Surface padding={14} gap={12} maxWidth={760}>
        <TextField label="Họ tên" value={name} onChangeText={setName} />
        <YStack gap={6}>
          <FieldLabel>Quan hệ</FieldLabel>
          <XStack gap={6} flexWrap="wrap">
            {RELATIONS.map((r) => (
              <Chip key={r} role="radio" selected={relation === r} onPress={() => setRelation(r)}>
                {r}
              </Chip>
            ))}
          </XStack>
        </YStack>
        <TextField
          label="Số điện thoại"
          value={phone}
          onChangeText={setPhone}
          inputMode="tel"
          autoComplete="tel"
          width={220}
          error={phone && !phoneOk ? 'Cần 10 số, bắt đầu bằng 0.' : undefined}
        />
        <YStack gap={6}>
          <FieldLabel>Quyền</FieldLabel>
          <Segmented
            label="Quyền"
            options={[
              { value: 'full', label: linkLevelLabel.full },
              { value: 'view', label: linkLevelLabel.view },
            ]}
            value={level}
            onChange={setLevel}
          />
        </YStack>
        <YStack gap={6}>
          <FieldLabel>Căn cứ</FieldLabel>
          <Segmented
            label="Căn cứ"
            options={BASIS.filter((b) => (adult ? b.value !== 'guardian' : b.value !== 'self'))}
            value={basis}
            onChange={setBasis}
          />
        </YStack>
        {needEvidence && (
          <TextField
            label="Ghi chú giấy tờ"
            hint="Bắt buộc. Giấy tờ đã đối chiếu, ví dụ số giấy khai sinh"
            value={evidence}
            onChangeText={setEvidence}
          />
        )}
        {error && <Notice text={error} onClose={() => setError(undefined)} />}
        <Btn tone="secondary" size="sm" alignSelf="flex-start" disabled={!valid || busy} onPress={add}>
          {busy ? 'Đang thêm…' : 'Thêm'}
        </Btn>
      </Surface>
    </Disclosure>
  )
}
