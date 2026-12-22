import { join } from 'node:path'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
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
