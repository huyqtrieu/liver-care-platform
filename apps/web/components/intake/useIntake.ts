'use client'

import { api, type DocKind, type DocPage, type MedicalDocument } from '@liver-care/core'
import { useCallback, useEffect, useRef, useState } from 'react'

const MAX_BYTES = 20 * 1024 * 1024
const ACCEPT = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
const LONG_SIDE = 2000

export interface IntakePage {
  id: string
  name: string
  uri: string
  mime: string
  width?: number
  height?: number
  /** Short side under 1000 px: may be hard to read. */
  small?: boolean
}

let seq = 0

/** Per-file checks, then a downscaled JPEG (drops EXIF/GPS) or a blob URL for a PDF. */
async function prepare(f: File): Promise<IntakePage | string> {
  if (/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name)) return 'Ảnh HEIC chưa đọc được, hãy lưu lại dạng JPG'
  if (!ACCEPT.includes(f.type)) return 'Chỉ nhận ảnh JPG, PNG, WEBP hoặc tệp PDF.'
  if (f.size > MAX_BYTES) return 'Tệp lớn hơn 20 MB. Hãy chụp lại hoặc tách trang.'
  const base = { id: `pg${++seq}`, name: f.name }
  // shortcut: blob URL lives for the tab session only
  if (f.type === 'application/pdf') return { ...base, uri: URL.createObjectURL(f), mime: f.type }
  try {
    const img = await createImageBitmap(f)
    const s = Math.min(1, LONG_SIDE / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * s)
    c.height = Math.round(img.height * s)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    img.close()
    // DocPage.uri holds the data URL, so the review page can show it and nothing needs revoking.
    const uri = c.toDataURL('image/jpeg', 0.85)
    return {
      ...base,
      uri,
      mime: 'image/jpeg',
      width: c.width,
      height: c.height,
      small: Math.min(c.width, c.height) < 1000,
    }
  } catch {
    return 'Không mở được ảnh này. Hãy chụp lại.'
  }
}

export function useIntake(patientId?: string, onUploaded?: (d: MedicalDocument) => void) {
  const [pages, setPages] = useState<IntakePage[]>([])
  const [errors, setErrors] = useState<string[]>([])
  const [kind, setKind] = useState<DocKind>('xetNghiem')
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [demo, setDemo] = useState(false)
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

  const add = useCallback(async (files: File[]) => {
    const prepared = await Promise.all(files.map(prepare))
    const ok = prepared.filter((p): p is IntakePage => typeof p !== 'string')
    setErrors(prepared.flatMap((p, i) => (typeof p === 'string' ? [`${files[i].name}: ${p}`] : [])))
    if (!ok.length) return
    setTitle((t) => t || ok[0].name.replace(/\.[^.]+$/, ''))
    setPages((all) => [...all, ...ok])
  }, [])

  const remove = (id: string) => setPages((all) => all.filter((p) => p.id !== id))

  /**
   * Demo/mock mode only: one mock document from the pages in `ids`. Nothing leaves the browser for reading (GAP-20): with
   * consent the mock's labelled demo reader fills sample values (FR-406 prototype), without it staff type them in.
   * The real API intake is RealDocuments (upload, then POST /v1/documents/:id/extract, M3.12b).
   */
  async function send(ids = live.current.map((p) => p.id)) {
    if (!patientId || !ids.length) return
    setBusy(true)
    setError(undefined)
    setErrors([])
    const mode = consent?.granted ? 'demo' : 'manual'
    const done = live.current.filter((p) => ids.includes(p.id))
    const pageList: DocPage[] = done.map((p) => ({ uri: p.uri, mime: p.mime, width: p.width, height: p.height }))
    try {
      const doc = await api.uploadDocument({
        patientId,
        kind,
        title: title.trim() || done[0].name,
        pages: pageList.length,
        pageList,
        source: 'file',
        at: new Date().toISOString(),
        reader: mode,
      })
      setDemo(mode === 'demo')
      setPages((all) => all.filter((p) => !ids.includes(p.id)))
      if (live.current.every((p) => ids.includes(p.id))) setTitle('')
      onUploaded?.(doc)
    } catch (e) {
      // Pages stay in the strip, so nothing is lost; the user can send again.
      setError((e as Error).message)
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
    consent,
    add,
    remove,
    send,
  }
}
