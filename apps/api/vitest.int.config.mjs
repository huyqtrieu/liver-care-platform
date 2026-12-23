import { defineConfig } from 'vitest/config'

// `pnpm test:int` (needs `pnpm infra:up`); plain `pnpm test` excludes test/int and needs no infrastructure.
export default defineConfig({
  test: {
    dir: 'test/int',
    globalSetup: ['test/int/setup.mjs'],
  },
})
