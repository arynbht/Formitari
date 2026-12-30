/** Where a rep is after so many seconds. */
import type { Move } from './gear'

/** Seconds: at the start, going out, at the far end, coming back. */
const TEMPO = [0.6, 1.6, 0.35, 1.3] as const
const tempo = (m: Move) => m.tempo ?? TEMPO
const ease = (t: number) => t * t * (3 - 2 * t)

export const repSeconds = (m: Move) => tempo(m).reduce((a, b) => a + b, 0)
/** How far through the move, 0 to 1. A loop runs straight through; anything else goes out and back. */
export function placeAt(m: Move, seconds: number): number {
  const [start, out, end, back] = tempo(m), t = seconds % repSeconds(m)
  if (m.loop) return t / repSeconds(m)
  if (t < start) return 0
  if (t < start + out) return ease((t - start) / out)
  if (t < start + out + end) return 1
  return 1 - ease((t - start - out - end) / back)
}
/** The first second at which a rep is that far through. */
export function secondsAt(m: Move, place: number): number {
  if (m.loop) return place * repSeconds(m)
  const [start, out] = tempo(m)
  let lo = 0, hi = 1
  for (let i = 0; i < 20; i++) { const k = (lo + hi) / 2; if (ease(k) < place) lo = k; else hi = k }
  return start + hi * out
}
