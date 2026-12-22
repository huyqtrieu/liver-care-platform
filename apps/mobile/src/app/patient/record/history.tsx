import { api, fmt, historyCountLabel, type MedicalHistory, type Patient } from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  Field,
  Notice,
  Num,
  Skeleton,
  Surface,
  TextField,
  useMe,
  useOptimistic,
  useQuery,
} from '@liver-care/ui'
import { useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { useCan, usePid } from '@/lib/session'

type Counts = Pick<MedicalHistory, keyof typeof historyCountLabel>

function Stepper({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const btn = (text: string, next: number, aria: string) => (
    <Btn
      size="sm"
      tone="secondary"
      width={44}
      paddingHorizontal={0}
      aria-label={aria}
      onPress={() => onChange(next)}
      disabled={next < 0}
    >
      {text}
    </Btn>
  )
  return (
    <XStack alignItems="center" justifyContent="space-between" paddingVertical={8} gap={12}>
      <Body flex={1}>{label}</Body>
      <XStack alignItems="center" gap={10}>
        {btn('−', value - 1, `Giảm ${label.toLowerCase()}`)}
        <Num scale="large" fontSize="$5" lineHeight="$5" width={32} textAlign="center" aria-live="polite">
          {value}
        </Num>
        {btn('+', value + 1, `Tăng ${label.toLowerCase()}`)}
      </XStack>
    </XStack>
  )
}

export default function History() {
  const pid = usePid()
  const q = useQuery(() => api.patient(pid), [pid])
  const canEdit = useCan('profile:edit')
  const me = useMe()
  const opt = useOptimistic(q.data, q.setData as (p: Patient) => void)
  const p = q.data
  const [draft, setDraft] = useState<MedicalHistory & { conditionsText: string; surgeriesText: string }>()

  const startEdit = () =>
    p &&
    setDraft({
      ...p.history,
      conditionsText: p.history.conditions.join('\n'),
      surgeriesText: p.history.surgeries.join('\n'),
    })
  const lines = (s: string) =>
    s
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean)

  const save = () => {
    if (!p || !draft) return
    const { conditionsText, surgeriesText, updatedAt: _u, updatedBy: _b, ...rest } = draft
    const history = { ...rest, conditions: lines(conditionsText), surgeries: lines(surgeriesText) }
    setDraft(undefined)
    // The API stamps updatedBy from the session; the optimistic copy mirrors it.
    opt.run(
      {
        ...p,
        history: { ...history, updatedAt: new Date().toISOString(), updatedBy: me?.name ?? p.history.updatedBy },
      },
      () => api.updateHistory(p.id, history),
    )
  }

  return (
    <Page>
      <ScreenHeader
        back="Hồ sơ"
        title="Tiền sử bệnh"
        description={p ? `Cập nhật ${fmt.date(p.history.updatedAt)} bởi ${p.history.updatedBy}` : 'Đang tải'}
      />
      {opt.error && <Notice text={`${opt.error} Tiền sử cũ đã được giữ lại.`} onClose={opt.clearError} />}

      {!p ? (
        <Skeleton height={260} borderRadius={22} />
      ) : draft ? (
        <YStack gap={20}>
          <TextField
            label="Bệnh đã được chẩn đoán"
            value={draft.conditionsText}
            onChangeText={(conditionsText) => setDraft({ ...draft, conditionsText })}
            multiline
            hint="Mỗi dòng một bệnh, ghi như trong toa thuốc hoặc giấy ra viện."
          />
          <TextField
            label="Phẫu thuật, thủ thuật"
            value={draft.surgeriesText}
            onChangeText={(surgeriesText) => setDraft({ ...draft, surgeriesText })}
            multiline
            hint="Mỗi dòng một lần, kèm tháng năm nếu nhớ."
          />
          <TextField
            label="Dị ứng"
            value={draft.allergies}
            onChangeText={(allergies) => setDraft({ ...draft, allergies })}
          />
          <Surface paddingHorizontal={16} paddingVertical={8}>
            {(Object.keys(historyCountLabel) as (keyof Counts)[]).map((k) => (
              <Stepper
                key={k}
                label={historyCountLabel[k]}
                value={draft[k]}
                onChange={(n) => setDraft({ ...draft, [k]: Math.max(0, n) })}
              />
            ))}
          </Surface>
          <XStack gap={12}>
            <Btn onPress={save}>Lưu tiền sử</Btn>
            <Btn tone="quiet" onPress={() => setDraft(undefined)}>
              Hủy
            </Btn>
          </XStack>
        </YStack>
      ) : (
        <>
          {/* Diagnosis, surgery and allergies first; counts follow, right-aligned so they read as one column. */}
          <Surface padding={16} gap={14}>
            <Field label="Bệnh đã được chẩn đoán">
              <YStack gap={2}>
                {p.history.conditions.length ? (
                  p.history.conditions.map((c) => <Body key={c}>{c}</Body>)
                ) : (
                  <Body muted>Chưa ghi nhận</Body>
                )}
              </YStack>
            </Field>
            <Field label="Phẫu thuật, thủ thuật">
              <YStack gap={2}>
                {p.history.surgeries.length ? (
                  p.history.surgeries.map((c) => <Body key={c}>{c}</Body>)
                ) : (
                  <Body muted>Chưa ghi nhận</Body>
                )}
              </YStack>
            </Field>
            <Field label="Dị ứng">{p.history.allergies}</Field>
          </Surface>
          <Surface padding={16} gap={10}>
            {(Object.keys(historyCountLabel) as (keyof Counts)[]).map((k) => {
              const v = p.history[k]
              return (
                <XStack key={k} justifyContent="space-between" alignItems="baseline">
                  <Body>{historyCountLabel[k]}</Body>
                  <XStack alignItems="baseline" gap={4}>
                    {/* Zero counts are muted so the events that happened stand out. */}
                    <Num
                      scale="large"
                      fontSize="$5"
                      lineHeight="$5"
                      minWidth={28}
                      textAlign="right"
                      tone={v ? undefined : 'muted'}
                      fontWeight={v ? '600' : '400'}
                    >
                      {v}
                    </Num>
                    <Caption>lần</Caption>
                  </XStack>
                </XStack>
              )
            })}
          </Surface>
          {canEdit && (
            <YStack gap={6}>
              <Btn tone="secondary" alignSelf="flex-start" onPress={startEdit}>
                Cập nhật tiền sử
              </Btn>
              <Caption>Bác sĩ xem lại mọi thay đổi ở lần khám tới.</Caption>
            </YStack>
          )}
        </>
      )}
    </Page>
  )
}
