import { api, fmt, type Message, simulateFailureOnce } from '@liver-care/core'
import {
  Avatar,
  Body,
  Btn,
  Caption,
  EmptyState,
  elevation,
  Icon,
  IconBadge,
  Skeleton,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { AlertCircle, ChevronRight, ImageIcon, Paperclip, SendHorizontal } from 'lucide-react-native'
import { type ReactNode, useRef, useState } from 'react'
import { KeyboardAvoidingView, Platform } from 'react-native'
import { Input, XStack, YStack } from 'tamagui'
import { Page } from './Page'
import { pickPhotos } from './pickPhotos'
import { useCan } from './session'

type Local = Message & { failed?: boolean }

/**
 * One permissioned thread per patient, shared by the patient app and staff app.
 * The signed-in account decides which side the bubbles sit on; the API stamps sender and author.
 */
export function Thread({ patientId, header, emptyBody }: { patientId: string; header: ReactNode; emptyBody: string }) {
  const me = useMe()
  const side: Message['from'] = me?.kind === 'patient' ? 'caregiver' : 'staff'
  // Patient side: a view-only link cannot write. Staff tabs are already gated by role and scope.
  const canPatientSend = useCan('message:send')
  const canSend = side === 'staff' || canPatientSend
  const q = useQuery<Local[]>(() => api.messages(patientId), [patientId])
  const [text, setText] = useState('')
  const [photos, setPhotos] = useState(0)

  const replace = (id: string, next: Local) => q.setData((list) => (list ?? []).map((m) => (m.id === id ? next : m)))

  // Optimistic: the bubble appears now as "Đang gửi"; on failure it stays and offers a resend.
  // A double tap on "Gửi lại" must not post the same message twice.
  const inflight = useRef(new Set<string>())
  const send = async (draftIn: Omit<Local, 'id' | 'at'> & Partial<Pick<Local, 'id' | 'at'>>) => {
    const draft: Local = {
      id: `local-${Date.now()}`,
      at: new Date().toISOString(),
      ...draftIn,
      pending: true,
      failed: false,
    }
    if (inflight.current.has(draft.id)) return
    inflight.current.add(draft.id)
    q.setData((list) => [...(list ?? []).filter((m) => m.id !== draft.id), draft])
    try {
      const saved = await api.sendMessage({ patientId, text: draft.text, photos: draft.photos })
      replace(draft.id, saved)
    } catch {
      replace(draft.id, { ...draft, pending: false, failed: true })
    } finally {
      inflight.current.delete(draft.id)
    }
  }

  const submit = () => {
    const body = text.trim()
    if (!body && !photos) return
    setText('')
    setPhotos(0)
    send({
      patientId,
      from: side,
      author: me?.name ?? '',
      senderId: me?.id,
      text: body || 'Gửi ảnh',
      photos: photos || undefined,
    })
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Page
        footer={
          canSend && (
            <YStack paddingHorizontal={16} paddingTop={8} paddingBottom={8} gap={8}>
              {/* Dev-only: lets a tester see the failed-send state. Kept out of the conversation. */}
              {__DEV__ && (
                <Caption
                  role="button"
                  onPress={simulateFailureOnce}
                  cursor="pointer"
                  alignSelf="flex-end"
                  color="$inkSubtle"
                  textDecorationLine="underline"
                >
                  Giả lập lỗi gửi
                </Caption>
              )}
              {photos > 0 && (
                <XStack
                  alignSelf="flex-start"
                  alignItems="center"
                  gap={8}
                  paddingLeft={12}
                  paddingRight={4}
                  paddingVertical={4}
                  borderRadius={9999}
                  backgroundColor="$surface"
                  boxShadow={elevation.chip}
                >
                  <Icon as={ImageIcon} size={16} color="$brand" />
                  <Caption>Đính kèm {photos} ảnh</Caption>
                  <Btn tone="quiet" size="sm" onPress={() => setPhotos(0)}>
                    Bỏ ảnh
                  </Btn>
                </XStack>
              )}
              {/* Composer pill after the reference: attach, type, send. */}
              <XStack
                gap={6}
                alignItems="center"
                height={56}
                paddingLeft={8}
                paddingRight={6}
                borderRadius={9999}
                backgroundColor="$surface"
                boxShadow={elevation.raised}
              >
                <YStack
                  role="button"
                  aria-label="Đính kèm ảnh"
                  onPress={async () => setPhotos(await pickPhotos())}
                  width={{ default: 40, touchable: 44 }}
                  height={{ default: 40, touchable: 44 }}
                  borderRadius={9999}
                  alignItems="center"
                  justifyContent="center"
                  cursor="pointer"
                  backgroundColor={{ default: 'transparent', press: '$surfaceMuted' }}
                >
                  <Icon as={Paperclip} size={20} color="$inkSubtle" />
                </YStack>
                <Input
                  flex={1}
                  value={text}
                  onChangeText={setText}
                  onSubmitEditing={submit}
                  placeholder="Nhập tin nhắn"
                  placeholderTextColor="$inkSubtle"
                  aria-label="Nội dung tin nhắn"
                  height={44}
                  fontFamily="$body"
                  fontSize="$2"
                  borderWidth={0}
                  paddingHorizontal={0}
                  backgroundColor="transparent"
                  outlineWidth={0}
                />
                <YStack
                  role="button"
                  aria-label="Gửi tin nhắn"
                  aria-disabled={!text.trim() && !photos}
                  onPress={submit}
                  width={44}
                  height={44}
                  borderRadius={9999}
                  alignItems="center"
                  justifyContent="center"
                  cursor="pointer"
                  backgroundColor={
                    !text.trim() && !photos ? '$surfaceMuted' : { default: '$brand', press: '$brandPress' }
                  }
                  boxShadow={!text.trim() && !photos ? undefined : elevation.lift}
                >
                  {/* optical: the send glyph points up-right, so its centre of mass sits low-left; nudge it */}
                  <YStack marginLeft={-2} marginTop={2}>
                    <Icon as={SendHorizontal} size={20} color={!text.trim() && !photos ? '$inkSubtle' : '$surface'} />
                  </YStack>
                </YStack>
              </XStack>
            </YStack>
          )
        }
      >
        {header}

        {q.loading && !q.data ? (
          <YStack gap={12}>
            <Skeleton width="70%" height={56} borderRadius={16} />
            <Skeleton width="60%" height={72} borderRadius={16} alignSelf="flex-end" />
          </YStack>
        ) : !q.data?.length ? (
          <EmptyState title="Chưa có tin nhắn" body={emptyBody} />
        ) : (
          <YStack gap={6}>
            {q.data.map((m, i) => {
              // Same side is not enough: a second relative (or a colleague) writes on this side too.
              const mine = m.from === side && (m.senderId ? m.senderId === me?.id : m.author === me?.name)
              // A run of messages from one person reads as one block: name on the first, avatar and time on the last.
              const prev = q.data![i - 1]
              const next = q.data![i + 1]
              const first = !prev || prev.author !== m.author || prev.from !== m.from
              const last = !next || next.author !== m.author || next.from !== m.from
              return (
                // Avatar only for the other side (you know who you are); it sits on the bubble, not on the time line.
                <YStack
                  key={m.id}
                  gap={4}
                  marginTop={first && i > 0 ? 12 : 0}
                  alignSelf={mine ? 'flex-end' : 'flex-start'}
                  maxWidth="85%"
                  alignItems={mine ? 'flex-end' : 'flex-start'}
                >
                  {!mine && first && (
                    <Caption fontWeight="600" paddingLeft={38}>
                      {m.author}
                    </Caption>
                  )}
                  <XStack gap={8} alignItems="flex-end">
                    {!mine && (last ? <Avatar name={m.author} size={30} /> : <YStack width={30} />)}
                    <YStack
                      flexShrink={1}
                      paddingHorizontal={16}
                      paddingVertical={10}
                      gap={10}
                      borderRadius={16}
                      borderBottomLeftRadius={mine ? 16 : 4}
                      borderBottomRightRadius={mine ? 4 : 16}
                      backgroundColor={m.failed ? '$surface' : mine ? '$brand' : '$surface'}
                      borderWidth={m.failed ? 1 : 0}
                      borderColor="$danger"
                      boxShadow={mine ? undefined : elevation.chip}
                      opacity={m.pending ? 0.7 : 1}
                    >
                      <Body color={mine && !m.failed ? '$surface' : '$ink'}>{m.text}</Body>
                      {m.photos ? (
                        // Attachment card, as in the reference.
                        <XStack
                          role="button"
                          aria-label={`Xem ${m.photos} ảnh đính kèm`}
                          tabIndex={0}
                          cursor="pointer"
                          alignItems="center"
                          gap={10}
                          padding={10}
                          borderRadius={12}
                          backgroundColor={{ default: mine ? '$surface' : '$surfaceMuted', press: '$surfaceMuted' }}
                        >
                          <IconBadge icon={ImageIcon} tint="neutral" size={36} />
                          <YStack flex={1}>
                            <Body small strong>
                              {m.photos} ảnh đính kèm
                            </Body>
                          </YStack>
                          <Icon as={ChevronRight} size={18} color="$inkSubtle" />
                        </XStack>
                      ) : null}
                    </YStack>
                  </XStack>
                  {m.failed ? (
                    // Failure reads as an error (red, icon), the resend is the one action next to it.
                    <XStack gap={6} alignItems="center">
                      <Icon as={AlertCircle} size={14} color="$danger" />
                      <Caption color="$danger">Chưa gửi được</Caption>
                      <Btn tone="quiet" size="sm" onPress={() => send(m)}>
                        Gửi lại
                      </Btn>
                    </XStack>
                  ) : m.pending || last ? (
                    <Caption paddingLeft={mine ? 0 : 38}>{m.pending ? 'Đang gửi…' : fmt.ago(m.at)}</Caption>
                  ) : null}
                </YStack>
              )
            })}
          </YStack>
        )}
      </Page>
    </KeyboardAvoidingView>
  )
}
