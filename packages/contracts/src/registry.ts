import { z } from 'zod'
import { extendZodWithOpenApi, OpenAPIRegistry } from '@asteasolutions/zod-to-openapi'

// Patch Zod once so registry.register() can attach .openapi(refId) metadata (zod 4 compatible).
extendZodWithOpenApi(z)

/** Singleton; separate file so *.route.ts never creates an import cycle with openapi.ts. */
export const registry = new OpenAPIRegistry()
