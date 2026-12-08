import type { Muscle, Profile, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { completed, sessionE1RM } from './stats'

export type Level = 'Building' | 'Solid' | 'Strong' | 'Advanced'
export interface MuscleStrength { muscle: Muscle; score: number; level: Level; lift: string }

/** 1.0 = an intermediate lifter's working load for that lift at your bodyweight. Best lift per muscle wins. */
export function muscleStrength(history: WorkoutRecord[], p: Profile): MuscleStrength[] {
  const best = new Map<Muscle, MuscleStrength>()
  for (const r of completed(history)) for (const we of r.exercises) {
    const ex = BY_ID[we.exerciseId]; if (!ex || ex.bw <= 0) continue
    const e1 = sessionE1RM(we, ex); if (e1 <= 0) continue
    const standard = ex.bw * p.bodyweightKg * (1 + 8 / 30)
    const score = e1 / standard
    const cur = best.get(ex.muscle)
    if (!cur || score > cur.score) best.set(ex.muscle, { muscle: ex.muscle, score, lift: ex.name, level: score < 0.6 ? 'Building' : score < 0.9 ? 'Solid' : score < 1.15 ? 'Strong' : 'Advanced' })
  }
  return [...best.values()].sort((a, b) => b.score - a.score)
}
