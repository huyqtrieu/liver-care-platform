import {
  appointmentStatusChangedEvent,
  documentScannedEvent,
  type EventEnvelope,
  labApprovedEvent,
  symptomReviewedEvent,
} from '@liver-care/contracts/events'
import type { NotificationKind } from '@liver-care/core'
import { clock } from '../../platform/clock'
import type { Tx } from '../../platform/db'
import type { Env } from '../../platform/env'
import type { Consumer } from '../../platform/subscribe'
import { activeCaregivers, teamMemberIds } from '../access'
import { activeClinicalStaff } from '../identity'
import { documentUploader } from '../labs'
import { patientCards } from '../patients'
import { reportSender } from '../triage'
import { createNotices, type Notice } from './create'

export type NoticeDeps = { env: Pick<Env, 'NOTIFY_MAX_AGE_HOURS'> }
type Known = EventEnvelope & { patientId: string }
type Recipients = Notice['to'] | undefined

/** Links are read here and once more right before sending: whoever lost one hears nothing (FR-1208, HZ-51). */
const caregivers = async (tx: Tx, patientId: string): Promise<Recipients> => ({
  users: await activeCaregivers(tx, patientId, clock.now()),
})

/** The nurses and doctors who can confirm a visit: the care team, as for alerts (D-11). */
const team = async (tx: Tx, patientId: string): Promise<Recipients> => {
  const teamId = (await patientCards(tx, [patientId])).get(patientId)?.teamId
  return teamId ? { staff: [...(await activeClinicalStaff(tx, await teamMemberIds(tx, teamId)))] } : undefined
}

/**
 * M5-L16a (FR-1204, FR-1208, FR-602): who hears about a handled report, a changed visit, approved results and a file that
 * was refused. An event older than NOTIFY_MAX_AGE_HOURS is skipped, or playing the outbox again (`ops:replay`) would
 * tell families old news as new.
 */
export function notifyOthers({ env }: NoticeDeps): Consumer[] {
  const consumer = (
    name: string,
    schema: Consumer['schema'],
    type: string,
    kind: NotificationKind,
    recipients: (tx: Tx, event: Known) => Promise<Recipients>,
  ): Consumer => ({
    name: `notifications.${name}`,
    type,
    schema,
    precheck: async (event) =>
      clock.now().getTime() - Date.parse(event.occurredAt) <= env.NOTIFY_MAX_AGE_HOURS * 3_600_000,
    async handle(event, tx) {
      const { patientId } = event
      if (!patientId) return
      const to = await recipients(tx, { ...event, patientId })
      if (to) await createNotices(tx, { kind, source: `event:${event.id}`, patientId, targetId: event.aggregateId, to })
    },
  })

  return [
    consumer('reportSeen', symptomReviewedEvent, 'symptom.reviewed.v1', 'reportSeen', async (tx, event) => {
      const sender = await reportSender(tx, event.aggregateId)
      const linked = sender && (await activeCaregivers(tx, event.patientId, clock.now())).includes(sender)
      return linked ? { users: [sender] } : undefined
    }),
    consumer(
      'appointmentChanged',
      appointmentStatusChangedEvent,
      'appointment.statusChanged.v1',
      'appointmentChanged',
      // The other side of the visit: whoever changed it knows already.
      (tx, event) => (event.actor.kind === 'patientUser' ? team : caregivers)(tx, event.patientId),
    ),
    consumer('resultsReady', labApprovedEvent, 'lab.approved.v1', 'resultsReady', (tx, event) =>
      caregivers(tx, event.patientId),
    ),
    consumer('documentRejected', documentScannedEvent, 'document.scanned.v1', 'documentRejected', async (tx, event) => {
      if (documentScannedEvent.parse(event).payload.scanStatus !== 'infected') return undefined
      const uploader = await documentUploader(tx, event.aggregateId)
      if (!uploader) return undefined
      if (uploader.by === 'staff') return { staff: [uploader.id] }
      const linked = (await activeCaregivers(tx, event.patientId, clock.now())).includes(uploader.id)
      return linked ? { users: [uploader.id] } : undefined
    }),
  ]
}
