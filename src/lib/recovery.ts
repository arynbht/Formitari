import type { Muscle, Profile, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { slotAt } from './plan'
import { completed, doneSets } from './stats'

/** Muscles a completed session in the last `hours` worked (primary; hinges also count their secondary). Core never counts. */
export function recovering(history: WorkoutRecord[], now = Date.now(), hours = 48): Set<Muscle> {
  const out = new Set<Muscle>()
  for (const r of completed(history)) {
    const at = r.endedAt ?? Date.parse(r.date + 'T18:00:00')
    if (now - at > hours * 3_600_000) continue
    for (const we of r.exercises) {
      const ex = BY_ID[we.exerciseId]; if (!ex || !doneSets(we).length) continue
      if (ex.muscle !== 'Core') out.add(ex.muscle)
      if (ex.pattern === 'hinge') ex.secondary.forEach(m => m !== 'Core' && out.add(m))
    }
  }
  return out
}

export interface Offer { ahead: number; name: string; because: Muscle[] }

/** If the next day leads with muscles still recovering, offer the freshest day within two slots. */
export function freshnessOffer(p: Profile, cursor: number, history: WorkoutRecord[], now = Date.now()): Offer | null {
  const rec = recovering(history, now); if (!rec.size) return null
  const tired = (seq: number) => slotAt(p, seq).focus.slice(0, 2).filter(m => rec.has(m))
  const here = tired(cursor)
  if (here.length === 0) return null
  const best = [1, 2].map(n => ({ n, t: tired(cursor + n) })).filter(x => x.t.length < here.length).sort((a, b) => a.t.length - b.t.length || a.n - b.n)[0]
  return best ? { ahead: best.n, name: slotAt(p, cursor + best.n).name, because: here } : null
}
