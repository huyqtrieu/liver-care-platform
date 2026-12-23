import type { Consumer } from './platform/subscribe'

/** Event consumers run by the worker (ADR-017 §8). Empty in M1: the first ones arrive with M3/M5. */
export const CONSUMERS: Consumer[] = []
