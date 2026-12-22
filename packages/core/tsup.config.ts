import { defineConfig } from 'tsup'

// CJS only, for apps/api (NestJS, CommonJS). web/mobile bundlers read src/ via the "default" export (fast HMR, no watch).
export default defineConfig({
  entry: ['src/index.ts'],
  format: ['cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  target: 'es2022',
})
