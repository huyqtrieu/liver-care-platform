import { Injectable, NotFoundException } from '@nestjs/common';
import { Patient } from './patient.interface';

const patients: Patient[] = [
  {
    id: 'p1',
    code: 'GN-2411',
    name: 'Trần Minh Khang',
    dob: '2026-04-02',
    sex: 'nam',
    bloodGroup: 'O+',
    diagnosis: 'Teo mật bẩm sinh',
    severity: 'danger',
  },
  {
    id: 'p2',
    code: 'GN-2388',
    name: 'Lê Ngọc Bảo An',
    dob: '2024-09-11',
    sex: 'nu',
    bloodGroup: 'A+',
    diagnosis: 'Xơ gan ứ mật',
    severity: 'caution',
  },
  {
    id: 'p3',
    code: 'GN-2352',
    name: 'Phạm Gia Huy',
    dob: '2025-11-23',
    sex: 'nam',
    bloodGroup: 'B+',
    diagnosis: 'Hội chứng Alagille',
    severity: 'stable',
  },
  {
    id: 'p4',
    code: 'GN-2290',
    name: 'Đỗ Thảo Vy',
    dob: '2021-06-30',
    sex: 'nu',
    bloodGroup: 'A-',
    diagnosis: 'Suy gan cấp',
    severity: 'danger',
  },
];

@Injectable()
export class PatientsService {
  findAll(): Patient[] {
    return patients;
  }

  findOne(id: string): Patient {
    const patient = patients.find((p) => p.id === id);
    if (!patient) {
      throw new NotFoundException(`Không tìm thấy hồ sơ người bệnh có id "${id}".`);
    }
    return patient;
  }
}
