import type { WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { bestSet, beats } from './pr'
import { completed, doneSets, isLift, mondayOf } from './stats'
import { addDays } from './units'

export interface Review { sessions: number; stretches: number; sets: number; prs: number; avgSets: number; highVolume: boolean }

/** This week, from Monday as the streak counts it, against the average of the 4 weeks before; PRs = lifts whose top set beat everything earlier. */
export function weeklyReview(history: WorkoutRecord[], today: string): Review {
  const done = completed(history), lifts = done.filter(isLift)
  const setsIn = (rs: WorkoutRecord[]) => rs.reduce((n, r) => n + r.exercises.reduce((m, e) => m + doneSets(e).length, 0), 0)
  const start = mondayOf(today)
  const thisWeek = (r: WorkoutRecord) => r.date >= start && r.date <= today
  const week = lifts.filter(thisWeek)
  const prior = lifts.filter(r => r.date < start && r.date >= addDays(start, -28))
  let prs = 0
  for (const r of week) for (const we of r.exercises) {
    const ex = BY_ID[we.exerciseId]; if (!ex) continue
    const prev = bestSet(history, we.exerciseId, r.date)
    const top = doneSets(we).reduce<{ weight: number; reps: number } | null>((b, s) => (!b || s.weight > b.weight || (s.weight === b.weight && s.reps > b.reps) ? { weight: s.weight, reps: s.reps } : b), null)
    if (top && prev && beats(prev, top.weight, top.reps)) prs++
  }
  const sets = setsIn(week), avgSets = setsIn(prior) / 4
  return { sessions: week.length, stretches: done.filter(r => r.kind === 'mobility' && thisWeek(r)).length, sets, prs, avgSets, highVolume: avgSets > 0 && sets >= avgSets * 1.2 }
}
