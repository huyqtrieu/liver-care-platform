import { Fragment, type ReactNode } from 'react'
import { isWeb, XStack, YStack } from 'tamagui'
import { Caption } from './primitives'

export type Col<T> = {
  key: string
  label: string
  width?: number
  flex?: number
  align?: 'left' | 'right'
  hideBelow?: 'md' | 'lg' | 'xl'
  render: (row: T) => ReactNode
}

// A flex cell keeps 96px: at 0 it collapsed on narrow screens and its text ran over the next column.
// Flex cells take flex + flexBasis 0 and no padding: padding on a flexBasis-0 cell skews the column split.
const cellProps = <T,>(c: Col<T>) => ({
  ...(c.flex ? { flex: c.flex, flexBasis: 0, minWidth: 96 } : { width: c.width, flexShrink: 0 }),
  ...(c.hideBelow ? { display: { default: 'none', [c.hideBelow]: 'flex' } as never } : {}),
  alignItems: c.align === 'right' ? ('flex-end' as const) : ('flex-start' as const),
  justifyContent: 'center' as const,
})

const rowBox = { paddingHorizontal: 16, gap: 16, alignItems: 'center' as const }

/**
 * Dense list table: header on muted fill, 1px dividers, rows at least 56 tall.
 * With `expand`, the caller owns which row is open (`expandedKey`, toggled in `onRowPress`).
 */
export function DataTable<T>({
  cols,
  rows,
  rowKey,
  onRowPress,
  expand,
  expandedKey,
  label,
}: {
  cols: Col<T>[]
  rows: T[]
  rowKey: (r: T) => string
  onRowPress?: (r: T) => void
  expand?: (r: T) => ReactNode
  expandedKey?: string
  label: string
}) {
  return (
    // Callers hide side columns with hideBelow; if a row still does not fit, it scrolls instead of being cut.
    <YStack role="table" aria-label={label} {...(isWeb ? { style: { overflowX: 'auto' } as never } : {})}>
      <XStack
        role="row"
        {...rowBox}
        minHeight={40}
        paddingVertical={10}
        backgroundColor="$surfaceMuted"
        borderBottomWidth={1}
        borderColor="$line"
      >
        {cols.map((c) => (
          <YStack key={c.key} role="columnheader" {...cellProps(c)}>
            <Caption fontWeight="600" numberOfLines={1} textAlign={c.align === 'right' ? 'right' : 'left'}>
              {c.label}
            </Caption>
          </YStack>
        ))}
      </XStack>
      {rows.map((r, i) => {
        const key = rowKey(r)
        const open = !!expand && key === expandedKey
        const press = onRowPress
          ? {
              onPress: () => onRowPress(r),
              onKeyDown: (e: { key: string; preventDefault?: () => void }) => {
                if (e.key !== 'Enter' && e.key !== ' ') return
                e.preventDefault?.()
                onRowPress(r)
              },
              tabIndex: 0,
              cursor: 'pointer' as const,
              backgroundColor: { default: open ? '$surfaceMuted' : '$surface', hover: '$paper' } as never,
              outlineColor: { 'focus-visible': '$brand' } as never,
              outlineWidth: { 'focus-visible': 2 } as never,
              outlineStyle: { 'focus-visible': 'solid' } as never,
              outlineOffset: -2,
            }
          : {}
        return (
          <Fragment key={key}>
            <XStack
              role="row"
              {...rowBox}
              minHeight={56}
              paddingVertical={8}
              borderTopWidth={i ? 1 : 0}
              borderColor="$line"
              {...(expand ? { 'aria-expanded': open } : {})}
              {...press}
            >
              {cols.map((c) => (
                <YStack key={c.key} role="cell" {...cellProps(c)}>
                  {c.render(r)}
                </YStack>
              ))}
            </XStack>
            {open ? (
              <YStack
                role="row"
                borderTopWidth={1}
                borderColor="$line"
                backgroundColor="$surfaceMuted"
                paddingHorizontal={16}
                paddingVertical={12}
              >
                <YStack role="cell">{expand(r)}</YStack>
              </YStack>
            ) : null}
          </Fragment>
        )
      })}
    </YStack>
  )
}
