import { Controller, Get, Param } from '@nestjs/common';
import { Patient } from './patient.interface';
import { PatientsService } from './patients.service';

@Controller('patients')
export class PatientsController {
  constructor(private readonly patientsService: PatientsService) {}

  @Get()
  findAll(): Patient[] {
    return this.patientsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string): Patient {
    return this.patientsService.findOne(id);
  }
}
