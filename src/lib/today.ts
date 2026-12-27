// What the Today screen shows, worked out from the saved state and the choices made on the screen.
import type { AppState, CustomWeek, Profile, Setup, WorkoutExercise } from '../types'
import { BY_ID } from '../data/exercises'
import { generateCircuit } from './circuit'
import { customWorkout } from './custom'
import { emphasisFor } from './emphasis'
import { generateWorkout } from './generator'
import { capabilities, effectiveProfile } from './kit'
import { generateMobility, maxLevel, type Area } from './mobility'
import { slotAt } from './plan'
import { bestSet } from './pr'
import { freshnessOffer } from './recovery'
import { isStretchDay, STRETCH_DAY_MINUTES } from './schedule'
import { lastNote, weekStreak } from './stats'
import { dow } from './units'
import { rampSets } from './warmup'

export interface TodayInput {
  state: Pick<AppState, 'history' | 'cursor' | 'todayMinutes' | 'weightPlan'>
  profile: Profile
  today: string
  now: number
  stretchMinutes: number
  areas: Area[]
  circuitMinutes: number
  /** A day of the user's own week picked by hand (0=Mon); today's when missing. */
  weekday?: number
}

// A stretch day opens on Stretch until something is saved today.
const opensOnStretch = (history: AppState['history'], profile: Profile, today: string) =>
  isStretchDay(profile, today) && !history.some(h => h.date === today && h.status === 'completed')

export const startingStretchMinutes = (history: AppState['history'], profile: Profile, today: string): number =>
  opensOnStretch(history, profile, today) ? STRETCH_DAY_MINUTES : 20

export function planToday(input: TodayInput) {
  const { profile } = input
  return profile.follow === 'custom' && profile.custom ? planOwnDay(input, profile.custom) : planAuto(input)
}

// A day of the user's own week. Only the gear is chosen here: time, focus and kind of session are Auto's.
function planOwnDay({ state, profile, today, now, weekday = dow(today) }: TodayInput, week: CustomWeek) {
  const { history, cursor } = state
  const choice = state.todayMinutes?.date === today ? state.todayMinutes : undefined
  const hasDumbbells = profile.equipment.includes('Dumbbell')
  const setup = setupFor(choice?.setup, hasDumbbells)
  const day = week.days[weekday]
  const kind = day.kind === 'stretch' ? 'mobility' as const : 'lift' as const
  // A stretch or rest day has no lifts, so it is built as a workout with none.
  const lifting = day.kind === 'workout' ? day : { kind: 'workout' as const, name: day.kind === 'rest' ? 'Rest' : 'Stretch', exercises: [] }
  const gentle = profile.split === 'special'
  return {
    kind,
    weekday,
    rest: day.kind === 'rest',
    stretchDay: day.kind === 'stretch',
    minutes: choice?.minutes ?? profile.sessionMinutes,
    stretchMinutes: STRETCH_DAY_MINUTES,
    setup,
    hasDumbbells,
    dumbbellsHelp: false,
    emphasis: 'none' as const,
    workout: customWorkout({ profile, history, day: lifting, setup, today }),
    stretches: kind === 'mobility' ? stretchesFor(STRETCH_DAY_MINUTES, [], history, today, now, profile, setup, gentle) : [],
    circuit: null,
    offer: null,
    slot: (cursor % profile.daysPerWeek) + 1,
    nextName: slotAt(profile, cursor + 1).name,
    streak: weekStreak(history, profile.daysPerWeek, today),
  }
}

// A dumbbells-only day picked before the dumbbells left the saved gear falls back to that gear.
const setupFor = (picked: Setup | undefined, hasDumbbells: boolean): Setup =>
  picked === 'dumbbells' && !hasDumbbells ? 'home' : picked ?? 'home'

// The 48-hour window ends now. The preview is the session that starts.
const stretchesFor = (minutes: number, areas: Area[], history: AppState['history'], today: string, now: number, profile: Profile, setup: Setup, gentle: boolean) =>
  generateMobility({ minutes, areas, history, today, now, ctx: { level: maxLevel(profile, gentle), gentle, caps: capabilities(effectiveProfile(profile, setup)) } })

function planAuto({ state, profile, today, now, stretchMinutes, areas, circuitMinutes }: TodayInput) {
  const { history, cursor, weightPlan } = state
  const choice = state.todayMinutes?.date === today ? state.todayMinutes : undefined
  const minutes = choice?.minutes ?? profile.sessionMinutes
  const stretchDay = opensOnStretch(history, profile, today)
  // A session picked today wins over the stretch day.
  const kind = choice?.kind ?? (stretchDay ? 'mobility' : 'lift')
  const hasDumbbells = profile.equipment.includes('Dumbbell')
  const setup = setupFor(choice?.setup, hasDumbbells)
  const emphasis = emphasisFor(state.todayMinutes, today)

  const input = { profile, history, seq: cursor, setup, minutes, today, weightPlan, emphasis }
  const workout = generateWorkout(input)
  // Offered when today is short of gear and the saved dumbbells (with the saved supports) build a fuller session.
  let dumbbellsHelp = false
  if (hasDumbbells && setup !== 'dumbbells' && workout.feasibility.status !== 'ok') {
    const alt = generateWorkout({ ...input, setup: 'dumbbells' })
    dumbbellsHelp = alt.feasibility.status === 'ok' || alt.exercises.length > workout.exercises.length
  }

  const gentle = profile.split === 'special'
  const stretches = kind === 'mobility' ? stretchesFor(stretchMinutes, areas, history, today, now, profile, setup, gentle) : []
  // A circuit uses today's gear; it reads lift history for its loads and never writes to it.
  const circuit = kind === 'circuit' ? generateCircuit({ profile, setup, minutes: circuitMinutes, history, today }) : null

  return {
    kind,
    weekday: null,
    rest: false,
    stretchDay,
    minutes,
    stretchMinutes,
    setup,
    hasDumbbells,
    dumbbellsHelp,
    emphasis,
    workout,
    stretches,
    circuit,
    offer: freshnessOffer(profile, cursor, history, now),
    slot: (cursor % profile.daysPerWeek) + 1,
    nextName: slotAt(profile, cursor + 1).name,
    streak: weekStreak(history, profile.daysPerWeek, today),
  }
}

/** What an opened exercise row adds to its plan: warm-up sets, plates to load, the best set and the last note. */
export function exerciseDetail(e: WorkoutExercise, history: AppState['history'], profile: Profile) {
  const ex = BY_ID[e.exerciseId]
  const { weight } = e.planned[0]
  return {
    ramp: (e.role === 'lead' || e.role === 'compound') && ex.equipment !== 'Bodyweight' ? rampSets(ex, weight, profile) : [],
    barbell: ex.equipment === 'Barbell' && weight > 0,
    best: bestSet(history, e.exerciseId),
    note: lastNote(history, e.exerciseId),
  }
}
