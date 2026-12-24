/**
 * Set while a report is on its way. A session that ends meanwhile sends the family to the sign-in screen and drops the
 * report with the screen, so that screen has to say it (HZ-03). Memory only: no health data, only that there was one.
 */
let sending = false
export const setSending = (v: boolean) => {
  sending = v
}
export const takeUnsent = () => {
  const lost = sending
  sending = false
  return lost
}
