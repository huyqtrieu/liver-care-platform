// pressKeys: Enter and Space press a role="button" element; other keys pass through (WCAG 2.1.1).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pressKeys } from '../src/a11y.ts'

test('Enter and Space call onPress and prevent the default; other keys do nothing', () => {
  let pressed = 0
  let prevented = 0
  const { onKeyDown } = pressKeys(() => pressed++)
  const key = (k) => onKeyDown({ key: k, preventDefault: () => prevented++ })
  key('Enter')
  key(' ')
  key('Tab')
  key('a')
  assert.deepEqual([pressed, prevented], [2, 2])
})
