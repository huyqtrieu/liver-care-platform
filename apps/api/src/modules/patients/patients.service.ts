import type { PatientDetail, PatientList, PatientSummary } from '@liver-care/contracts'
import { Injectable, NotFoundException } from '@nestjs/common'

// shortcut: in-memory seed shaped by the contract; replaced by the Drizzle repository in T4b.
// Synthetic v4 UUIDs, one range per entity type: patients 1…, teams 2…, doctors 3….
const base = {
  teamId: '20000000-0000-4000-8000-000000000001',
  doctorId: '30000000-0000-4000-8000-000000000001',
  transplantedAt: null,
}
const detail = {
  address: null,
  insuranceNo: null,
  kasaiDate: null,
  weightKg: null,
  heightCm: null,
  growthZ: null,
  caregiver: null,
  emergencyContact: null,
  version: 1,
}
const patients: PatientDetail[] = [
  {
    ...base,
    ...detail,
    id: '10000000-0000-4000-8000-000000000001',
    code: 'GN-2411',
    name: 'Trần Minh Khang',
    dob: '2026-04-02',
    sex: 'nam',
    bloodGroup: 'O+',
    diagnosis: 'Teo mật bẩm sinh',
  },
  {
    ...base,
    ...detail,
    id: '10000000-0000-4000-8000-000000000002',
    code: 'GN-2388',
    name: 'Lê Ngọc Bảo An',
    dob: '2024-09-11',
    sex: 'nu',
    bloodGroup: 'A+',
    diagnosis: 'Xơ gan ứ mật',
  },
  {
    ...base,
    ...detail,
    id: '10000000-0000-4000-8000-000000000003',
    code: 'GN-2352',
    name: 'Phạm Gia Huy',
    dob: '2025-11-23',
    sex: 'nam',
    bloodGroup: 'B+',
    diagnosis: 'Hội chứng Alagille',
  },
  {
    ...base,
    ...detail,
    id: '10000000-0000-4000-8000-000000000004',
    code: 'GN-2290',
    name: 'Đỗ Thảo Vy',
    dob: '2021-06-30',
    sex: 'nu',
    bloodGroup: 'A-',
    diagnosis: 'Suy gan cấp',
  },
]

const summary = ({
  id,
  code,
  name,
  dob,
  sex,
  bloodGroup,
  diagnosis,
  teamId,
  doctorId,
  transplantedAt,
}: PatientDetail) =>
  ({ id, code, name, dob, sex, bloodGroup, diagnosis, teamId, doctorId, transplantedAt }) satisfies PatientSummary

@Injectable()
export class PatientsService {
  // Query arrives parsed by patientListQuerySchema (defaults applied).
  findAll({ page, pageSize }: { page: number; pageSize: number }): PatientList {
    const start = (page - 1) * pageSize
    return {
      data: patients.slice(start, start + pageSize).map(summary),
      pagination: { page, pageSize, totalItems: patients.length, totalPages: Math.ceil(patients.length / pageSize) },
    }
  }

  findOne(id: string): PatientDetail {
    const patient = patients.find((p) => p.id === id)
    // No id in the message: ids are request input (SEC-11).
    if (!patient) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy hồ sơ người bệnh.' })
    return patient
  }
}
