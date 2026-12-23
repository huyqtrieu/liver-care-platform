import { defineConfig } from 'vitest/config'

// `pnpm test:int` (needs `pnpm infra:up`); plain `pnpm test` excludes test/int and needs no infrastructure.
export default defineConfig({
  test: {
    dir: 'test/int',
    globalSetup: ['test/int/setup.mjs'],
    // One shared DB: the outbox relay claims every pending row, so files must not interleave (M1-L12/L13).
    fileParallelism: false,
  },
})
