import { simulateFailureOnce } from '@liver-care/core'
import { Body, Btn, Caption, EmptyState, elevation, Notice, Num, SkeletonRow } from '@liver-care/ui'
import { XStack, YStack } from 'tamagui'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { usePid } from '@/lib/session'
import { type Dose, isPast, useDoses } from '@/lib/useDoses'

export default function Medicines() {
  const { data, loading, error, toggle, canLog, clearError, reload } = useDoses(usePid())

  // Proximity: doses due at the same time sit together under one time label.
  const slots = data?.doses.reduce<Record<string, Dose[]>>((acc, d) => ((acc[d.time] ??= []).push(d), acc), {})

  return (
    <Page>
      <ScreenHeader
        title="Thuốc hôm nay"
        description={
          data ? (
            <>
              Đã uống{' '}
              <Num scale="small" color="$inkMuted">
                {data.taken.size}
              </Num>
              /
              <Num scale="small" color="$inkMuted">
                {data.doses.length}
              </Num>{' '}
              liều
            </>
          ) : (
            'Đang tải lịch uống'
          )
        }
      />

      {error && <Notice text={`${error} Ô vừa chọn đã được trả lại.`} onClose={clearError} />}

      {loading && !data ? (
        <YStack>
          {[0, 1, 2].map((i) => (
            <SkeletonRow key={i} />
          ))}
        </YStack>
      ) : !data?.doses.length ? (
        <EmptyState
          title="Chưa có đơn thuốc"
          body="Khi bác sĩ kê đơn, lịch uống thuốc sẽ hiện ở đây kèm giờ uống."
          action={{ label: 'Tải lại', onPress: reload }}
        />
      ) : (
        <YStack gap={20}>
          {Object.entries(slots!).map(([time, list]) => {
            const done = list.every((d) => data.taken.has(d.key))
            const overdue = !done && isPast(time)
            return (
              <YStack key={time} gap={6}>
                {/* Body-size time so slots stay below the screen title; overdue matches Hôm nay. */}
                <XStack alignItems="baseline" gap={8}>
                  <Num scale="body" fontWeight="600" tone={done ? 'muted' : overdue ? 'caution' : undefined}>
                    {time}
                  </Num>
                  {overdue ? (
                    <Caption color="$caution" fontWeight="600">
                      Quá giờ
                    </Caption>
                  ) : done ? (
                    <Caption>Xong</Caption>
                  ) : null}
                </XStack>
                <YStack
                  borderWidth={1}
                  borderColor="$line"
                  borderRadius={16}
                  boxShadow={elevation.card}
                  backgroundColor="$surface"
                  overflow="hidden"
                >
                  {list.map((d, i) => {
                    const taken = data.taken.has(d.key)
                    return (
                      <XStack
                        key={d.key}
                        role={canLog ? 'checkbox' : undefined}
                        aria-checked={canLog ? taken : undefined}
                        aria-label={`${d.med.name}, ${d.time}`}
                        onPress={canLog ? () => toggle(d) : undefined}
                        minHeight={56}
                        paddingHorizontal={16}
                        paddingVertical={12}
                        gap={12}
                        alignItems="center"
                        borderTopWidth={i ? 1 : 0}
                        borderTopColor="$line"
                        backgroundColor={canLog ? { default: '$surface', press: '$brandSoft' } : '$surface'}
                        cursor={canLog ? 'pointer' : undefined}
                      >
                        {canLog && (
                          <YStack
                            width={26}
                            height={26}
                            borderRadius={9999}
                            borderWidth={2}
                            borderColor={taken ? '$brand' : '$lineStrong'}
                            backgroundColor={taken ? '$brand' : '$surface'}
                            alignItems="center"
                            justifyContent="center"
                          >
                            {/* optical: the check glyph sits high in its box; nudge 1px down */}
                            {taken && (
                              <Body small strong color="$surface" marginTop={1}>
                                ✓
                              </Body>
                            )}
                          </YStack>
                        )}
                        <YStack flex={1} gap={2}>
                          <Body
                            strong={!taken}
                            color={taken ? '$inkMuted' : '$ink'}
                            textDecorationLine={taken ? 'line-through' : 'none'}
                          >
                            {d.med.name}
                          </Body>
                          <Caption>
                            {d.med.dose}
                            {d.med.note ? `. ${d.med.note}` : ''}
                          </Caption>
                        </YStack>
                      </XStack>
                    )
                  })}
                </YStack>
              </YStack>
            )
          })}
        </YStack>
      )}

      {__DEV__ && (
        <Btn tone="quiet" size="sm" alignSelf="flex-start" onPress={simulateFailureOnce}>
          Thử: làm lần lưu tiếp theo bị lỗi
        </Btn>
      )}
    </Page>
  )
}
