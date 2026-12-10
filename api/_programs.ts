import { createHash, timingSafeEqual } from 'node:crypto'

/**
 * Program codes. Only a SHA-256 of each code (trimmed, lower-cased) is kept here, so the code never ships to
 * the browser. To add one: node -e "console.log(require('crypto').createHash('sha256').update('the code').digest('hex'))"
 */
const CODES: { sha256: string; program: string }[] = [
  { sha256: 'd8cf94b5683a7595f7cd142194272575056a7736602e35677a90d3cd47dbb99f', program: 'special' },
]

/** The program a code unlocks, or null. */
export function programForCode(code: string): string | null {
  const h = createHash('sha256').update(code.trim().toLowerCase()).digest()
  for (const c of CODES) {
    const want = Buffer.from(c.sha256, 'hex')
    if (want.length === h.length && timingSafeEqual(want, h)) return c.program
  }
  return null
}

/** Wrong codes allowed per account in a window, so codes can't be guessed quickly. */
const WINDOW_MS = 15 * 60_000, MAX_WRONG = 10
const wrong = new Map<string, { n: number; until: number }>()
export function tooManyTries(userId: string, now = Date.now()): boolean {
  const w = wrong.get(userId)
  return !!w && w.until > now && w.n >= MAX_WRONG
}
export function noteWrong(userId: string, now = Date.now()) {
  const w = wrong.get(userId)
  wrong.set(userId, !w || w.until <= now ? { n: 1, until: now + WINDOW_MS } : { n: w.n + 1, until: w.until })
}
