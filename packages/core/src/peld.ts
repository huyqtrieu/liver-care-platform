/**
 * Classic PELD (UNOS 2002), units as Vietnamese labs report them:
 * bilirubin µmol/L, albumin g/L, INR unitless.
 *
 * shortcut: classic formula only. OPTN changed PELD on 2023-07-13 (different terms
 * and constants); add `peldOptn2023` once the department picks which one it records.
 */
export interface PeldInput {
  bilirubinUmol: number
  albuminGL: number
  inr: number
  ageMonths: number
  growthZ: number
}

const floorOne = (n: number) => Math.max(n, 1)

export function peld({ bilirubinUmol, albuminGL, inr, ageMonths, growthZ }: PeldInput): number {
  const bili = floorOne(bilirubinUmol / 17.1) // → mg/dL
  const alb = floorOne(albuminGL / 10) // → g/dL
  const score =
    0.48 * Math.log(bili) +
    1.857 * Math.log(floorOne(inr)) -
    0.687 * Math.log(alb) +
    (ageMonths < 12 ? 0.436 : 0) +
    (growthZ < -2 ? 0.667 : 0)
  return Math.round(score * 10)
}

/** Department-facing band, not an allocation rule. */
export function peldBand(score: number): 'high' | 'moderate' | 'low' {
  if (score >= 20) return 'high'
  if (score >= 10) return 'moderate'
  return 'low'
}
