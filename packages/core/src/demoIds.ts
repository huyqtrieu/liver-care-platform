/**
 * Synthetic UUIDs for the demo people (M1-L17): patients block 1, teams block 2, staff block 3 — the same style as the
 * API's ids, so mock data parses with the contracts. Short keys keep the old names readable.
 */
const uuid = (block: number, n: number) => `${block}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`
export const DEMO_IDS = {
  p1: uuid(1, 1),
  p2: uuid(1, 2),
  p3: uuid(1, 3),
  p4: uuid(1, 4),
  p5: uuid(1, 5),
  p6: uuid(1, 6),
  p7: uuid(1, 7),
  p8: uuid(1, 8),
  p9: uuid(1, 9),
  t1: uuid(2, 1),
  t2: uuid(2, 2),
  d1: uuid(3, 1),
  d2: uuid(3, 2),
  d3: uuid(3, 3),
  n1: uuid(3, 4),
  n2: uuid(3, 5),
  a1: uuid(3, 6),
} as const
