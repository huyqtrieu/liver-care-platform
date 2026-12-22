import { Injectable } from '@nestjs/common';

export interface HealthStatus {
  status: 'ok';
  uptime: number;
}

@Injectable()
export class AppService {
  getHealth(): HealthStatus {
    return { status: 'ok', uptime: process.uptime() };
  }
}
