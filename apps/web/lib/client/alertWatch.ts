'use client'

import type { AlertSummary } from '@liver-care/contracts'
import { newOpenAlerts, type RequestKind } from '@liver-care/core'
import { useSyncExternalStore } from 'react'
import { alertSummary, openAlerts } from './alerts'
import { idleClock } from './idle'

/**
 * Watches danger alerts for the whole staff app while a page is open (M5-L8a, L8b; FR-205, FR-1202, D-16, D-18): the
 * nav count, the banners and the sound read from here. Polling is `passive`, so it never keeps a session alive, and it
 * stops while the screen is locked, which the lock says (HZ-60).
 */
export interface Watch {
  summary?: AlertSummary
  /** When the numbers were last confirmed; undefined before the first answer. */
  updatedAt?: number
  /** The last try got no answer: what is on screen may be old. */
  stale: boolean
  sound: 'off' | 'on'
}

const EVERY_MS = Number(process.env.NEXT_PUBLIC_ALERT_POLL_MS) || 30_000
let state: Watch = { stale: false, sound: 'off' }
let seen: Set<string> | undefined
let audio: AudioContext | undefined
let running = 0
let timer: ReturnType<typeof setInterval> | undefined
const subs = new Set<() => void>()
const set = (next: Partial<Watch>) => {
  state = { ...state, ...next }
  for (const f of subs) f()
}

/** Three short tones; needs no file and says nothing about the patient. */
const ring = () => {
  if (state.sound !== 'on' || !audio) return
  for (const [i, hz] of [880, 660, 880].entries()) {
    const tone = audio.createOscillator()
    const gain = audio.createGain()
    const at = audio.currentTime + i * 0.25
    tone.frequency.value = hz
    gain.gain.setValueAtTime(0.25, at)
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.22)
    tone.connect(gain).connect(audio.destination)
    tone.start(at)
    tone.stop(at + 0.23)
  }
}

let busy = false
let generation = 0
export async function refreshAlerts(kind: RequestKind = 'polling'): Promise<void> {
  if (busy || idleClock.isLocked()) return
  busy = true
  const session = generation
  try {
    const [summary, open] = await Promise.all([alertSummary(kind), openAlerts(kind)])
    // Signed out while it was on its way.
    if (session !== generation) return
    const fresh = newOpenAlerts(seen, open.data)
    seen = new Set(open.data.map((a) => a.id))
    set({ summary, updatedAt: Date.now(), stale: false })
    if (fresh > 0) ring()
  } catch {
    if (session === generation) set({ stale: true })
  } finally {
    busy = false
  }
}

/** Browsers allow sound only after a press, so the page offers a button; the first tone proves that it works. */
export async function setSound(on: boolean) {
  if (!on) return set({ sound: 'off' })
  audio ??= new AudioContext()
  await audio.resume()
  set({ sound: audio.state === 'running' ? 'on' : 'off' })
  ring()
}

/** At sign-out: this module outlives the page change, and the next person in this tab must not see these counts. */
export function resetWatch() {
  generation++
  seen = undefined
  set({ summary: undefined, updatedAt: undefined, stale: false })
}

/** One poll however many components watch. */
export function startWatch(): () => void {
  if (running++ === 0) {
    void refreshAlerts()
    timer = setInterval(() => void refreshAlerts(), EVERY_MS)
  }
  return () => {
    if (--running === 0) clearInterval(timer)
  }
}

const subscribe = (f: () => void) => {
  subs.add(f)
  return () => void subs.delete(f)
}
const read = () => state
export const useAlertWatch = () => useSyncExternalStore(subscribe, read, read)
