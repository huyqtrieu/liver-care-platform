import {
  appetiteLabel,
  type GrowthEntry,
  type SymptomKey,
  symptomLabel,
  type UrineAmount,
  urineLabel,
} from '@liver-care/core'

// Urine amount has its own control, so the plain "tiểu ít" chip is not repeated.
export const symptoms = (Object.keys(symptomLabel) as SymptomKey[]).filter((k) => k !== 'nuocTieuIt')
// Signs that send the patient to hospital in triage; their chips read red.
export const dangerKeys: SymptomKey[] = ['xuatHuyet', 'lomo', 'luLan', 'khoTho', 'quenThuoc', 'phanBac']
// Only relevant after a transplant.
export const postTransplantKeys: SymptomKey[] = ['vetMo', 'tieuChay', 'quenThuoc']
export const urineOptions = (Object.keys(urineLabel) as UrineAmount[]).map((value) => ({
  value,
  label: urineLabel[value],
}))
export const appetiteOptions = (Object.keys(appetiteLabel) as NonNullable<GrowthEntry['appetite']>[]).map((value) => ({
  value,
  label: appetiteLabel[value],
}))
