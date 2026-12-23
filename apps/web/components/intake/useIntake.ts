'use client'

import {
  api,
  type DocKind,
  type DocPage,
  type ExtractedLab,
  type MedicalDocument,
  type PageQuality,
  type ReadIdentity,
} from '@liver-care/core'
import { useCallback, useEffect, useRef, useState } from 'react'

const MAX_BYTES = 20 * 1024 * 1024
const ACCEPT = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
const LONG_SIDE = 2000

/** What the route read off one page. */
type Read = {
  labs: ExtractedLab[]
  findings?: string
  identity?: ReadIdentity
  sheetDate?: string
  quality?: PageQuality
}

export type PageState = 'ready' | 'uploading' | 'reading' | 'done' | 'failed'

export interface IntakePage {
  id: string
  name: string
  uri: string
  mime: string
  blob: Blob
  width?: number
  height?: number
  /** Short side under 1000 px: may be hard to read. */
  small?: boolean
  state: PageState
  error?: string
  read?: Read
}

/** Learned from the server (503); kept for the tab session so the pill stays honest. */
let serverAiOff = false

let seq = 0

/** Per-file checks, then a downscaled JPEG (drops EXIF/GPS) or a blob URL for a PDF. */
async function prepare(f: File): Promise<IntakePage | string> {
  if (/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name)) return 'Ảnh HEIC chưa đọc được, hãy lưu lại dạng JPG'
  if (!ACCEPT.includes(f.type)) return 'Chỉ nhận ảnh JPG, PNG, WEBP hoặc tệp PDF.'
  if (f.size > MAX_BYTES) return 'Tệp lớn hơn 20 MB. Hãy chụp lại hoặc tách trang.'
  const base = { id: `pg${++seq}`, name: f.name, state: 'ready' as const }
  // shortcut: blob URL lives for the tab session only
  if (f.type === 'application/pdf') return { ...base, uri: URL.createObjectURL(f), mime: f.type, blob: f }
  try {
    const img = await createImageBitmap(f)
    const s = Math.min(1, LONG_SIDE / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * s)
    c.height = Math.round(img.height * s)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    img.close()
    // The same data URL is the POST body and DocPage.uri, so the review page can show it and nothing needs revoking.
    const uri = c.toDataURL('image/jpeg', 0.85)
    const blob = await (await fetch(uri)).blob()
    return {
      ...base,
      uri,
      mime: 'image/jpeg',
      blob,
      width: c.width,
      height: c.height,
      small: Math.min(c.width, c.height) < 1000,
    }
  } catch {
    return 'Không mở được ảnh này. Hãy chụp lại.'
  }
}

/** XHR, not fetch: upload progress tells "Đang tải lên" from "AI đang đọc". */
function post(form: FormData, onSent: () => void): Promise<{ status: number; body: Record<string, unknown> }> {
  return new Promise((resolve) => {
    const x = new XMLHttpRequest()
    x.open('POST', '/api/ai/trich-xuat')
    x.upload.onload = onSent
    x.onload = () => {
      let body = {}
      try {
        body = JSON.parse(x.responseText)
      } catch {}
      resolve({ status: x.status, body })
    }
    x.onerror = () => resolve({ status: 0, body: { error: 'Mất kết nối. Kiểm tra mạng rồi thử lại.' } })
    x.send(form)
  })
}

/** 'yyyy-mm-dd' from the model → ISO at local noon, as fmt.parseDay does, so the day never shifts. */
const noon = (d?: string) => {
  const m = d?.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12).toISOString() : undefined
}

/** One row per key: higher confidence wins; values that differ between pages are flagged for the reviewer. */
export function mergeLabs(pages: { labs: ExtractedLab[]; page: number }[]): ExtractedLab[] {
  const out = new Map<string, ExtractedLab>()
  for (const p of pages)
    for (const raw of p.labs) {
      const l = { ...raw, page: raw.page ?? p.page }
      const prev = out.get(l.key)
      if (!prev) {
        out.set(l.key, l)
        continue
      }
      const best = l.confidence > prev.confidence ? l : prev
      out.set(
        l.key,
        prev.value === l.value
          ? best
          : {
              ...best,
              confidence: Math.min(best.confidence, 0.6),
              sourceText: `Trang ${prev.page! + 1}: ${prev.sourceText} / Trang ${l.page + 1}: ${l.sourceText}`,
            },
      )
    }
  return [...out.values()]
}

export function useIntake(patientId?: string, onUploaded?: (d: MedicalDocument) => void) {
  const [pages, setPages] = useState<IntakePage[]>([])
  const [errors, setErrors] = useState<string[]>([])
  const [kind, setKind] = useState<DocKind>('xetNghiem')
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [demo, setDemo] = useState(false)
  const [aiOff, setAiOff] = useState(serverAiOff)
  const [consent, setConsent] = useState<{ granted: boolean; at?: string }>()
  const live = useRef(pages)
  live.current = pages

  useEffect(() => {
    setConsent(undefined)
    // Pages queued for the previous patient must never be sent under the next one.
    setPages([])
    setTitle('')
    setErrors([])
    setError(undefined)
    if (!patientId) return
    let on = true
    Promise.all([api.consentGranted(patientId, 'aiReading'), api.consents(patientId)])
      .then(
        ([granted, list]) =>
          on && setConsent({ granted, at: list.filter((c) => c.kind === 'aiReading' && c.granted).at(-1)?.at }),
      )
      .catch(() => on && setConsent({ granted: false }))
    return () => {
      on = false
    }
  }, [patientId])

  const patch = (id: string, p: Partial<IntakePage>) =>
    setPages((all) => all.map((x) => (x.id === id ? { ...x, ...p } : x)))

  const add = useCallback(async (files: File[]) => {
    const prepared = await Promise.all(files.map(prepare))
    const ok = prepared.filter((p): p is IntakePage => typeof p !== 'string')
    setErrors(prepared.flatMap((p, i) => (typeof p === 'string' ? [`${files[i].name}: ${p}`] : [])))
    if (!ok.length) return
    setTitle((t) => t || ok[0].name.replace(/\.[^.]+$/, ''))
    setPages((all) => [...all, ...ok])
  }, [])

  const remove = (id: string) => setPages((all) => all.filter((p) => p.id !== id))

  /** Read every page in `ids` (max 2 at a time), then write one document from those that succeeded. */
  async function send(ids = live.current.filter((p) => p.state === 'ready').map((p) => p.id)) {
    if (!patientId || !ids.length) return
    setBusy(true)
    setError(undefined)
    setErrors([])
    // shortcut: consent checked client-side against the mock; the real API must check it server-side.
    let mode: 'ai' | 'demo' | 'manual' = !consent?.granted ? 'manual' : serverAiOff ? 'demo' : 'ai'
    const results = new Map<string, Read | undefined>()
    const queue = [...ids]
    const worker = async () => {
      for (let id = queue.shift(); id; id = queue.shift()) {
        const pg = live.current.find((p) => p.id === id)
        if (!pg) continue
        if (mode !== 'ai') {
          results.set(id, undefined)
          patch(id, { state: 'done', error: undefined })
          continue
        }
        patch(id, { state: 'uploading', error: undefined })
        const form = new FormData()
        form.append('file', pg.blob, pg.name)
        form.append('kind', kind)
        form.append('patientId', patientId)
        const r = await post(form, () => patch(id, { state: 'reading' }))
        if (r.status === 200) {
          const b = r.body as Read
          results.set(id, { ...b, sheetDate: noon(b.sheetDate) })
          patch(id, { state: 'done', read: b })
        } else if (r.status === 503) {
          serverAiOff = true
          setAiOff(true)
          mode = 'demo'
          results.set(id, undefined)
          patch(id, { state: 'done' })
        } else if (r.status === 403 && r.body.code === 'consent') {
          mode = 'manual'
          results.set(id, undefined)
          patch(id, { state: 'done' })
        } else {
          patch(id, { state: 'failed', error: String(r.body.error ?? 'AI không đọc được trang này.') })
        }
      }
    }
    await Promise.all([worker(), worker()])

    // Page order as shown, failed pages left out.
    const done = live.current.filter((p) => results.has(p.id))
    if (!done.length) {
      setBusy(false)
      return
    }
    const reads = done.map((p) => results.get(p.id))
    const pageList: DocPage[] = done.map((p, i) => ({
      uri: p.uri,
      mime: p.mime,
      quality: reads[i]?.quality,
      width: p.width,
      height: p.height,
    }))
    const firstId = reads.find((r) => r?.identity)?.identity
    const sheetDate = reads.find((r) => r?.sheetDate)?.sheetDate
    // A mixed batch that fell back mid-way sends nothing read: demo and manual both start from no values.
    const extracted =
      mode === 'ai'
        ? {
            // shortcut: a PDF is one pageList entry, so its rows point at that entry, not at the PDF's inner page.
            labs: mergeLabs(
              reads.map((r, i) => ({
                labs: (r?.labs ?? []).map((l) => ({
                  ...l,
                  page: done[i].mime === 'application/pdf' ? i : (l.page ?? i),
                })),
                page: i,
              })),
            ),
            findings:
              reads
                .map((r) => r?.findings)
                .filter(Boolean)
                .join(' ') || undefined,
          }
        : undefined
    try {
      const doc = await api.uploadDocument(
        {
          patientId,
          kind,
          title: title.trim() || done[0].name,
          pages: pageList.length,
          pageList,
          source: 'file',
          identity: firstId,
          sheetDate,
          at: sheetDate ?? new Date().toISOString(),
          reader: mode,
        },
        extracted,
      )
      setDemo(mode === 'demo')
      setPages((all) => all.filter((p) => !results.has(p.id)))
      if (live.current.every((p) => results.has(p.id))) setTitle('')
      onUploaded?.(doc)
    } catch (e) {
      // Pages stay in the strip, so nothing is lost; the user can send again.
      setError((e as Error).message)
      setPages((all) => all.map((p) => (results.has(p.id) ? { ...p, state: 'ready' } : p)))
    } finally {
      setBusy(false)
    }
  }

  return {
    pages,
    errors,
    kind,
    setKind,
    title,
    setTitle,
    busy,
    error,
    setError,
    demo,
    setDemo,
    aiOff,
    consent,
    add,
    remove,
    send,
  }
}
