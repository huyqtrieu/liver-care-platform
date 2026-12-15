import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { labKeys, labMeta, mockAiGate, type LabKey } from '@gan/core'
import type { NextRequest } from 'next/server'
import { z } from 'zod'

/**
 * POST multipart/form-data { file: image|pdf, kind: DocKind, patientId }
 * → { labs: ExtractedLab[], findings?, identity?: ReadIdentity, sheetDate?: 'yyyy-mm-dd', quality }
 *
 * Reads a Vietnamese lab sheet, imaging report or prescription and returns
 * values for a doctor to confirm. It never writes to the record itself.
 *
 * Privacy: this sends a medical document to the Anthropic API. Gates: staff session
 * (demo cookie), AI_DPA_SIGNED=1 (data-processing agreement), patient scope and the
 * patient's aiReading consent, under Nghị định 13/2023/NĐ-CP.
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

const catalogue = LAB_KEYS.map((k) => {
  const m = labMeta[k]
  return `- ${k}: ${m.label}${m.qual ? ' (định tính)' : m.unit ? `, ${m.unit}` : ''}`
}).join('\n')

const SYSTEM = `You read Vietnamese medical documents for a hepatobiliary and liver transplant department that treats children and adults, and copy values into a form. A doctor checks every value before it is saved.

Lab keys and the units to return them in (convert if the sheet uses another unit, and say so in sourceText):
${catalogue}

Conversions: bilirubin mg/dL × 17.1 → µmol/L; albumin and protein g/dL × 10 → g/L; hemoglobin g/L ÷ 10 → g/dL; creatinine mg/dL × 88.4 → µmol/L; 10^3/µL = G/L; 10^6/µL = T/L. INR is unitless: never put prothrombin seconds or % in inr (seconds → pt, % → ptPercent, TCK → aptt).

Rules:
- Only include a value that is printed on the document. Never infer or estimate a missing value. Skip tests that are not in the list.
- Phone photos are often skewed: match each value to its test name along the same printed row before reading it.
- sourceText is the exact text you read for that row, in the document's language, including unit and reference range as printed.
- ref: the reference range exactly as printed on that row, else null. unit: the unit as printed, else null.
- flag: "high" or "low" when the sheet marks the value abnormal (bold, underlined, H/L, or outside its printed range), "pos" for a positive (Dương tính) qualitative result, else null.
- Qualitative tests: text is the printed word ("Âm tính", "Dương tính"), value is the printed index number (0 if none is printed). Numeric tests: text null.
- confidence is your probability (0 to 1) that value and key are right. Use below 0.8 when the print is blurred, handwritten, cut off, the row alignment is unclear, or the unit is ambiguous.
- findings: for imaging, endoscopy or prescriptions, a short Vietnamese summary of what the document states (no interpretation, no diagnosis). Null for a pure lab sheet.
- identity: copy patient name, date or year of birth and record code exactly as printed, keeping diacritics as printed. Never guess or complete them. dob as yyyy-mm-dd only when a full date is printed; birthYear when only the year is printed; null fields when not printed; identity null when no patient block is printed. sourceText is the patient block as printed.
- sheetDate: specimen collection date if printed, else report date, as yyyy-mm-dd; null if none is printed.
- quality: blurry, glare or cut when any value row is hard to read or cut off; else ok.
- page: 0-based page of a PDF the row was read from; null for an image.`

const MAX_BYTES = 20 * 1024 * 1024
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const

export async function POST(req: NextRequest) {
  // Without credentials the UI falls back to the demo reader.
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    return Response.json({ error: 'AI chưa được cấu hình trên máy chủ.' }, { status: 503 })
  }
  // [backend] real session + scope + consent check, rate limit 30/user/hour, DPA with the provider, cross-border dossier (NĐ13 Art. 25).
  const userId = req.cookies.get('gan_demo')?.value
  if (!userId) return Response.json({ error: 'Phiên đăng nhập đã hết hạn.' }, { status: 401 })
  // No file leaves the hospital before the data-processing agreement is signed; the UI then uses the demo reader and says so.
  if (process.env.AI_DPA_SIGNED !== '1') {
    return Response.json({ error: 'Chưa có thỏa thuận xử lý dữ liệu với nhà cung cấp AI.', code: 'dpa' }, { status: 403 })
  }

  // Cast: React Native's global FormData typings shadow the DOM ones in this monorepo.
  const form = (await req.formData().catch(() => null)) as unknown as { get(name: string): FormDataEntryValue | null } | null
  // shortcut: the gate reads the server's own seed copy (the mock lives in the browser), replace with a real session lookup.
  const gate = mockAiGate(userId, String(form?.get('patientId') ?? ''))
  if (gate === 'unauth') return Response.json({ error: 'Phiên đăng nhập đã hết hạn.' }, { status: 401 })
  if (gate === 'forbidden') return Response.json({ error: 'Bạn không phụ trách người bệnh này.', code: 'scope' }, { status: 403 })
  if (gate === 'noConsent') return Response.json({ error: 'Người bệnh chưa đồng ý cho AI đọc.', code: 'consent' }, { status: 403 })
  const file = form?.get('file')
  if (!(file instanceof File)) return Response.json({ error: 'Thiếu tệp kết quả.' }, { status: 400 })
  if (file.size > MAX_BYTES) return Response.json({ error: 'Tệp lớn hơn 20 MB. Hãy chụp lại hoặc tách trang.' }, { status: 413 })

  const data = Buffer.from(await file.arrayBuffer()).toString('base64')
  const mediaType = file.type
  let source: Anthropic.Beta.BetaContentBlockParam
  if (mediaType === 'application/pdf') {
    source = { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } }
  } else if ((IMAGE_TYPES as readonly string[]).includes(mediaType)) {
    source = { type: 'image', source: { type: 'base64', media_type: mediaType as (typeof IMAGE_TYPES)[number], data } }
  } else {
    return Response.json({ error: 'Chỉ nhận ảnh JPG, PNG, WEBP hoặc tệp PDF.' }, { status: 415 })
  }

  const client = new Anthropic()
  try {
    const message = await client.beta.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      // Reading a printed sheet is routine; medium keeps latency low.
      output_config: { effort: 'medium', format: betaZodOutputFormat(Extraction) },
      // Server-side fallback if the primary model declines (e.g. a false-positive safety refusal).
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: [source, { type: 'text', text: `Loại tài liệu theo người tải lên: ${String(form?.get('kind') ?? 'khac')}. Trích xuất theo hướng dẫn.` }],
        },
      ],
    })

    if (message.stop_reason === 'refusal') {
      return Response.json({ error: 'AI không đọc được tài liệu này. Bác sĩ đọc trực tiếp bản gốc.' }, { status: 422 })
    }
    if (message.stop_reason === 'max_tokens' || !message.parsed_output) {
      return Response.json({ error: 'AI trả kết quả không đầy đủ. Thử lại hoặc đọc bản gốc.' }, { status: 502 })
    }

    const out = message.parsed_output
    return Response.json({
      labs: out.labs.map((l) => ({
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
      findings: out.findings ?? undefined,
      identity: out.identity
        ? {
            name: out.identity.name ?? undefined,
            dob: out.identity.dob ?? undefined,
            birthYear: out.identity.birthYear ?? undefined,
            code: out.identity.code ?? undefined,
            sourceText: out.identity.sourceText,
          }
        : undefined,
      sheetDate: out.sheetDate ?? undefined,
      quality: out.quality,
    })
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      return Response.json({ error: 'AI đang quá tải. Thử lại sau ít phút.' }, { status: 429 })
    }
    if (error instanceof Anthropic.AuthenticationError) {
      return Response.json({ error: 'Khóa AI trên máy chủ không hợp lệ.' }, { status: 503 })
    }
    if (error instanceof Anthropic.BadRequestError) {
      return Response.json({ error: 'Tệp không đọc được (có thể bị hỏng hoặc có mật khẩu).' }, { status: 400 })
    }
    if (error instanceof Anthropic.APIError) {
      return Response.json({ error: 'Dịch vụ AI tạm thời lỗi. Thử lại sau.' }, { status: 502 })
    }
    throw error
  }
}
