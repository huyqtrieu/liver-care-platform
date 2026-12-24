'use client'

import { api, can, fmt, type Message, type Patient, score } from '@liver-care/core'
import {
  Avatar,
  Body,
  Btn,
  Caption,
  EmptyState,
  Icon,
  IconButton,
  Notice,
  SkeletonList,
  Surface,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { MessagesSquare, Paperclip, SendHorizontal } from 'lucide-react-native'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Input, Text, XStack, YStack } from 'tamagui'

/**
 * Family ↔ staff thread for one patient. Sent messages appear at once and are marked until saved.
 * `withContext` adds a header with clinical context for the inbox; the record tab already has one.
 */
export function Thread({
  patient,
  onSent,
  withContext,
}: {
  patient: Patient
  onSent?: () => void
  withContext?: boolean
}) {
  const router = useRouter()
  const q = useQuery(() => api.messages(patient.id), [patient.id])
  const [text, setText] = useState('')
  const [failed, setFailed] = useState<string>()
  const me = useMe()
  const self = patient.caregiver.relation === 'Bản thân'

  async function send(body = text.trim()) {
    if (!body || !q.data || !me) return
    const draft = { patientId: patient.id, text: body }
    // The API stamps sender and author; the bubble shows the signed-in name until it lands.
    const temp: Message = {
      ...draft,
      from: 'staff',
      author: me.name,
      id: `tmp${Date.now()}`,
      at: new Date().toISOString(),
      pending: true,
    }
    setText('')
    setFailed(undefined)
    q.setData((d) => [...(d ?? []), temp])
    try {
      const saved = await api.sendMessage(draft)
      q.setData((d) => [...(d ?? []).filter((m) => m.id !== temp.id), saved])
      onSent?.()
    } catch (_e) {
      q.setData((d) => (d ?? []).filter((m) => m.id !== temp.id))
      setFailed(body)
      setText(body)
    }
  }

  const s = score(patient)
  const now = new Date()
  const dayKey = (iso: string) => fmt.todayKey(new Date(iso))
  const today = fmt.todayKey(now)
  const yesterday = fmt.todayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
  const dayLabel = (iso: string) =>
    dayKey(iso) === today ? 'Hôm nay' : dayKey(iso) === yesterday ? 'Hôm qua' : fmt.date(iso)
  const waiting = q.data?.at(-1)?.from === 'caregiver'

  return (
    <Surface padding={14} gap={16} maxWidth={960}>
      {withContext && (
        <XStack gap={12} alignItems="center" paddingBottom={14} borderBottomWidth={1} borderColor="$line">
          <Avatar name={self ? patient.name : patient.caregiver.name} size={44} />
          <YStack flex={1}>
            <Text fontFamily="$body" fontSize="$3" fontWeight="600" color="$ink">
              {self ? patient.name : `${patient.caregiver.relation} ${patient.caregiver.name}`}
            </Text>
            <Caption>
              {self ? '' : `${patient.name}, `}
              {fmt.age(patient.dob)}
              {patient.transplantedAt ? ', sau ghép' : s ? `, ${s.kind} ${fmt.num(s.value)}` : ''}
            </Caption>
          </YStack>
          <Btn size="sm" tone="quiet" onPress={() => router.push(`/doctor/patients/${patient.id}?tab=tong-quan`)}>
            Hồ sơ
          </Btn>
        </XStack>
      )}
      {q.loading && !q.data ? (
        <SkeletonList rows={2} />
      ) : !q.data?.length ? (
        <EmptyState
          icon={MessagesSquare}
          title="Chưa có trao đổi"
          body={`Tin nhắn của ${self ? 'người bệnh' : 'gia đình'} và phản hồi của khoa hiện ở đây.${can(me, 'message:send', patient) ? ' Gửi lời nhắn đầu tiên bên dưới.' : ''}`}
        />
      ) : (
        <YStack>
          {q.data.map((m, i, all) => {
            const mine = m.from === 'staff'
            const prev = all[i - 1]
            const next = all[i + 1]
            const newDay = !prev || dayKey(prev.at) !== dayKey(m.at)
            const sameGroup = (x?: Message) => !!x && x.from === m.from && x.author === m.author
            const firstOfGroup = newDay || !sameGroup(prev)
            const lastOfGroup = !next || !sameGroup(next) || dayKey(next.at) !== dayKey(m.at)
            const unanswered = waiting && i === all.length - 1 && !m.pending
            return (
              <YStack key={m.id} marginTop={i === 0 ? 0 : firstOfGroup ? 14 : 4} gap={14}>
                {newDay && (
                  <Caption alignSelf="center" textAlign="center">
                    {dayLabel(m.at)}
                  </Caption>
                )}
                <YStack
                  alignSelf={mine ? 'flex-end' : 'flex-start'}
                  maxWidth="82%"
                  gap={4}
                  alignItems={mine ? 'flex-end' : 'flex-start'}
                >
                  <YStack
                    backgroundColor={mine ? '$brandSoft' : '$surface'}
                    borderWidth={mine ? 0 : 1}
                    borderColor="$line"
                    borderRadius={16}
                    borderBottomRightRadius={mine ? 4 : 16}
                    borderBottomLeftRadius={mine ? 16 : 4}
                    paddingVertical={12}
                    paddingHorizontal={16}
                    opacity={m.pending ? 0.6 : 1}
                    gap={8}
                  >
                    <Body>{m.text}</Body>
                    {m.photos ? (
                      <XStack
                        gap={8}
                        alignItems="center"
                        padding={10}
                        borderRadius={12}
                        backgroundColor={mine ? '$surface' : '$surfaceMuted'}
                      >
                        <Icon as={Paperclip} size={16} color="$brand" />
                        {/* shortcut: no photo viewer for messages yet, so no "Xem" button that does nothing. */}
                        <Body small flex={1} color="$ink">
                          {m.photos} ảnh đính kèm
                        </Body>
                      </XStack>
                    ) : null}
                  </YStack>
                  {(lastOfGroup || m.pending) && (
                    <XStack gap={6} alignItems="baseline">
                      {/* Several full-access relatives can write, so both sides carry the author's name. */}
                      <Caption>{m.pending ? 'đang gửi' : `${m.author} · ${fmt.time(m.at)}`}</Caption>
                      {unanswered && (
                        <Caption color="$caution" fontWeight="600">
                          · Chờ trả lời
                        </Caption>
                      )}
                    </XStack>
                  )}
                </YStack>
              </YStack>
            )
          })}
        </YStack>
      )}
      {failed && (
        <Notice
          text="Tin nhắn chưa gửi được. Nội dung vẫn ở ô soạn."
          onRetry={() => send(failed)}
          onClose={() => setFailed(undefined)}
        />
      )}
      {can(me, 'message:send', patient) && (
        <XStack
          gap={10}
          alignItems="center"
          height={48}
          paddingLeft={16}
          paddingRight={6}
          borderRadius={12}
          backgroundColor="$surfaceMuted"
          borderWidth={1}
          borderColor="$control"
        >
          <Input
            flex={1}
            value={text}
            onChangeText={setText}
            placeholder={`Nhắn ${self ? 'người bệnh' : 'gia đình'}…`}
            placeholderTextColor="$inkSubtle"
            aria-label="Soạn tin nhắn"
            fontFamily="$body"
            fontSize="$3"
            backgroundColor="transparent"
            borderWidth={0}
            outlineWidth={0}
            paddingHorizontal={0}
            onSubmitEditing={() => send()}
          />
          <IconButton icon={SendHorizontal} label="Gửi tin nhắn" tone="brand" onPress={() => send()} />
        </XStack>
      )}
      <Caption marginTop={-8}>Chỉ nhân viên phụ trách {patient.name} xem được</Caption>
    </Surface>
  )
}
