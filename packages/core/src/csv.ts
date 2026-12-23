/**
 * RFC 4180 CSV → rows of cells (M2-L16 patient import). Quoted cells may hold commas, newlines and "" for a quote;
 * CRLF or LF line ends; a UTF-8 BOM (Excel) is dropped; blank lines are skipped. Throws on an unclosed quote.
 */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '')
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const endRow = () => {
    row.push(cell)
    if (row.some((c) => c.trim() !== '')) rows.push(row)
    row = []
    cell = ''
  }
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch !== '"') cell += ch
      else if (src[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = false
    } else if (ch === '"' && cell === '') quoted = true
    else if (ch === ',') {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      endRow()
    } else cell += ch
  }
  if (quoted) throw new Error('Unclosed quote in CSV')
  if (cell !== '' || row.length) endRow()
  return rows
}
