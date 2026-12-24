import { fmt } from '@liver-care/core'
import { useState } from 'react'
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg'
import { isWeb, XStack, YStack } from 'tamagui'
import { config } from './config'
import { Body, Caption, Num, tokenColor } from './primitives'

type Pt = { at: string; value: number }

/** Smooth path through points (monotone-ish cubic), so trends read as trends, not zigzags. */
function smooth(xy: [number, number][]) {
  if (xy.length < 2) return ''
  let d = `M ${xy[0][0]} ${xy[0][1]}`
  for (let i = 1; i < xy.length; i++) {
    const [x0, y0] = xy[i - 1]
    const [x1, y1] = xy[i]
    const cx = (x0 + x1) / 2
    d += ` C ${cx} ${y0}, ${cx} ${y1}, ${x1} ${y1}`
  }
  return d
}

function useWidth(initial = 0) {
  const [w, setW] = useState(initial)
  return [
    w,
    (e: { nativeEvent: { layout: { width: number } } }) => setW(Math.round(e.nativeEvent.layout.width)),
  ] as const
}

// SVG text does not inherit Tamagui's font: body family plus tabular figures, per platform.
const svgFont = (bold?: boolean) =>
  isWeb
    ? {
        fontFamily: config.fonts.body.family as string,
        fontWeight: bold ? '600' : '400',
        style: { fontVariantNumeric: 'tabular-nums' },
      }
    : { fontFamily: bold ? 'PlusJakartaSans_600SemiBold' : 'PlusJakartaSans_400Regular', fontFeatureSettings: 'tnum' }

/**
 * Mini trend line beside a lab value. Red when the latest value is out of range.
 * The scale always includes one reference bound (dashed), so a small change does not fill the row.
 */
export function Sparkline({
  points,
  flagged,
  height = 36,
  low,
  high,
}: {
  points: Pt[]
  flagged?: boolean
  height?: number
  low?: number
  high?: number
}) {
  const [w, onLayout] = useWidth()
  const vals = points.map((p) => p.value)
  const v = vals[vals.length - 1]
  // One bound only: the one the latest value is outside of, else the nearer one.
  const ref =
    high !== undefined && v > high
      ? high
      : low !== undefined && v < low
        ? low
        : high !== undefined && low !== undefined
          ? Math.abs(v - high) <= Math.abs(v - low)
            ? high
            : low
          : (high ?? low)
  const lo = Math.min(...vals, ref ?? Infinity)
  const hi = Math.max(...vals, ref ?? -Infinity)
  const span = Math.max(hi - lo, Math.abs(hi) * 0.1, 1e-9)
  const pad = 4
  const y = (val: number) => pad + (1 - (val - lo) / span) * (height - pad * 2)
  const xy: [number, number][] = points.map((p, i) => [
    pad + (i / Math.max(points.length - 1, 1)) * (w - pad * 2),
    y(p.value),
  ])
  const color = tokenColor(flagged ? '$danger' : '$brand')
  const last = xy[xy.length - 1]
  return (
    <YStack flex={1} height={height} onLayout={onLayout} aria-hidden>
      {w > 0 && points.length > 1 && (
        <Svg width={w} height={height}>
          {ref !== undefined && (
            <Line
              x1={0}
              x2={w}
              y1={y(ref)}
              y2={y(ref)}
              stroke={tokenColor('$line')}
              strokeWidth={1}
              strokeDasharray="3 3"
            />
          )}
          <Path d={smooth(xy)} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" />
          <Circle cx={last[0]} cy={last[1]} r={3.5} fill={color} />
        </Svg>
      )}
    </YStack>
  )
}

/**
 * Values over real time: area line with a dashed reference limit. Points are placed by date,
 * so uneven gaps stay visible; the latest point is marked and labelled.
 */
export function AreaChart({
  points,
  digits = 0,
  unit,
  low,
  high,
  height = 160,
  label,
  showValue = false,
}: {
  points: Pt[]
  digits?: number
  unit?: string
  low?: number
  high?: number
  height?: number
  label: string
  /** Show the latest-value header (opt-in: only when the screen shows the number nowhere else). */
  showValue?: boolean
}) {
  const [w, onLayout] = useWidth()
  if (!points.length) return <Body muted>Chưa có dữ liệu</Body>
  const vals = points.map((p) => p.value)
  const ref = high ?? low
  // Fit the data first; a threshold far from the values would flatten the trend into one edge.
  const dLo = Math.min(...vals)
  const dHi = Math.max(...vals)
  const dSpan = Math.max(dHi - dLo, Math.abs(dHi) * 0.1)
  const refInView = ref !== undefined && ref >= dLo - dSpan && ref <= dHi + dSpan
  const lo = refInView ? Math.min(dLo, ref) : dLo
  const hi = refInView ? Math.max(dHi, ref) : dHi
  const span = Math.max(hi - lo, Math.abs(hi) * 0.1, 1e-9)
  const yMin = lo - span * 0.15
  const yMax = hi + span * 0.15
  const t0 = new Date(points[0].at).getTime()
  const tSpan = Math.max(new Date(points[points.length - 1].at).getTime() - t0, 1)
  const padX = 8
  const padTop = 22
  const x = (at: string) => padX + ((new Date(at).getTime() - t0) / tSpan) * (w - padX * 2)
  const y = (v: number) => padTop + (1 - (v - yMin) / (yMax - yMin)) * (height - padTop - 6)
  const xy: [number, number][] = points.map((p) => [x(p.at), y(p.value)])
  // >= high matches scoreBand (20 is already 'high'), so the line and the score agree.
  const out = (v: number) => (high !== undefined && v >= high) || (low !== undefined && v < low)
  const latest = points[points.length - 1]
  const color = tokenColor(out(latest.value) ? '$danger' : '$brand')
  const line = smooth(xy)
  const area = `${line} L ${xy[xy.length - 1][0]} ${height} L ${xy[0][0]} ${height} Z`
  const gid = `g${label.replace(/\W/g, '')}${points.length}`
  // Point labels: above the point, below it when there is no room. The first is skipped for a single point.
  const labelY = (cy: number) => (cy - 8 < 10 ? cy + 14 : cy - 8)
  const first = points.length > 1 ? { x: xy[0][0], y: labelY(xy[0][1]), v: points[0].value } : undefined
  const last = !showValue ? { x: xy[xy.length - 1][0], y: labelY(xy[xy.length - 1][1]), v: latest.value } : undefined
  const refY = refInView ? y(ref) - 4 : 0
  // The dashed line still marks the threshold when a point label would collide with its number.
  const refLabel = refInView && ![first, last].some((l) => l && Math.abs(l.y - refY) < 12)
  const refWord = high !== undefined ? 'trên' : 'dưới'
  const refNote =
    ref !== undefined && !refInView ? (
      <Caption>
        Ngưỡng {refWord} {fmt.num(ref, digits)} (ngoài khung)
      </Caption>
    ) : null
  // Two dates and the note need about 320px on one line.
  const narrow = w < 320

  return (
    <YStack
      gap={8}
      role="img"
      aria-label={`${label}: ${points.map((p) => `${fmt.date(p.at)} ${fmt.num(p.value, digits)}`).join(', ')}${unit ? ` ${unit}` : ''}${ref !== undefined ? `. Ngưỡng ${refWord} ${fmt.num(ref, digits)}` : ''}`}
    >
      {showValue && (
        <XStack alignItems="baseline" gap={6}>
          <Num scale="large" fontSize="$6" lineHeight="$6" tone={out(latest.value) ? 'danger' : undefined}>
            {fmt.num(latest.value, digits)}
          </Num>
          {unit ? <Caption>{unit}</Caption> : null}
          <Caption>ngày {fmt.date(latest.at)}</Caption>
        </XStack>
      )}
      <YStack height={height} onLayout={onLayout}>
        {w > 0 && (
          <Svg width={w} height={height}>
            <Defs>
              <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0.18} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {[0.25, 0.5, 0.75].map((f) => (
              <Line
                key={f}
                x1={0}
                x2={w}
                y1={padTop + f * (height - padTop - 6)}
                y2={padTop + f * (height - padTop - 6)}
                stroke={tokenColor('$line')}
                strokeWidth={1}
              />
            ))}
            {refInView && (
              <Line
                x1={0}
                x2={w}
                y1={y(ref)}
                y2={y(ref)}
                stroke={tokenColor('$inkSubtle')}
                strokeWidth={1}
                strokeDasharray="4 4"
              />
            )}
            {points.length > 1 && <Path d={area} fill={`url(#${gid})`} />}
            {points.length > 1 && <Path d={line} stroke={color} strokeWidth={2.25} fill="none" strokeLinecap="round" />}
            {xy.map(([cx, cy], i) => (
              <Circle
                key={i}
                cx={cx}
                cy={cy}
                r={i === xy.length - 1 ? 4.5 : 2.5}
                fill={i === xy.length - 1 ? color : tokenColor('$surface')}
                stroke={out(points[i].value) ? tokenColor('$danger') : color}
                strokeWidth={1.75}
              />
            ))}
            {refLabel && (
              <SvgText x={2} y={refY} textAnchor="start" fontSize={11} fill={tokenColor('$inkSubtle')} {...svgFont()}>
                {fmt.num(ref, digits)}
              </SvgText>
            )}
            {first && (
              <SvgText
                x={first.x}
                y={first.y}
                textAnchor="start"
                fontSize={11}
                fill={tokenColor('$inkMuted')}
                {...svgFont()}
              >
                {fmt.num(first.v, digits)}
              </SvgText>
            )}
            {last && (
              <SvgText x={last.x} y={last.y} textAnchor="end" fontSize={11} fill={color} {...svgFont(true)}>
                {fmt.num(last.v, digits)}
              </SvgText>
            )}
          </Svg>
        )}
      </YStack>
      <XStack justifyContent="space-between" alignItems="center">
        <Num scale="small" fontSize="$1" tone="muted">
          {fmt.date(points[0].at)}
        </Num>
        {!narrow && refNote}
        {points.length > 1 && (
          <Num scale="small" fontSize="$1" tone="muted">
            {fmt.date(latest.at)}
          </Num>
        )}
      </XStack>
      {narrow && refNote}
    </YStack>
  )
}

/** Older name kept for existing screens. */
export { AreaChart as TrendChart }
