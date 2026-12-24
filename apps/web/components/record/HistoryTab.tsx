'use client'

import type { PatientSummary } from '@liver-care/contracts'
import { api, can, fmt, type MedicalHistory, type NoteKind, noteKindLabel, type Patient } from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  EmptyState,
  Field,
  Notice,
  Num,
  SectionHead,
  Segmented,
  SkeletonList,
  Surface,
  TextField,
  useMe,
  useOptimistic,
  useQuery,
} from '@liver-care/ui'
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { REAL_AUTH } from '@/lib/mode'
import { ReportHistory } from '../alerts/ReportDetail'
import { RecordPicker } from './RecordPicker'

const COUNTS: { key: 'giBleeds' | 'endoscopies' | 'cholangitis' | 'severeAdmissions'; label: string }[] = [
  { key: 'giBleeds', label: 'Xuất huyết tiêu hóa' },
  { key: 'endoscopies', label: 'Nội soi' },
  { key: 'cholangitis', label: 'Nhiễm trùng đường mật' },
  { key: 'severeAdmissions', label: 'Nhập viện vì nặng' },
]

/** GAP-28 bridge: this record is sample data, so the real one is picked here (M5-L8b, FR-204). */
function RealReports() {
  const [patient, setPatient] = useState<PatientSummary>()
  return (
    <Surface padding={16} gap={12}>
      <SectionHead title="Báo cáo trên hệ thống" />
      <RecordPicker selected={patient} onSelect={setPatient} />
      {patient && <ReportHistory key={patient.id} patientId={patient.id} />}
    </Surface>
  )
}

export function HistoryTab({ patient, onChanged }: { patient: Patient; onChanged: () => void }) {
  return (
    <XStack gap={16} flexDirection={{ default: 'column', lg: 'row' }} alignItems="flex-start">
      <YStack flex={{ default: 'none', lg: 2 }} gap={12} width="100%">
        {REAL_AUTH && <RealReports />}
        <NotesPanel patient={patient} />
      </YStack>
      <YStack flex={{ default: 'none', lg: 1 }} gap={12} width="100%" minWidth={300}>
        <HistoryPanel patient={patient} onChanged={onChanged} />
      </YStack>
    </XStack>
  )
}

function Stepper({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <XStack justifyContent="space-between" alignItems="center" paddingVertical={6}>
      <Body small>{label}</Body>
      <XStack alignItems="center" gap={4}>
        <Btn
          tone="secondary"
          size="sm"
          width={{ default: 36, touchable: 44 }}
          paddingHorizontal={0}
          onPress={() => onChange(Math.max(0, value - 1))}
          aria-label={`Giảm ${label}`}
        >
          −
        </Btn>
        <Num width={36} textAlign="center" fontWeight="600">
          {value}
        </Num>
        <Btn
          tone="secondary"
          size="sm"
          width={{ default: 36, touchable: 44 }}
          paddingHorizontal={0}
          onPress={() => onChange(value + 1)}
          aria-label={`Tăng ${label}`}
        >
          +
        </Btn>
      </XStack>
    </XStack>
  )
}

function HistoryPanel({ patient, onChanged }: { patient: Patient; onChanged: () => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<MedicalHistory>(patient.history)
  const [conditions, setConditions] = useState(patient.history.conditions.join('\n'))
  const [error, setError] = useState<string>()
  const canEdit = can(useMe(), 'record:edit', patient)
  const h = patient.history
  const hasAllergy = !!h.allergies.trim() && !/^(chưa ghi nhận|không)$/i.test(h.allergies.trim())
  const zeroLabels = COUNTS.filter((c) => !h[c.key]).map((c) => c.label.toLowerCase())

  async function save() {
    const next = {
      ...draft,
      conditions: conditions
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    }
    setEditing(false)
    try {
      await api.updateHistory(patient.id, next)
      onChanged()
    } catch (e) {
      setError((e as Error).message)
      setEditing(true)
    }
  }

  return (
    <>
      <SectionHead
        title="Tiền căn"
        action={
          canEdit &&
          !editing && (
            <Btn
              tone="quiet"
              size="sm"
              onPress={() => (setDraft(h), setConditions(h.conditions.join('\n')), setEditing(true))}
            >
              Sửa
            </Btn>
          )
        }
      />
      {error && <Notice text={`${error} Tiền căn chưa được lưu.`} onClose={() => setError(undefined)} />}
      <Surface padding={16} gap={16}>
        {editing ? (
          <>
            <TextField
              label="Bệnh đã được chẩn đoán"
              hint="Mỗi dòng một bệnh"
              value={conditions}
              onChangeText={setConditions}
              multiline
            />
            <YStack>
              {COUNTS.map((c) => (
                <Stepper
                  key={c.key}
                  label={`Số lần ${c.label.toLowerCase()}`}
                  value={draft[c.key]}
                  onChange={(n) => setDraft({ ...draft, [c.key]: n })}
                />
              ))}
            </YStack>
            <TextField
              label="Dị ứng"
              value={draft.allergies}
              onChangeText={(v) => setDraft({ ...draft, allergies: v })}
            />
            <XStack gap={8}>
              <Btn onPress={save}>Lưu tiền căn</Btn>
              <Btn tone="quiet" onPress={() => setEditing(false)}>
                Hủy
              </Btn>
            </XStack>
          </>
        ) : (
          <>
            <Field label="Dị ứng">
              <Body fontWeight="600" color={hasAllergy ? '$danger' : '$inkMuted'}>
                {h.allergies || 'Chưa ghi nhận'}
              </Body>
            </Field>
            {/* Only events that happened get a row; the zeros collapse into one line. */}
            {zeroLabels.length < COUNTS.length && (
              <YStack>
                {COUNTS.filter((c) => h[c.key] > 0).map((c) => (
                  <XStack
                    key={c.key}
                    justifyContent="space-between"
                    alignItems="baseline"
                    paddingVertical={6}
                    borderTopWidth={1}
                    borderColor="$line"
                  >
                    <Body small>{c.label}</Body>
                    <XStack gap={4} alignItems="baseline">
                      <Num fontWeight="600">{h[c.key]}</Num>
                      <Caption>lần</Caption>
                    </XStack>
                  </XStack>
                ))}
              </YStack>
            )}
            {zeroLabels.length > 0 && <Caption>Chưa từng: {zeroLabels.join(', ')}</Caption>}
            <Field label="Bệnh đã được chẩn đoán">
              <YStack>
                {h.conditions.length ? (
                  h.conditions.map((c) => <Body key={c}>{c}</Body>)
                ) : (
                  <Body muted>Chưa ghi nhận</Body>
                )}
              </YStack>
            </Field>
            {h.surgeries.length > 0 && <Field label="Phẫu thuật, thủ thuật">{h.surgeries.join('; ')}</Field>}
            <Caption>
              Cập nhật {fmt.date(h.updatedAt)} bởi {h.updatedBy}
            </Caption>
          </>
        )}
      </Surface>
    </>
  )
}

const KINDS: NoteKind[] = ['benhSu', 'khamLamSang', 'chanDoan', 'keHoach']

function NotesPanel({ patient }: { patient: Patient }) {
  const q = useQuery(() => api.notes(patient.id), [patient.id])
  const { run, error, clearError } = useOptimistic(q.data, q.setData)
  const [kind, setKind] = useState<NoteKind>('khamLamSang')
  const [text, setText] = useState('')
  const [filter, setFilter] = useState<NoteKind | 'all'>('all')
  const [open, setOpen] = useState(false)
  const me = useMe()
  const canEdit = can(me, 'record:edit', patient)

  const add = () => {
    if (!text.trim() || !q.data || !me) return
    const draft = { patientId: patient.id, kind, text: text.trim() }
    setText('')
    setOpen(false)
    // The API stamps the author; the draft shows the signed-in name until it lands.
    run([{ ...draft, author: me.name, id: `tmp${Date.now()}`, at: new Date().toISOString() }, ...q.data], () =>
      api.addNote(draft),
    )
  }
  const shown = (q.data ?? []).filter((n) => filter === 'all' || n.kind === filter)
  // One visit's notes (same minute, same author) read as one block under one header.
  const groups: { key: string; notes: typeof shown }[] = []
  for (const n of shown) {
    const key = `${fmt.date(n.at)} ${fmt.time(n.at)}|${n.author}${n.id.startsWith('tmp') ? '|tmp' : ''}`
    if (groups.at(-1)?.key === key) groups.at(-1)!.notes.push(n)
    else groups.push({ key, notes: [n] })
  }

  return (
    <>
      <SectionHead
        title="Ghi chép khám"
        action={
          canEdit && !open ? (
            <Btn
              tone="secondary"
              size="sm"
              onPress={() => (setKind(filter !== 'all' ? filter : 'khamLamSang'), setOpen(true))}
            >
              Thêm ghi chép
            </Btn>
          ) : undefined
        }
      />
      {open && (
        <Surface padding={16} gap={12}>
          <Segmented
            label="Loại ghi chép"
            options={KINDS.map((k) => ({ value: k, label: noteKindLabel[k] }))}
            value={kind}
            onChange={setKind}
          />
          <TextField label={`Ghi ${noteKindLabel[kind].toLowerCase()}`} value={text} onChangeText={setText} multiline />
          <XStack gap={8}>
            <Btn onPress={add} disabled={!text.trim()}>
              Lưu ghi chép
            </Btn>
            <Btn tone="quiet" onPress={() => (setOpen(false), setText(''))}>
              Hủy
            </Btn>
          </XStack>
        </Surface>
      )}
      {error && <Notice text={`${error} Ghi chép vừa nhập đã bị gỡ khỏi danh sách.`} onClose={clearError} />}
      <Surface overflow="hidden">
        <XStack padding={8} borderBottomWidth={1} borderColor="$line">
          <Segmented
            label="Lọc ghi chép"
            options={[
              { value: 'all' as const, label: 'Tất cả' },
              ...KINDS.map((k) => ({ value: k, label: noteKindLabel[k] })),
            ]}
            value={filter}
            onChange={setFilter}
          />
        </XStack>
        {q.loading && !q.data ? (
          <SkeletonList rows={3} />
        ) : shown.length === 0 ? (
          <EmptyState
            title="Chưa có ghi chép"
            body={
              filter !== 'all'
                ? `Chưa có ghi chép loại ${noteKindLabel[filter].toLowerCase()}. Chọn Tất cả để xem các loại khác.`
                : canEdit
                  ? 'Bấm Thêm ghi chép để ghi khám lâm sàng, chẩn đoán và kế hoạch điều trị. Ghi chép mới nhất hiện đầu tiên.'
                  : 'Ghi khám lâm sàng, chẩn đoán và kế hoạch điều trị sẽ hiện ở đây, mới nhất trước.'
            }
          />
        ) : (
          groups.map((g, gi) => {
            const [first] = g.notes
            const tmp = first.id.startsWith('tmp')
            return (
              <YStack
                key={first.id}
                paddingVertical={10}
                paddingHorizontal={16}
                gap={6}
                borderTopWidth={gi ? 1 : 0}
                borderColor="$line"
                opacity={tmp ? 0.6 : 1}
              >
                <Caption>
                  {fmt.date(first.at)} {fmt.time(first.at)}, {first.author}
                  {tmp ? ', đang lưu' : ''}
                </Caption>
                {g.notes.map((n) => (
                  <XStack key={n.id} gap={12} alignItems="baseline">
                    <Caption width={112} flexShrink={0} fontWeight="600" color="$inkMuted">
                      {noteKindLabel[n.kind]}
                    </Caption>
                    <Body flex={1} flexBasis={0} minWidth={0}>
                      {n.text}
                    </Body>
                  </XStack>
                ))}
              </YStack>
            )
          })
        )}
      </Surface>
    </>
  )
}
