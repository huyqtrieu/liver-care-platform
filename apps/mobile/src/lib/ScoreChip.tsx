import type { ScoreKind } from '@liver-care/core'
import { ScoreValue } from '@liver-care/ui'
import { YStack } from 'tamagui'

/** PELD/MELD in its tile: one size on every staff list and header, so scores line up down the column. */
export function ScoreChip({ score }: { score?: { kind: ScoreKind; value: number } }) {
  return (
    <YStack
      minWidth={58}
      minHeight={54}
      borderRadius={16}
      backgroundColor="$surfaceMuted"
      alignItems="center"
      justifyContent="center"
    >
      <ScoreValue size="cell" kind={score?.kind} value={score?.value} />
    </YStack>
  )
}
