/**
 * Real API (M2-L5) when the build sets EXPO_PUBLIC_API_BASE_URL; otherwise the app runs on the mock in packages/core.
 * Signed in for real, the screens still run on the mock account of the same role (GAP-28 bridge, as the web).
 */
export const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL
export const REAL_API = !!API_BASE
