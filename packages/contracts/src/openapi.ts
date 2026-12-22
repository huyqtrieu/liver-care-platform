// Doc-generation script; NOT exported from index.ts (runs only when building docs).
import { mkdirSync, writeFileSync } from 'node:fs'
import { OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi'
import { registry } from './registry'

import './patients/symptom-report.route' // side-effect: registers endpoints (add new routes here)
import './patients/patient.route'
import './auth/staff-auth.route'

const doc = new OpenApiGeneratorV31(registry.definitions).generateDocument({
  openapi: '3.1.0',
  info: {
    title: 'Liver Care API',
    version: '1.0.0',
    description:
      'API nền tảng quản lý người bệnh gan giai đoạn cuối & ghép gan — Khoa Gan mật tụy & Ghép gan, BV Nhi Đồng 2.',
  },
  servers: [{ url: '/v1' }],
})

mkdirSync('openapi', { recursive: true })
writeFileSync('openapi/openapi.json', JSON.stringify(doc, null, 2))
