import type { WorkoutExercise } from '../types'
import { doneSets } from './stats'
import { SWITCH_SEC } from './supersets'

const open = (e: WorkoutExercise) => !e.skipped && e.performed.some(s => !s.done)

/** Indexes into the workout; all -1 once nothing is left to do. */
export interface Hand {
  /** The first exercise with a set still to do. */
  first: number
  /** The exercise in hand: `first`, or its superset partner when that one is behind. */
  exercise: number
  set: number
}

/** A superset runs A1, B1, A2, B2: the side with fewer done sets goes next. */
export function setInHand(exercises: WorkoutExercise[]): Hand {
  const first = exercises.findIndex(open)
  if (first < 0) return { first, exercise: -1, set: -1 }
  const { pair } = exercises[first]
  const partner = pair === undefined ? -1 : exercises.findIndex((e, i) => i !== first && e.pair === pair && open(e))
  const exercise = partner >= 0 && doneSets(exercises[partner]).length < doneSets(exercises[first]).length ? partner : first
  return { first, exercise, set: exercises[exercise].performed.findIndex(s => !s.done) }
}

export function progressOf(exercises: WorkoutExercise[]) {
  const live = exercises.filter(e => !e.skipped)
  const total = live.reduce((n, e) => n + e.performed.length, 0)
  const done = live.reduce((n, e) => n + doneSets(e).length, 0)
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 }
}

/** "Exercise 2 of 5 · set 1 of 3", as numbers. Skipped exercises aren't counted. */
export function positionOf(exercises: WorkoutExercise[], hand: Hand) {
  if (hand.exercise < 0) return null
  const live = exercises.filter(e => !e.skipped)
  const current = exercises[hand.exercise]
  return { exercise: live.indexOf(current) + 1, exercises: live.length, set: hand.set + 1, sets: current.performed.length }
}

/** The sets still to do in an exercise after the one in hand. */
export const laterSets = (e: WorkoutExercise, inHand: number) => e.performed.filter((s, i) => !s.done && i !== inHand)

/** Seconds of rest after a set of `exercises[i]`: a short switch when the superset partner follows. */
export function restAfter(exercises: WorkoutExercise[], i: number): number {
  const { pair, restSec } = exercises[i]
  return pair !== undefined && exercises[i + 1]?.pair === pair ? SWITCH_SEC : restSec
}
