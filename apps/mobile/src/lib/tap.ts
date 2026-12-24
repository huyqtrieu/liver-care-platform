import { pressKeys } from '@liver-care/ui'

type TapRole = 'button' | 'link' | 'checkbox' | 'tab'

/**
 * Props for a stack that acts as a control. tabIndex 0 is what makes Tamagui set `accessible` on native: without it
 * VoiceOver and TalkBack never announce the control. The stack then reads as one element, so never put another button
 * inside it, and give an aria-label only when it says at least as much as the text it replaces.
 */
export const tap = (onPress: () => void, role: TapRole = 'button') =>
  ({ role, tabIndex: 0, onPress, cursor: 'pointer', ...pressKeys(onPress) }) as const
