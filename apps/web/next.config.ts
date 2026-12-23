import { join } from 'node:path'
import type { NextConfig } from 'next'
import { demoBuildError } from '../../packages/core/src/demo-guard'

// GAP-18: no demo sign-in shortcuts in a production build (Vercel preview excepted).
const demoError = demoBuildError(process.env)
if (demoError) throw new Error(demoError)

const nextConfig: NextConfig = {
  // M2-L4: real sign-in through the BFF when API_BASE_URL is set; otherwise the prototype mock (lib/mode.ts).
  env: { NEXT_PUBLIC_BFF: process.env.API_BASE_URL ? '1' : '' },
  // Docker image (apps/web/Dockerfile) ships the traced standalone server; root = monorepo so workspace packages are traced.
  output: 'standalone',
  outputFileTracingRoot: join(import.meta.dirname, '../..'),
  transpilePackages: [
    '@liver-care/core',
    '@liver-care/ui',
    'tamagui',
    'react-native-web',
    '@tamagui/react-native-svg',
    'lucide-react-native',
  ],
  turbopack: {
    resolveAlias: { 'react-native': 'react-native-web', 'react-native-svg': '@tamagui/react-native-svg' },
    resolveExtensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.mjs', '.js', '.json'],
  },
}

export default nextConfig
