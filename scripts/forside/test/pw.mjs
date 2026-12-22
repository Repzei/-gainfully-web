// Playwright ligger i hero-prototype, saa hjemmesidens mappe ikke slaeber den med
import { createRequire } from 'node:module'
export const { chromium, webkit } = createRequire(new URL('../../../../hero-prototype/package.json', import.meta.url))('playwright')
// Standard er den engelske testside: den sender ikke videre til et andet sprog
export const URL_ = process.env.SIDE ?? 'http://127.0.0.1:8811/ny/en/'
