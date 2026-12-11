import type { Exercise, Muscle, Setup, WorkoutExercise, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { sameKit } from './kit'
import { addDays, daysBetween, epley, todayISO } from './units'

export const completed = (h: WorkoutRecord[]) => h.filter(r => r.status === 'completed')
/** A lifting session: not a stretch session or a circuit, which add to a day without being its training. */
export const isLift = (r: WorkoutRecord) => !r.kind || r.kind === 'lift'
export const doneSets = (we: WorkoutExercise) => we.performed.filter(s => s.done && s.reps > 0)

/** Best estimated 1RM-equivalent for one exercise in one session. */
export function sessionE1RM(we: WorkoutExercise, ex: Exercise): number {
  let best = 0
  for (const s of doneSets(we)) {
    const load = ex.equipment === 'Bodyweight' && s.weight === 0 ? 0 : s.weight
    if (load > 0) best = Math.max(best, epley(load, s.reps))
  }
  return best
}

export interface Last { record: WorkoutRecord; we: WorkoutExercise }
export function lastSessionOf(history: WorkoutRecord[], id: string, setup?: Setup): Last | null {
  for (const r of history) {
    if (r.status !== 'completed') continue
    if (setup && !sameKit(r.setup, setup)) continue
    const we = r.exercises.find(e => e.exerciseId === id && !e.skipped && doneSets(e).length > 0)
    if (we) return { record: r, we }
  }
  return null
}
export function recentSessionsOf(history: WorkoutRecord[], id: string, setup: Setup, n: number): Last[] {
  const out: Last[] = []
  for (const r of history) {
    if (r.status !== 'completed' || !sameKit(r.setup, setup)) continue
    const we = r.exercises.find(e => e.exerciseId === id && !e.skipped && doneSets(e).length > 0)
    if (we) { out.push({ record: r, we }); if (out.length >= n) break }
  }
  return out
}

/** Most recent session (any setup) of another exercise in the same strength family. */
export function familyTransfer(history: WorkoutRecord[], ex: Exercise): { from: Exercise; e1rm: number } | null {
  for (const r of history) {
    if (r.status !== 'completed') continue
    for (const we of r.exercises) {
      const other = BY_ID[we.exerciseId]
      if (!other || other.id === ex.id || other.family !== ex.family || other.equipment === 'Bodyweight') continue
      const e = sessionE1RM(we, other)
      if (e > 0) return { from: other, e1rm: (e / other.famRatio) * ex.famRatio }
    }
  }
  return null
}

/** Weekly hard sets per muscle over the last `days` (primary = 1, secondary = 0.5). */
export function weeklyVolume(history: WorkoutRecord[], today = todayISO(), days = 7): Record<string, number> {
  const out: Record<string, number> = {}
  const cutoff = addDays(today, -days)
  for (const r of completed(history)) {
    if (r.date <= cutoff) continue
    for (const we of r.exercises) {
      const ex = BY_ID[we.exerciseId]; if (!ex) continue
      const n = doneSets(we).length
      out[ex.muscle] = (out[ex.muscle] ?? 0) + n
      for (const m of ex.secondary) out[m] = (out[m] ?? 0) + n * 0.5
    }
  }
  return out
}
export const WEEKLY_TARGET: Record<string, number> = { Beginner: 8, Intermediate: 12, Advanced: 14 }
/** Muscles with no weekly set target: their work counts toward volume but never pulls picks toward them. */
export const UNTARGETED: ReadonlySet<Muscle> = new Set<Muscle>(['Traps', 'Forearms', 'Adductors', 'Abductors'])
/** Weekly hard-set target for a muscle; 0 means it has none. */
export const weeklyTarget = (muscle: Muscle, exp: string): number =>
  (UNTARGETED.has(muscle) ? 0 : muscle === 'Core' ? 6 : WEEKLY_TARGET[exp] ?? 12)
export function deficit(muscle: Muscle, vol: Record<string, number>, exp: string): number {
  const target = weeklyTarget(muscle, exp)
  if (target === 0) return 0
  return Math.max(0, (target - (vol[muscle] ?? 0)) / target)
}

/** Median gap (days) between the last few sessions of an exercise. */
export function medianGap(dates: string[]): number | null {
  if (dates.length < 2) return null
  const gaps = dates.slice(0, -1).map((d, i) => daysBetween(dates[i + 1], d)).sort((a, b) => a - b)
  return gaps[Math.floor(gaps.length / 2)]
}

/** Training weeks in a row. Stretch sessions and circuits don't count toward a week. */
export function weekStreak(history: WorkoutRecord[], daysPerWeek: number, today = todayISO()): number {
  const done = completed(history).filter(isLift)
  const monday = (iso: string) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return todayISO(d) }
  let weekStart = monday(today), streak = 0
  for (let i = 0; i < 52; i++) {
    const end = addDays(weekStart, 7)
    const n = done.filter(r => r.date >= weekStart && r.date < end).length
    const needed = Math.max(1, daysPerWeek - 1)
    if (n >= needed) streak++
    else if (i > 0) break          // the current week may still be in progress
    weekStart = addDays(weekStart, -7)
  }
  return streak
}

/** Per-exercise progress series: best e1RM per completed session, oldest first. */
export function e1rmSeries(history: WorkoutRecord[], id: string): { date: string; e1rm: number; top: number }[] {
  const ex = BY_ID[id]; const out: { date: string; e1rm: number; top: number }[] = []
  if (!ex) return out
  for (const r of [...completed(history)].reverse()) {
    const we = r.exercises.find(e => e.exerciseId === id)
    if (!we) continue
    const sets = doneSets(we); if (!sets.length) continue
    out.push({ date: r.date, e1rm: sessionE1RM(we, ex), top: Math.max(...sets.map(s => s.weight)) })
  }
  return out
}

/** The most recent note left on an exercise, so it can be shown the next time it comes up. */
export function lastNote(history: WorkoutRecord[], id: string): string | null {
  for (const r of history) {
    if (r.status !== 'completed') continue
    const we = r.exercises.find(e => e.exerciseId === id && e.note)
    if (we?.note) return we.note
  }
  return null
}
