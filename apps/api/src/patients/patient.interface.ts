export type Severity = 'danger' | 'caution' | 'stable';

export interface Patient {
  id: string;
  code: string;
  name: string;
  dob: string;
  sex: 'nam' | 'nu';
  bloodGroup: string;
  diagnosis: string;
  severity: Severity;
}
