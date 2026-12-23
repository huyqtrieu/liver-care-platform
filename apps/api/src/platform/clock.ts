/** Server time for auth expiries (M1-L5; reused by L6, L8). A plain object, not a DI provider: tests swap `now`. */
export const clock = { now: (): Date => new Date() }
