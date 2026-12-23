// M2-L16: CSV reader for the patient import (FR-109).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseCsv } from './csv.ts'

test('plain rows, LF and CRLF, last line without newline', () => {
  assert.deepEqual(parseCsv('a,b\r\nc,d\ne,f'), [
    ['a', 'b'],
    ['c', 'd'],
    ['e', 'f'],
  ])
})

test('quoted cells keep commas, newlines and doubled quotes', () => {
  assert.deepEqual(parseCsv('"Nguyễn, Văn A","dòng 1\ndòng 2","nói ""chào"""\n'), [
    ['Nguyễn, Văn A', 'dòng 1\ndòng 2', 'nói "chào"'],
  ])
})

test('Excel BOM dropped, blank lines skipped, empty cells kept', () => {
  assert.deepEqual(parseCsv('﻿hoTen,maBV\n\n , \nAn,\n'), [
    ['hoTen', 'maBV'],
    ['An', ''],
  ])
})

test('unclosed quote throws', () => {
  assert.throws(() => parseCsv('"abc,d\n'), /Unclosed quote/)
})
