import type { SymptomReport } from '@liver-care/contracts'
import { fmt, isWaiting, pickWaiting } from '@liver-care/core'
import { Body, Caption, usePoll } from '@liver-care/ui'
import { router } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { YStack } from 'tamagui'
import { ApiError } from '@/lib/api/client'
import { myRecords } from '@/lib/api/records'
import { recentReports } from '@/lib/api/reports'
import type { LinkedRecord } from '@/lib/realRecord'
import { dropEndedReminders } from '@/lib/reportReminders'
import { tap } from '@/lib/tap'
import { useServerNow } from '@/lib/useServerNow'

const when = (iso: string) => `${fmt.time(iso)} ${fmt.date(iso)}`

/**
 * One line per child whose danger or unclassified report still waits, over every family screen (M5-R1b; FR-206, HZ-24,
 * HZ-71). Every linked record, never only the first. `undefined` when there is nothing to say.
 */
export function useWaitingBar(on: boolean, path: string) {
  const [records, setRecords] = useState<LinkedRecord[]>()
  const [reports, setReports] = useState<Record<string, SymptomReport[]>>({})
  const now = useServerNow()

  const loadReports = useCallback(
    (list: LinkedRecord[]) =>
      Promise.all(
        list.map(({ patientId }) =>
          recentReports(patientId).then(
            ({ data }) => {
              setReports((all) => ({ ...all, [patientId]: data }))
              dropEndedReminders(data)
            },
            (e: unknown) => {
              // Not ours any more. Any other failure keeps what the phone has: the wait goes on without a network.
              if (e instanceof ApiError && (e.status === 403 || e.status === 404))
                setReports((all) => ({ ...all, [patientId]: [] }))
            },
          ),
        ),
      ),
    [],
  )
  const known = useRef(records)
  known.current = records
  const load = useCallback(
    async (again: boolean) => {
      const list = (again ? undefined : known.current) ?? (await myRecords('background').catch(() => undefined))?.data
      if (list) setRecords(list)
      await loadReports(list ?? known.current ?? [])
    },
    [loadReports],
  )
  // A report sent a moment ago is found when the family leaves its screen: nothing else tells this bar about it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `path` is the signal, not an input.
  useEffect(() => {
    if (on) void load(false)
  }, [on, path, load])
  useEffect(() => {
    if (!on) return
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void load(true))
    return () => sub.remove()
  }, [on, load])
  usePoll(() => load(false), 30_000, on && Object.values(reports).some((list) => list.some(isWaiting)))

  const lines = on
    ? (records ?? []).flatMap((record) => {
        const found = pickWaiting(reports[record.patientId] ?? [], now, when)
        return found ? [{ record, ...found }] : []
      })
    : []
  if (!lines.length) return undefined
  return (
    <>
      {lines.map(({ record, report, wait }) => (
        <YStack
          key={record.patientId}
          {...tap(() => router.push('/patient/record/emergency', { withAnchor: true }))}
          paddingHorizontal={16}
          paddingVertical={8}
          gap={2}
          borderBottomWidth={1}
          borderColor={wait.kind === 'stale' ? '$caution' : '$danger'}
          backgroundColor={wait.kind === 'stale' ? '$cautionSoft' : '$dangerSoft'}
        >
          <Caption>{`${record.name}, sinh ${fmt.date(record.dob)} · gửi ${when(report.receivedAt)}`}</Caption>
          <Body small strong>
            {`${wait.lead} ${wait.action}`}
          </Body>
        </YStack>
      ))}
    </>
  )
}
