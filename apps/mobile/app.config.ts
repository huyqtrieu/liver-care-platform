import type { ConfigContext, ExpoConfig } from 'expo/config'
import { mobileDemoBuildError } from '../../packages/core/src/demo-guard.ts'

// GAP-18 (M2-L5): a production build with the demo picker (EXPO_PUBLIC_DEMO=1) stops here; app.json stays the config.
export default ({ config }: ConfigContext): ExpoConfig => {
  const error = mobileDemoBuildError(process.env)
  if (error) throw new Error(error)
  return config as ExpoConfig
}
