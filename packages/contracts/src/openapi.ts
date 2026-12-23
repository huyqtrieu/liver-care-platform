// Doc-generation script; NOT exported from index.ts (runs only when building docs).
import { mkdirSync, writeFileSync } from 'node:fs'
import { buildOpenApiDocument } from './openapiDocument'

mkdirSync('openapi', { recursive: true })
writeFileSync('openapi/openapi.json', JSON.stringify(buildOpenApiDocument(), null, 2))
