import { api, appetiteLabel, fmt, type GrowthEntry, type Patient } from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  Disclosure,
  Heading,
  Notice,
  Num,
  parseDecimal,
  Segmented,
  Skeleton,
  Surface,
  TextField,
  TrendChart,
  useOptimistic,
  useQuery,
} from '@liver-care/ui'
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { useCan, usePid } from '@/lib/session'
import { isChild } from '@/lib/who'

const appetiteOptions = (Object.keys(appetiteLabel) as NonNullable<GrowthEntry['appetite']>[]).map((value) => ({
  value,
  label: appetiteLabel[value],
}))

export default function Nutrition() {
  const pid = usePid()
  const q = useQuery(() => api.patient(pid), [pid])
  // addGrowth is guarded by symptom:report, so a view-only link does not get the form.
  const canLog = useCan('symptom:report')
  const opt = useOptimistic(q.data, q.setData as (p: Patient) => void)
  const p = q.data
  const [weight, setWeight] = useState('')
  const [height, setHeight] = useState('')
  const [appetite, setAppetite] = useState<GrowthEntry['appetite']>('tot')
  const [note, setNote] = useState('')

  const w = parseDecimal(weight)
  const h = parseDecimal(height)
  const wErr =
    weight.trim() && !(w !== undefined && w > 1 && w < 250)
      ? `Nhập cân nặng bằng kg, ví dụ ${p && isChild(p) ? '6,4' : '58,5'}.`
      : undefined
  const hErr =
    height.trim() && !(h !== undefined && h > 30 && h < 230) ? 'Nhập chiều cao bằng cm, ví dụ 63.' : undefined

  const save = () => {
    if (!p || w === undefined || wErr || hErr) return
    const entry = { weightKg: w, heightCm: h, appetite, note: note.trim() || undefined }
    setWeight('')
    setHeight('')
    setNote('')
    opt.run(
      {
        ...p,
        weightKg: w,
        heightCm: h ?? p.heightCm,
        growth: [...p.growth, { ...entry, at: new Date().toISOString() }],
      },
      () => api.addGrowth(p.id, entry),
    )
  }

  const last = p?.growth[p.growth.length - 1]
  const prev = p?.growth[p.growth.length - 2]
  const delta = last && prev ? last.weightKg - prev.weightKg : undefined
  const gainWarn = !!p && !isChild(p) && delta !== undefined && delta >= 2 // shortcut: threshold unsigned by the department, confirm with them
  const warn = delta !== undefined && (delta < 0 || gainWarn)
  // Height is not measured at every weighing, so show the latest entry that has one.
  const lastH = p && isChild(p) ? [...p.growth].reverse().find((g) => g.heightCm) : undefined

  return (
    <Page>
      <ScreenHeader
        back="Hồ sơ"
        title={p && isChild(p) ? 'Cân nặng, chiều cao và dinh dưỡng' : 'Cân nặng và dinh dưỡng'}
        description={
          p && isChild(p)
            ? 'Ghi mỗi lần cân để khoa theo dõi tăng trưởng'
            : 'Ghi mỗi lần cân để khoa theo dõi dinh dưỡng và tình trạng phù, báng'
        }
      />
      {opt.error && <Notice text={`${opt.error} Lần cân vừa nhập chưa được lưu.`} onClose={opt.clearError} />}

      {!p ? (
        <YStack gap={10}>
          <Skeleton width={120} height={12} />
          <Skeleton width={140} height={44} />
          <Skeleton height={170} borderRadius={22} />
        </YStack>
      ) : (
        <>
          {/* Latest weight leads; change since the previous entry sits right under it. */}
          {last ? (
            <YStack gap={4}>
              <Caption>Lần cân gần nhất, {fmt.date(last.at)}</Caption>
              <XStack gap={20} flexWrap="wrap">
                <XStack alignItems="baseline" gap={6}>
                  <Num scale="large">{fmt.num(last.weightKg, 1)}</Num>
                  <Caption>kg</Caption>
                </XStack>
                {lastH && (
                  <XStack alignItems="baseline" gap={6}>
                    <Num scale="large">{lastH.heightCm}</Num>
                    <Caption>cm</Caption>
                    {fmt.date(lastH.at) !== fmt.date(last.at) && <Caption>đo {fmt.date(lastH.at)}</Caption>}
                  </XStack>
                )}
              </XStack>
              {delta !== undefined && prev && (
                <Body small color={warn ? '$caution' : '$inkMuted'}>
                  {delta === 0 ? 'Không đổi' : `${delta > 0 ? 'Tăng' : 'Giảm'} ${fmt.num(Math.abs(delta), 1)} kg`} so
                  với {fmt.date(prev.at)}
                </Body>
              )}
              {gainWarn && (
                <Body small color="$caution">
                  Tăng cân nhanh có thể do giữ nước. Báo khoa nếu kèm bụng to hoặc phù chân.
                </Body>
              )}
              {last.appetite && (
                <Body small color={last.appetite === 'tot' ? '$inkMuted' : '$caution'}>
                  Ăn uống: {appetiteLabel[last.appetite]}
                </Body>
              )}
            </YStack>
          ) : (
            <Body muted>{canLog ? 'Chưa có lần cân nào. Nhập lần đầu ở bên dưới.' : 'Chưa có lần cân nào.'}</Body>
          )}

          {p.growth.length > 1 && (
            <Surface padding={16}>
              <TrendChart
                label="Cân nặng"
                points={p.growth.map((g) => ({ at: g.at, value: g.weightKg }))}
                digits={1}
                unit="kg"
                height={120}
              />
            </Surface>
          )}

          {canLog && (
            <YStack gap={14}>
              <Heading>Thêm lần cân mới</Heading>
              <XStack gap={12} flexWrap="wrap">
                <TextField
                  label="Cân nặng"
                  value={weight}
                  onChangeText={setWeight}
                  inputMode="decimal"
                  suffix="kg"
                  error={wErr || undefined}
                  width={150}
                />
                {isChild(p) && (
                  <TextField
                    label="Chiều cao"
                    value={height}
                    onChangeText={setHeight}
                    inputMode="decimal"
                    suffix="cm"
                    error={hErr || undefined}
                    width={150}
                  />
                )}
              </XStack>
              <YStack gap={6}>
                <Caption>Ăn uống tuần này</Caption>
                <Segmented label="Ăn uống" options={appetiteOptions} value={appetite} onChange={setAppetite} />
              </YStack>
              <TextField
                label="Ghi chú (không bắt buộc)"
                value={note}
                onChangeText={setNote}
                placeholder={isChild(p) ? 'Ví dụ: bé bú 6 cữ, mỗi cữ 90 ml.' : 'Ví dụ: ăn được nửa suất cơm mỗi bữa.'}
              />
              <Btn alignSelf="flex-start" disabled={w === undefined || !!wErr || !!hErr} onPress={save}>
                Lưu lần cân
              </Btn>
            </YStack>
          )}

          {p.growth.length > 0 && (
            <Disclosure label={`Xem tất cả ${p.growth.length} lần cân`}>
              <YStack>
                {p.growth
                  .slice()
                  .reverse()
                  .map((g, i) => (
                    <XStack key={g.at} paddingVertical={8} borderTopWidth={i ? 1 : 0} borderTopColor="$line" gap={12}>
                      <Num scale="small" tone="muted" width={90}>
                        {fmt.date(g.at)}
                      </Num>
                      <Num scale="small" width={70} textAlign="right">
                        {fmt.num(g.weightKg, 1)} kg
                      </Num>
                      {g.heightCm ? (
                        <Num scale="small" width={60} textAlign="right">
                          {g.heightCm} cm
                        </Num>
                      ) : null}
                      <Caption flex={1} textAlign="right">
                        {g.appetite ? appetiteLabel[g.appetite] : ''}
                      </Caption>
                    </XStack>
                  ))}
              </YStack>
            </Disclosure>
          )}
        </>
      )}
    </Page>
  )
}
