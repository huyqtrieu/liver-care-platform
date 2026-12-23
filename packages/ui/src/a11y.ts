/**
 * Enter/Space for a non-button element with role="button" (WCAG 2.1.1, NFR-020): on the web Tamagui maps onPress to a
 * click on a div, which the keyboard never fires. Spread it next to onPress: `{...pressKeys(fn)}`.
 */
export const pressKeys = (onPress: () => void) => ({
  onKeyDown: (e: { key: string; preventDefault: () => void }) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    onPress()
  },
})
