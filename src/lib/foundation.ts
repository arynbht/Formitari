import type { AppState, BodyEntry, Extra, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { circuitDoneSeconds } from './circuit'
import { GENTLE_DAYS } from './plan'
import { completed, doneSets } from './stats'
import { addDays, daysBetween, dow } from './units'

/**
 * How the Special Circumstance program builds over time. Pure functions of history, so every device agrees.
 * Sessions, not weeks, drive it: a missed week doesn't push anyone into harder work.
 */

/** Easy cardio only for the first 12 sessions (about four weeks at three a week). */
export const EASY_SESSIONS = 12

/** Completed sessions of the program, newest first. */
export const programSessions = (history: WorkoutRecord[]) => completed(history).filter(r => GENTLE_DAYS.has(r.name))

/**
 * The cardio after a gentle day. Easy at first; from session 13, every other session is low-impact intervals,
 * starting at 4 rounds and adding one every 6 sessions up to 8, as far as the session's time allows.
 */
export function gentleCardio(done: number, seconds: number): Extra {
  if (done < EASY_SESSIONS || (done - EASY_SESSIONS) % 2 === 1) return {
    id: 'fin', name: 'Easy cardio', kind: 'finisher', seconds, done: false,
    cue: 'Incline walk, bike or elliptical at a pace where you can still talk in sentences. No running or jumping needed. Walks on rest days count too.',
  }
  const want = Math.min(8, 4 + Math.floor((done - EASY_SESSIONS) / 6))
  const rounds = Math.max(3, Math.min(want, Math.floor((seconds - 300) / 120)))
  return {
    id: 'fin', name: 'Bike intervals', kind: 'finisher', seconds: 300 + rounds * 120, done: false,
    cue: `3 min easy, then ${rounds} rounds of 30 s hard and 90 s easy, then 2 min easy. Bike or elliptical. Hard means too out of breath to talk, not all-out.`,
  }
}

/** Weekly minutes of cardio to aim for: 150 at the start, 25 more every 12 sessions, up to 250. */
export const movementTarget = (done: number) => Math.min(250, 150 + 25 * Math.floor(done / EASY_SESSIONS))

/** Monday of the week holding `today`. */
export const weekStart = (today: string) => addDays(today, -dow(today))

/** Movement minutes this week: walks and rides logged by hand, finishers ticked off in workouts, stretch sessions and circuits. */
export function weekMovement(state: Pick<AppState, 'history' | 'moves'>, today: string) {
  const from = weekStart(today)
  const logged = (state.moves ?? []).filter(m => m.date >= from && m.date <= today).reduce((t, m) => t + m.minutes, 0)
  // A lift workout counts its finisher; a stretch session counts every stretch held to the end; a circuit counts every
  // station worked to the end, with the rest after it.
  const counts = (r: WorkoutRecord, x: Extra) => x.done && (r.kind === 'mobility' || x.kind === 'finisher')
  const seconds = (r: WorkoutRecord) => (r.kind === 'circuit' ? circuitDoneSeconds(r)
    : (r.extras ?? []).filter(x => counts(r, x)).reduce((s, x) => s + x.seconds, 0))
  const workouts = completed(state.history).filter(r => r.date >= from && r.date <= today).reduce((t, r) => t + seconds(r), 0)
  return { minutes: logged + Math.round(workouts / 60), logged, workouts: Math.round(workouts / 60) }
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const topSet = (r: WorkoutRecord, id: string) => {
  const we = r.exercises.find(e => e.exerciseId === id)
  const sets = we ? doneSets(we) : []
  return sets.length ? sets.reduce((a, b) => (b.weight > a.weight || (b.weight === a.weight && b.reps > a.reps) ? b : a)) : null
}

export interface LiftGain { id: string; name: string; from: { weight: number; reps: number }; to: { weight: number; reps: number } }
export interface BeyondScale {
  since: string
  sessions: number
  lifts: LiftGain[]
  waist: { fromCm: number; toCm: number } | null
  /** 7-day average weight at the start and now; null until two weeks of weigh-ins */
  weight: { fromKg: number; toKg: number } | null
}

/** Progress since the first program session that the scale alone would hide. Null before that session. */
export function beyondScale(state: Pick<AppState, 'history' | 'bodyLog'>, today: string): BeyondScale | null {
  const sessions = programSessions(state.history)
  if (!sessions.length) return null
  const oldestFirst = [...sessions].reverse()
  const since = oldestFirst[0].date

  // The main lifts (each session's first exercise) done most often: first top set against the best since.
  const count = new Map<string, number>()
  for (const r of sessions) { const id = r.exercises[0]?.exerciseId; if (id) count.set(id, (count.get(id) ?? 0) + 1) }
  const lifts: LiftGain[] = []
  for (const [id] of [...count].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 2)) {
    const tops = oldestFirst.map(r => topSet(r, id)).filter((s): s is NonNullable<typeof s> => !!s)
    if (tops.length < 2) continue
    const best = tops.slice(1).reduce((a, b) => (b.weight > a.weight || (b.weight === a.weight && b.reps > a.reps) ? b : a))
    lifts.push({ id, name: BY_ID[id]?.name ?? id, from: { weight: tops[0].weight, reps: tops[0].reps }, to: { weight: best.weight, reps: best.reps } })
  }

  const log: BodyEntry[] = state.bodyLog ?? []
  const waists = log.filter(e => e.waistCm && e.date >= addDays(since, -7)).sort((a, b) => (a.date < b.date ? -1 : 1))
  const waist = waists.length >= 2 ? { fromCm: waists[0].waistCm!, toCm: waists[waists.length - 1].waistCm! } : null

  const startAvg = mean(log.filter(e => e.date >= addDays(since, -7) && e.date <= addDays(since, 6)).map(e => e.kg))
  const nowAvg = mean(log.filter(e => e.date >= addDays(today, -6) && e.date <= today).map(e => e.kg))
  const weight = startAvg !== null && nowAvg !== null && daysBetween(since, today) >= 14 ? { fromKg: startAvg, toKg: nowAvg } : null

  return { since, sessions: sessions.length, lifts, waist, weight }
}
