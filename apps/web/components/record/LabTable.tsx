'use client'

import {
  fmt,
  type LabFlag,
  type LabGroup,
  type LabKey,
  labDefaultRef,
  labGroupLabel,
  labGroupOrder,
  labKeys,
  labMeta,
  labStatus,
  labValueText,
  type Patient,
} from '@liver-care/core'
import { Caption, Chip, EmptyState, flagMark, Icon, Num, pressKeys, SectionHead, Surface } from '@liver-care/ui'
import { ChevronDown, ChevronUp } from 'lucide-react-native'
import { useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'

/**
 * Every lab on the department's exam form, grouped as the hospital prints them.
 * Latest value, the sheet's own reference range, and the previous value.
 * Liver, coagulation and kidney (MELD/PELD inputs) open first. Collapsed groups still
 * show their abnormal rows, so nothing flagged hides behind a chevron.
 * With onSelect, rows with a trend (2+ values) pick the lab charted beside the table.
 */
/** `adult` switches flags and fallback ranges to adult limits (callers pass fmt.isAdult(p.dob): 18 or older). */
export function LabTable({
  labs,
  selected,
  onSelect,
  adult = false,
}: {
  labs: Patient['labs']
  selected?: LabKey
  onSelect?: (k: LabKey) => void
  adult?: boolean
}) {
  const [open, setOpen] = useState<Set<LabGroup>>(() => new Set(['gan', 'dongMau', 'than']))
  const [onlyAbnormal, setOnlyAbnormal] = useState(false)

  const rows = labKeys.flatMap((k) => {
    const series = labs[k]
    const latest = series?.at(-1)
    if (!latest) return []
    return [{ k, latest, prev: series!.at(-2), flag: labStatus(k, latest, adult) }]
  })
  const groups = labGroupOrder
    .map((g) => ({ g, all: rows.filter((r) => labMeta[r.k].group === g) }))
    .filter((x) => x.all.length)
  // Column heads show once, on the first group with rows; the others keep theirs for screen readers.
  const headGroup = groups.find(({ g, all }) => (open.has(g) && !onlyAbnormal) || all.some((r) => r.flag))?.g
  const abnormalTotal = rows.filter((r) => r.flag).length

  const toggle = (g: LabGroup) =>
    setOpen((s) => {
      const n = new Set(s)
      if (n.has(g)) n.delete(g)
      else n.add(g)
      return n
    })

  return (
    <YStack gap={12}>
      <SectionHead
        title="Tất cả xét nghiệm"
        count={rows.length}
        action={
          abnormalTotal ? (
            <Chip selected={onlyAbnormal} onPress={() => setOnlyAbnormal(!onlyAbnormal)} tone="danger">
              Chỉ hiện bất thường ({abnormalTotal})
            </Chip>
          ) : null
        }
      />
      <Surface overflow="hidden">
        {!groups.length ? (
          <EmptyState
            title="Chưa có xét nghiệm"
            body="Giá trị nhân viên y tế đã duyệt từ phiếu xét nghiệm sẽ hiện ở đây, theo nhóm như phiếu của bệnh viện."
          />
        ) : (
          groups.map(({ g, all }, gi) => {
            const shown = onlyAbnormal ? all.filter((r) => r.flag) : all
            const bad = all.filter((r) => r.flag).length
            const expanded = open.has(g) || onlyAbnormal
            const visible = expanded ? shown : all.filter((r) => r.flag)
            const groupAt = all.reduce((a, r) => (r.latest.at > a ? r.latest.at : a), all[0].latest.at)
            if (onlyAbnormal && !shown.length) return null
            return (
              <YStack key={g} borderTopWidth={gi ? 1 : 0} borderColor="$line">
                <XStack
                  role="button"
                  aria-expanded={expanded}
                  tabIndex={0}
                  onPress={() => toggle(g)}
                  {...pressKeys(() => toggle(g))}
                  cursor="pointer"
                  paddingHorizontal={16}
                  paddingVertical={10}
                  columnGap={10}
                  rowGap={2}
                  alignItems="center"
                  flexWrap={{ default: 'wrap', md: 'nowrap' }}
                  backgroundColor={{ default: '$surfaceMuted', hover: '$paper' }}
                >
                  <Text
                    flex={1}
                    flexBasis={{ default: '100%', md: 0 }}
                    fontFamily="$body"
                    fontSize="$2"
                    fontWeight="600"
                    color="$ink"
                  >
                    {labGroupLabel[g]}
                  </Text>
                  <Caption>
                    Gần nhất{' '}
                    <Num scale="small" fontSize="$1" color="$inkMuted">
                      {fmt.date(groupAt)}
                    </Num>
                  </Caption>
                  <Caption>
                    <Num scale="small" fontSize="$1" color="$inkMuted">
                      {all.length}
                    </Num>{' '}
                    chỉ số
                  </Caption>
                  {bad ? (
                    <Caption color="$danger" fontWeight="600">
                      <Num scale="small" fontSize="$1" color="$danger" fontWeight="600">
                        {bad}
                      </Num>{' '}
                      bất thường
                    </Caption>
                  ) : null}
                  <Icon as={expanded ? ChevronUp : ChevronDown} size={16} color="$inkSubtle" />
                </XStack>
                {visible.length > 0 && (
                  <YStack role="table" aria-label={labGroupLabel[g]}>
                    <XStack
                      role="row"
                      paddingHorizontal={16}
                      paddingVertical={6}
                      gap={12}
                      borderTopWidth={1}
                      borderColor="$line"
                      {...(g === headGroup
                        ? {}
                        : { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0, padding: 0 })}
                    >
                      <Caption role="columnheader" width={240} flexShrink={1} minWidth={140} fontWeight="600">
                        Chỉ số
                      </Caption>
                      <Caption role="columnheader" width={150} flexShrink={0} fontWeight="600" textAlign="right">
                        Gần nhất
                      </Caption>
                      {/* display md:flex ignores textAlign, so right-align numeric heads with justifyContent */}
                      <Caption
                        role="columnheader"
                        width={110}
                        flexShrink={0}
                        fontWeight="600"
                        textAlign="right"
                        justifyContent="flex-end"
                        display={{ default: 'none', md: 'flex' }}
                      >
                        Lần trước
                      </Caption>
                      <Caption
                        role="columnheader"
                        width={88}
                        flexShrink={0}
                        fontWeight="600"
                        textAlign="right"
                        justifyContent="flex-end"
                        display={{ default: 'none', md: 'flex' }}
                      >
                        Ngày trước
                      </Caption>
                      <Caption
                        role="columnheader"
                        width={140}
                        flexShrink={0}
                        fontWeight="600"
                        display={{ default: 'none', md: 'flex' }}
                      >
                        Tham chiếu
                      </Caption>
                      <XStack flex={1} />
                    </XStack>
                    {visible.map((r) => (
                      <Row
                        key={r.k}
                        {...r}
                        groupAt={groupAt}
                        adult={adult}
                        selected={selected === r.k}
                        onSelect={
                          onSelect && !labMeta[r.k].qual && (labs[r.k]?.length ?? 0) >= 2
                            ? () => onSelect(r.k)
                            : undefined
                        }
                      />
                    ))}
                  </YStack>
                )}
              </YStack>
            )
          })
        )}
      </Surface>
      <Caption>Tham chiếu theo phiếu xét nghiệm; dấu * là ngưỡng mặc định của ứng dụng</Caption>
    </YStack>
  )
}

function Row({
  k,
  latest,
  prev,
  flag,
  groupAt,
  adult,
  selected,
  onSelect,
}: {
  k: LabKey
  latest: NonNullable<Patient['labs'][LabKey]>[number]
  prev?: NonNullable<Patient['labs'][LabKey]>[number]
  flag?: LabFlag
  groupAt: string
  adult: boolean
  selected: boolean
  onSelect?: () => void
}) {
  const m = labMeta[k]
  const mark = flag ? flagMark[flag] : undefined
  const def = labDefaultRef(k, adult)
  const ref = latest.ref ?? (def ? `${def} *` : '–')
  const day = fmt.date(latest.at)
  const pick = onSelect
    ? {
        role: 'button' as const,
        tabIndex: 0,
        'aria-pressed': selected,
        onPress: onSelect,
        cursor: 'pointer',
        backgroundColor: {
          default: selected ? '$brandSoft' : 'transparent',
          hover: selected ? '$brandSoft' : '$paper',
        },
      }
    : { role: 'row' as const }
  return (
    <XStack
      {...pick}
      paddingHorizontal={16}
      paddingVertical={6}
      gap={12}
      alignItems="center"
      borderTopWidth={1}
      borderColor="$line"
    >
      <Text
        role="cell"
        width={240}
        flexShrink={1}
        minWidth={140}
        fontFamily="$body"
        fontSize="$2"
        color="$ink"
        numberOfLines={1}
      >
        {m.label}
        {m.unit && !m.qual ? <Text color="$inkSubtle"> {m.unit}</Text> : null}
        {/* Only rows sampled on another day than the group head say when. */}
        {day !== fmt.date(groupAt) ? <Text color="$inkMuted"> · {day}</Text> : null}
      </Text>
      <XStack
        role="cell"
        width={150}
        justifyContent="flex-end"
        alignItems="baseline"
        gap={4}
        aria-label={mark ? `${labValueText(k, latest)}, ${mark.word}` : undefined}
      >
        <Num scale="small" fontWeight={mark ? '600' : '500'} color={mark ? mark.color : '$ink'} numberOfLines={1}>
          {labValueText(k, latest, false)}
        </Num>
        <Text
          width={12}
          fontFamily="$body"
          fontSize="$2"
          fontWeight="600"
          color={mark?.color ?? 'transparent'}
          aria-hidden
        >
          {mark?.sign ?? ''}
        </Text>
      </XStack>
      <Num
        role="cell"
        scale="small"
        width={110}
        flexShrink={0}
        textAlign="right"
        justifyContent="flex-end"
        color="$inkMuted"
        numberOfLines={1}
        display={{ default: 'none', md: 'flex' }}
      >
        {prev ? labValueText(k, prev, false) : '–'}
      </Num>
      <Num
        role="cell"
        scale="small"
        width={88}
        flexShrink={0}
        textAlign="right"
        justifyContent="flex-end"
        color="$inkSubtle"
        display={{ default: 'none', md: 'flex' }}
      >
        {prev ? fmt.date(prev.at) : '–'}
      </Num>
      <Caption role="cell" width={140} flexShrink={0} numberOfLines={1} display={{ default: 'none', md: 'flex' }}>
        {ref}
      </Caption>
      <XStack flex={1} />
    </XStack>
  )
}
