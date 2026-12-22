/**
 * MELD 3.0 (Kim et al., Gastroenterology 2021; OPTN since 2023), from Vietnamese lab units:
 * bilirubin µmol/L, creatinine µmol/L, albumin g/L, sodium mmol/L, INR unitless.
 */
export interface MeldInput {
  bilirubinUmol: number
  creatinineUmol: number
  albuminGL: number
  sodium: number
  inr: number
  female: boolean
  /** OPTN: dialysis ≥2 times in the prior 7 days, or CVVHD ≥24 h, sets creatinine to 3.0 mg/dL. */
  dialysis?: boolean
}

const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi)

export function meld3({ bilirubinUmol, creatinineUmol, albuminGL, sodium, inr, female, dialysis }: MeldInput): number {
  const bili = Math.max(bilirubinUmol / 17.1, 1)
  const cr = dialysis ? 3 : clamp(creatinineUmol / 88.4, 1, 3)
  const alb = clamp(albuminGL / 10, 1.5, 3.5)
  const na = clamp(sodium, 125, 137)
  const i = Math.max(inr, 1)
  const score =
    (female ? 1.33 : 0) +
    4.56 * Math.log(bili) +
    0.82 * (137 - na) -
    0.24 * (137 - na) * Math.log(bili) +
    9.09 * Math.log(i) +
    11.14 * Math.log(cr) +
    1.85 * (3.5 - alb) -
    1.83 * (3.5 - alb) * Math.log(cr) +
    6
  return Math.round(score)
}
