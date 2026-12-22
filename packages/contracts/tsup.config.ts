import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/index.ts'], // only index.ts — route/openapi never enter the app bundle
  format: ['esm', 'cjs'], // api (CJS) + web/mobile (ESM)
  dts: true, // dist/index.d.ts — types for all three sides
  sourcemap: true,
  clean: true,
  target: 'es2022', // matches apps/api & apps/web
  external: ['zod'], // peer dep: never bundle, never re-resolve
})
