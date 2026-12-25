// Builds the OpenAPI document with no side effects; NOT exported from index.ts (routes never enter a bundle).
import { OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi'
import { registry } from './registry'

import './patients/symptom-report.route' // side-effect: registers endpoints (add new routes here)
import './patients/patient.route'
import './auth/staff-auth.route'
import './auth/patient-otp.route'
import './auth/push-token.route'
import './staff/staff-admin.route'
import './staff/staff-invite.route'
import './audit/audit-event.route'
import './patients/team-coverage.route'
import './access/access-grant.route'
import './access/care-team.route'
import './access/my-records.route'
import './labs/labs.route'
import './appointments/appointment.route'
import './alerts/alert.route'
import './notifications/notification.route'

export function buildOpenApiDocument() {
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'Liver Care API',
      version: '1.0.0',
      description:
        'API nền tảng quản lý người bệnh gan giai đoạn cuối & ghép gan — Khoa Gan mật tụy & Ghép gan, BV Nhi Đồng 2.',
    },
    servers: [{ url: '/v1' }],
  })
}
