// The rules of a week the user built (Profile.custom). Nothing they chose is added, dropped or trimmed: only the weight is suggested.
import type { CustomDay, CustomExercise, CustomWeek, Exercise, Muscle, PerformedSet, Profile, SavedDay, Setup, WorkoutExercise, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { generateWorkout, isDeloadWeek, type Generated } from './generator'
import { paramsFor, roleOf } from './goals'
import { canPerform, capabilities, effectiveProfile } from './kit'
import { prescribe, type Prescription } from './progression'
import { stretchDays, trainingDays } from './schedule'
import { doneSets, lastSessionOf } from './stats'
import { plannedSeconds } from './supersets'
import { rankedReplacements } from './swaps'
import { dow, todayISO } from './units'

export const MAX_EXERCISES = 15
export const MAX_SETS = 10
const NEW_SETS = 3
/** The muscles a week is expected to reach; the smaller ones are never called out. */
const BIG_MUSCLES: Muscle[] = ['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps']

type WorkoutDay = Extract<CustomDay, { kind: 'workout' }>

export const count = (n: number) => `${n} ${n === 1 ? 'exercise' : 'exercises'}`

export const clampSets = (sets: number) => Math.min(MAX_SETS, Math.max(1, sets))

/** The day with the exercise at its end, or the day as it was when it is full. */
export function addExercise(profile: Profile, day: WorkoutDay, ex: Exercise): WorkoutDay {
  if (day.exercises.length >= MAX_EXERCISES) return day
  const { range } = paramsFor(profile.goal, profile.experience, ex, roleOf(ex, false), profile.sessionMinutes)
  return { ...day, exercises: [...day.exercises, { exerciseId: ex.id, sets: NEW_SETS, reps: range[0] }] }
}

export const emptyWeek = (now = Date.now()): CustomWeek => ({ days: Array.from({ length: 7 }, () => ({ kind: 'rest' })), editedAt: now })

export const setDay = (week: CustomWeek, index: number, day: CustomDay, now = Date.now()): CustomWeek =>
  ({ ...week, days: week.days.map((d, i) => (i === index ? day : d)), editedAt: now })

export const copyDay = (week: CustomWeek, from: number, to: number[], now = Date.now()): CustomWeek =>
  ({ ...week, days: week.days.map((d, i) => (to.includes(i) ? structuredClone(week.days[from]) : d)), editedAt: now })

export const keepDay = (week: CustomWeek, day: WorkoutDay, name: string, now = Date.now()): CustomWeek => ({
  ...week, editedAt: now,
  saved: [...(week.saved ?? []), { id: Math.random().toString(36).slice(2, 10), name: name.trim(), exercises: structuredClone(day.exercises) }],
})

export const fromSaved = ({ name, exercises }: SavedDay): WorkoutDay => ({ kind: 'workout', name, exercises: structuredClone(exercises) })

export const renameSaved = (week: CustomWeek, id: string, name: string, now = Date.now()): CustomWeek =>
  ({ ...week, editedAt: now, saved: week.saved?.map(s => (s.id === id ? { ...s, name: name.trim() } : s)) })

export const deleteSaved = (week: CustomWeek, id: string, now = Date.now()): CustomWeek =>
  ({ ...week, editedAt: now, saved: week.saved?.filter(s => s.id !== id) })

/** The week Formitari would give from today on: the next workout falls on the first training day from today. */
export function autoWeek(profile: Profile, history: WorkoutRecord[], cursor: number, today = todayISO(), now = Date.now()): CustomWeek {
  const training = new Set(trainingDays(profile))
  const stretch = new Set(stretchDays(profile))
  const week = emptyWeek(now)
  let seq = cursor
  for (let i = 0; i < 7; i++) {
    const weekday = (dow(today) + i) % 7
    if (stretch.has(weekday)) week.days[weekday] = { kind: 'stretch' }
    if (!training.has(weekday)) continue
    // Starting the program today keeps a deload week's missing sets out of a week that is meant to last.
    const g = generateWorkout({ profile: { ...profile, startedOn: today }, history, seq: seq++, today })
    week.days[weekday] = {
      kind: 'workout', name: g.day.name,
      exercises: g.exercises.map(e => ({ exerciseId: e.exerciseId, sets: e.planned.length, reps: e.planned[0].reps })),
    }
  }
  return week
}

export const customDayOn = (week: CustomWeek, date: string): CustomDay => week.days[dow(date)]

/** The reason for the suggested weight. Some of progression's lines name reps of their own, which would argue with the user's. */
function reasonFor(rx: Prescription, reps: number, trainedOnThisKit: boolean): string {
  if (rx.basis === 'rep-increase') return `Not every set reached ${reps} last time, so the load doesn't go up yet.`
  if (rx.basis === 'repeat') return "You didn't finish every set last time, so don't add load yet: complete them all."
  if (rx.basis === 'transfer' && trainedOnThisKit) return `Worked out from your last session of this lift, for your target of ${reps}.`
  return rx.why
}

export interface CustomInput {
  profile: Profile
  history: WorkoutRecord[]
  day: WorkoutDay
  setup?: Setup
  today?: string
}

/**
 * The history as progression should read it for the chosen reps.
 * Same target as last time: reps over it count as the target reached, or progression would take them for a new range.
 * New target far from the last best set: that set alone, as a finished session, because progression reads unfinished and
 * mixed-load sessions before it asks whether the reps changed, and would keep the load of the old reps.
 */
function historyForReps(history: WorkoutRecord[], id: string, setup: Setup, reps: number): WorkoutRecord[] {
  const last = lastSessionOf(history, id, setup)
  if (!last) return history
  const reading = (we: WorkoutExercise) => history.map(r => (r === last.record ? { ...r, exercises: r.exercises.map(e => (e === last.we ? we : e)) } : r))
  if (last.we.planned[0]?.reps === reps) return reading({ ...last.we, performed: last.we.performed.map(s => ({ ...s, reps: Math.min(s.reps, reps) })) })
  const e1rm = (s: PerformedSet) => s.weight * (1 + s.reps / 30)
  const [best] = doneSets(last.we).filter(s => s.weight > 0 && s.reps > 0).sort((a, b) => e1rm(b) - e1rm(a))
  // The same distance at which progression calls a rep range changed.
  if (!best || (best.reps <= reps && best.reps >= reps - 2)) return history
  return reading({ ...last.we, planned: [{ weight: best.weight, reps: best.reps }], performed: [best] })
}

function exerciseFor(chosen: CustomExercise, ex: Exercise, { profile, history, setup = 'home', today = todayISO() }: CustomInput): WorkoutExercise {
  const role = roleOf(ex, false)
  const { rest } = paramsFor(profile.goal, profile.experience, ex, role, profile.sessionMinutes)
  const rx = prescribe(ex, chosen.sets, { sets: chosen.sets, range: [chosen.reps, chosen.reps], rest }, {
    profile: effectiveProfile(profile, setup), history: historyForReps(history, ex.id, setup, chosen.reps), setup, today, deload: isDeloadWeek(profile, today), gentle: profile.split === 'special',
  })
  return {
    exerciseId: ex.id, name: ex.name, role, planned: rx.planned, performed: rx.planned.map(s => ({ ...s, done: false })),
    restSec: rest, basis: rx.basis, why: reasonFor(rx, chosen.reps, !!lastSessionOf(history, ex.id, setup)),
  }
}

/** A custom day as a workout that can be started on any date. */
export function customWorkout(input: CustomInput): Generated {
  const { profile, day, setup = 'home', today = todayISO() } = input
  // An exercise this copy of the app doesn't know (added by a newer one) can't be shown or performed.
  const known = day.exercises.flatMap(c => (BY_ID[c.exerciseId] ? [{ chosen: c, ex: BY_ID[c.exerciseId] }] : []))
  const exercises = known.map(({ chosen, ex }) => exerciseFor(chosen, ex, input))
  const timed = known.map(({ chosen, ex }, i) => ({ ex, role: exercises[i].role, sets: chosen.sets, rest: exercises[i].restSec }))
  const caps = capabilities(effectiveProfile(profile, setup))
  const missing = known.filter(k => !canPerform(k.ex, caps)).map(k => k.ex.name)
  return {
    day: { name: day.name, focus: [...new Set(known.map(k => k.ex.muscle))], specs: [] },
    exercises,
    extras: [],
    feasibility: missing.length
      ? { status: 'limited', reason: `Needs gear you don't have today: ${missing.join(', ')}.`, alternatives: [] }
      : { status: 'ok', reason: 'Your own day.', alternatives: [] },
    deload: isDeloadWeek(profile, today),
    seconds: exercises.length ? plannedSeconds(timed, new Map(), profile.sessionMinutes) : 0,
    targetCount: exercises.length,
    trimmed: false,
    custom: true,
  }
}

/** How long a day takes, what it works, and what today's gear can't do, each with the best swap (null when there is none). */
export function dayInfo(profile: Profile, day: WorkoutDay, setup: Setup = 'home') {
  const { exercises, seconds, day: { focus } } = customWorkout({ profile, history: [], day, setup })
  const caps = capabilities(effectiveProfile(profile, setup))
  return {
    minutes: Math.round(seconds / 60),
    muscles: focus,
    helpers: [...new Set(exercises.flatMap(e => BY_ID[e.exerciseId].secondary))].filter(m => !focus.includes(m)),
    missing: exercises.filter(e => !canPerform(BY_ID[e.exerciseId], caps))
      .map(e => ({ exerciseId: e.exerciseId, swap: rankedReplacements(e, exercises, profile, setup)[0] ?? null })),
  }
}

/** Planned sets per muscle across the week (primary = 1, secondary = 0.5), and the big muscles that get none. */
export function weekSets(week: CustomWeek) {
  const sets: Partial<Record<Muscle, number>> = {}
  for (const day of week.days) {
    if (day.kind !== 'workout') continue
    for (const c of day.exercises) {
      const ex = BY_ID[c.exerciseId]; if (!ex) continue
      sets[ex.muscle] = (sets[ex.muscle] ?? 0) + c.sets
      for (const m of ex.secondary) sets[m] = (sets[m] ?? 0) + c.sets * 0.5
    }
  }
  return { sets, none: BIG_MUSCLES.filter(m => !sets[m]) }
}
