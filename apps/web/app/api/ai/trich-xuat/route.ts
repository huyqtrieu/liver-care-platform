import { meSchema } from '@liver-care/contracts'
import { type LabKey, labKeys, mockAiGate } from '@liver-care/core'
import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { callApi, withSession } from '@/lib/bff/server'
import { MOCK_FOR_ROLE, REAL_AUTH } from '@/lib/mode'

/**
 * POST multipart/form-data { file: image|pdf, kind: DocKind, patientId }
 * → { labs: ExtractedLab[], findings?, identity?: ReadIdentity, sheetDate?: 'yyyy-mm-dd', quality }
 *
 * Reads a Vietnamese lab sheet, imaging report or prescription and returns
 * values for a doctor to confirm. It never writes to the record itself.
 *
 * Privacy: the file goes only to the hospital's internal OCR server (OCR_SERVICE_URL), never to a
 * foreign AI vendor. Gates: staff session (demo cookie, or the BFF session), patient scope and the patient's aiReading
 * consent, under Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 + Nghị định 356/2025/NĐ-CP.
 */

export const runtime = 'nodejs'

const LAB_KEYS = labKeys as [LabKey, ...LabKey[]]

const Extraction = z.object({
  labs: z.array(
    z.object({
      key: z.enum(LAB_KEYS),
      value: z.number(),
      confidence: z.number(),
      sourceText: z.string(),
      text: z.string().nullable(),
      ref: z.string().nullable(),
      unit: z.string().nullable(),
      flag: z.enum(['high', 'low', 'pos']).nullable(),
      page: z.number().int().nullable(),
    }),
  ),
  findings: z.string().nullable(),
  identity: z
    .object({
      name: z.string().nullable(),
      dob: z.string().nullable(),
      birthYear: z.number().int().nullable(),
      code: z.string().nullable(),
      sourceText: z.string(),
    })
    .nullable(),
  sheetDate: z.string().nullable(),
  quality: z.enum(['ok', 'blurry', 'glare', 'cut']),
})

const MAX_BYTES = 20 * 1024 * 1024
const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
const OCR_TIMEOUT_MS = 120_000

/**
 * Mock mode: the demo cookie. Real mode (M2-L4): the BFF session, mapped to the mock account of the same role because
 * the gate below still reads the mock seed (GAP-28, lib/mode.ts). This route goes in M3 (GAP-20).
 */
async function sessionUser(req: NextRequest): Promise<string | undefined> {
  if (!REAL_AUTH) return req.cookies.get('lc_demo')?.value
  const res = await withSession((token) => callApi('/v1/me', { token, from: req.headers }))
  if (!res.ok) return undefined
  const me = meSchema.safeParse(await res.json())
  return me.success ? MOCK_FOR_ROLE[me.data.role] : undefined
}

export async function POST(req: NextRequest) {
  // Without an OCR server the UI falls back to the demo reader.
  const ocrUrl = process.env.OCR_SERVICE_URL
  if (!ocrUrl) return Response.json({ error: 'Máy chủ đọc tài liệu (OCR) chưa được cấu hình.' }, { status: 503 })
  // [backend] real session + scope + consent check, rate limit 30/user/hour.
  const userId = await sessionUser(req)
  if (!userId) return Response.json({ error: 'Phiên đăng nhập đã hết hạn.' }, { status: 401 })

  // Cast: React Native's global FormData typings shadow the DOM ones in this monorepo.
  const form = (await req.formData().catch(() => null)) as unknown as {
    get(name: string): FormDataEntryValue | null
  } | null
  // shortcut: the gate reads the server's own seed copy (the mock lives in the browser), replace with a real session lookup.
  const gate = mockAiGate(userId, String(form?.get('patientId') ?? ''))
  if (gate === 'unauth') return Response.json({ error: 'Phiên đăng nhập đã hết hạn.' }, { status: 401 })
  if (gate === 'forbidden')
    return Response.json({ error: 'Bạn không phụ trách người bệnh này.', code: 'scope' }, { status: 403 })
  if (gate === 'noConsent')
    return Response.json({ error: 'Người bệnh chưa đồng ý cho AI đọc.', code: 'consent' }, { status: 403 })
  const file = form?.get('file')
  if (!(file instanceof File)) return Response.json({ error: 'Thiếu tệp kết quả.' }, { status: 400 })
  if (file.size > MAX_BYTES)
    return Response.json({ error: 'Tệp lớn hơn 20 MB. Hãy chụp lại hoặc tách trang.' }, { status: 413 })
  if (!ACCEPTED_TYPES.includes(file.type))
    return Response.json({ error: 'Chỉ nhận ảnh JPG, PNG, WEBP hoặc tệp PDF.' }, { status: 415 })

  const out = new FormData()
  out.append('file', file, file.name)
  out.append('kind', String(form?.get('kind') ?? 'khac'))
  let res: Response
  try {
    res = await fetch(`${ocrUrl.replace(/\/+$/, '')}/extract`, {
      method: 'POST',
      body: out as unknown as BodyInit,
      signal: AbortSignal.timeout(OCR_TIMEOUT_MS),
    })
  } catch {
    return Response.json({ error: 'Máy chủ OCR không phản hồi. Thử lại sau.' }, { status: 502 })
  }
  if (res.status === 422)
    return Response.json({ error: 'Không đọc được tài liệu này. Bác sĩ đọc trực tiếp bản gốc.' }, { status: 422 })
  if (res.status === 400 || res.status === 415)
    return Response.json({ error: 'Tệp không đọc được (có thể bị hỏng hoặc có mật khẩu).' }, { status: 400 })
  if (res.status === 429)
    return Response.json({ error: 'Máy chủ OCR đang quá tải. Thử lại sau ít phút.' }, { status: 429 })
  if (!res.ok) return Response.json({ error: 'Máy chủ OCR tạm thời lỗi. Thử lại sau.' }, { status: 502 })

  // The OCR server is internal but still a trust boundary: never pass through an unchecked shape.
  const parsed = Extraction.safeParse(await res.json().catch(() => null))
  if (!parsed.success)
    return Response.json({ error: 'Máy chủ OCR trả kết quả không hợp lệ. Thử lại hoặc đọc bản gốc.' }, { status: 502 })

  const r = parsed.data
  return Response.json({
    labs: r.labs.map((l) => ({
      key: l.key,
      value: l.value,
      sourceText: l.sourceText,
      confidence: Math.min(Math.max(l.confidence, 0), 1),
      text: l.text ?? undefined,
      ref: l.ref ?? undefined,
      unit: l.unit ?? undefined,
      flag: l.flag ?? undefined,
      page: l.page ?? undefined,
    })),
    findings: r.findings ?? undefined,
    identity: r.identity
      ? {
          name: r.identity.name ?? undefined,
          dob: r.identity.dob ?? undefined,
          birthYear: r.identity.birthYear ?? undefined,
          code: r.identity.code ?? undefined,
          sourceText: r.identity.sourceText,
        }
      : undefined,
    sheetDate: r.sheetDate ?? undefined,
    quality: r.quality,
  })
}
