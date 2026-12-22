import { defineConfig } from 'tsup'

export default defineConfig({
  // index = client contracts; events = server-only domain events (ADR-017). route/openapi never enter a bundle.
  entry: { index: 'src/index.ts', events: 'src/events/index.ts' },
  format: ['esm', 'cjs'], // api (CJS) + web/mobile (ESM)
  dts: true, // dist/index.d.ts — types for all three sides
  sourcemap: true,
  clean: true,
  target: 'es2022', // matches apps/api & apps/web
  external: ['zod'], // peer dep: never bundle, never re-resolve
})
