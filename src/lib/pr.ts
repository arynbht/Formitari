import type { WorkoutRecord } from '../types'
import { completed, doneSets } from './stats'

export interface Best { weight: number; reps: number }

/** Heaviest set ever logged for an exercise (ties: more reps). */
export function bestSet(history: WorkoutRecord[], id: string, before?: string): Best | null {
  let best: Best | null = null
  for (const r of completed(history)) {
    if (before && r.date >= before) continue
    for (const we of r.exercises) if (we.exerciseId === id) for (const s of doneSets(we)) {
      if (!best || s.weight > best.weight || (s.weight === best.weight && s.reps > best.reps)) best = { weight: s.weight, reps: s.reps }
    }
  }
  return best
}

/** True when a set of weight x reps would beat the best ever. Bodyweight (0 kg) compares reps. */
export const beats = (best: Best | null, weight: number, reps: number) =>
  !!best && (weight > best.weight || (weight === best.weight && reps > best.reps))
