import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import type { Profile, Setup, WeightPlan, WorkoutRecord } from '../types'
import { EMPHASES } from './emphasis'
import { generateWorkout, rankedReplacements, type GenInput } from './generator'
import type { DayDef } from './plan'

// golden.json holds one digest per mix. After a change that is meant to alter workouts, record it again with `vitest -u`.
const MIXES = 700

type Gear = Pick<Profile, 'equipment' | 'support' | 'dumbbells'> & { setup: Setup }
const FULL_GYM: Gear = {
  setup: 'home', dumbbells: [], equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'],
  support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'],
}
const GEAR: Gear[] = [
  FULL_GYM,
  { ...FULL_GYM, setup: 'dumbbells' },
  { ...FULL_GYM, setup: 'hotel' },
  { ...FULL_GYM, setup: 'bodyweight' },
  { setup: 'home', equipment: ['Dumbbell', 'Bodyweight'], support: ['Bench'], dumbbells: [5, 10, 15, 20] },
  { setup: 'home', equipment: ['Bodyweight'], support: ['Pull-up bar', 'Dip bars', 'Box'], dumbbells: [] },
  { setup: 'home', equipment: ['Bodyweight'], support: [], dumbbells: [] },
  { setup: 'home', equipment: ['Machine', 'Cable'], support: [], dumbbells: [] },
  { setup: 'home', equipment: ['Kettlebell'], support: [], dumbbells: [] },
  { setup: 'home', equipment: [], support: [], dumbbells: [] },
]

const WEIGHT_PLAN: WeightPlan = {
  sex: 'female', age: 34, heightCm: 168, activity: 'light', startKg: 82, targetKg: 72, weeklyPct: 0.5, startDate: '2026-01-05',
}
const MACHINE_DAY: DayDef = {
  name: 'Machines', focus: [], specs: [{ key: 'press', muscles: ['Chest'], patterns: ['horizontal_push'], priority: 1, required: true, only: ['machine-chest-press'] }],
}

/** A small seeded generator, so the mixes are the same on every run. */
let state = 110
const pick = <T>(from: readonly T[]): T => {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0
  return from[Math.floor((state / 2 ** 32) * from.length)]
}

const day = (n: number) => new Date(Date.UTC(2026, 0, 5 + n)).toISOString().slice(0, 10)

/** Past sessions made by the generator itself, newest first; `effort` is how the reps went against the plan. */
function historyFor(input: GenInput, sessions: number, effort: 'easy' | 'as-planned' | 'short'): WorkoutRecord[] {
  const history: WorkoutRecord[] = []
  for (let n = 0; n < sessions; n++) {
    const today = day(n * 2)
    const made = generateWorkout({ ...input, history, seq: n, today })
    history.unshift({
      id: `h${n}`, date: today, slotSeq: n, name: made.day.name, status: 'completed', setup: input.setup!, minutes: input.minutes!,
      deload: made.deload, startedAt: n, extras: made.extras,
      exercises: made.exercises.map(e => ({
        ...e,
        performed: e.planned.map(s => ({
          weight: s.weight, done: true, reps: effort === 'easy' ? s.reps + 12 : effort === 'short' ? Math.max(1, s.reps - 3) : s.reps,
        })),
      })),
    })
  }
  return history
}

function mix(index: number): { key: string; input: GenInput } {
  const gear = pick(GEAR)
  const profile: Profile = {
    name: 'T', unit: pick(['kg', 'lb'] as const), bodyweightKg: pick([55, 80, 110]), weekdays: [0, 2, 4], startedOn: day(0),
    goal: pick(['Build Muscle', 'Lose Fat', 'Get Stronger', 'General Fitness'] as const),
    experience: pick(['Beginner', 'Intermediate', 'Advanced'] as const),
    daysPerWeek: pick([2, 3, 4, 5, 6] as const),
    sessionMinutes: pick([20, 30, 45, 60, 75, 90]),
    split: pick(['auto', 'full-body', 'upper-lower', 'ppl', 'special'] as const),
    favor: pick(['any', 'any', 'free-weights', 'dumbbells', 'bodyweight'] as const),
    equipment: gear.equipment, support: gear.support, dumbbells: gear.dumbbells,
    exclusions: pick([[], [], ['barbell-bench-press', 'back-squat', 'lat-pulldown'], ['push-up', 'pull-up', 'dumbbell-bench-press']]),
    prefs: pick<Profile['prefs']>([{}, {}, { 'leg-press': 'more', deadlift: 'less' }, { 'towel-curl': 'more', 'pec-deck': 'less' }]),
    pairExercises: pick([true, true, false]),
    tightSpots: pick<Profile['tightSpots']>([undefined, ['Hip flexors', 'Neck']]),
  }
  const sessions = pick([0, 0, 1, 3, 6, 12, 24])
  const effort = pick(['easy', 'as-planned', 'short'] as const)
  const base: GenInput = { profile, history: [], seq: 0, setup: gear.setup, minutes: profile.sessionMinutes }
  const history = historyFor(base, sessions, effort)
  const input: GenInput = {
    ...base, history,
    seq: sessions + pick([0, 0, 1, 2]),
    // Right after the history, after a long break, or in a planned deload week
    today: day(pick([sessions * 2, sessions * 2, sessions * 2 + 30, 36, 78])),
    emphasis: pick([undefined, undefined, ...EMPHASES.map(e => e.id)]),
    weightPlan: pick([undefined, WEIGHT_PLAN]),
    // Now and then a day handed in by the caller, which this kit may not be able to fill at all
    day: pick([...Array<undefined>(9), MACHINE_DAY]),
  }
  const key = [
    index, profile.goal, profile.experience, `${profile.daysPerWeek}d`, `${profile.sessionMinutes}min`, gear.setup,
    profile.equipment.join('+') || 'no gear', profile.split, `${sessions} ${effort}`, input.emphasis ?? 'plain',
  ].join(' | ')
  return { key, input }
}

/** The whole workout and the swaps offered for each of its exercises. */
function digest(input: GenInput): string {
  const made = generateWorkout(input)
  const swaps = made.exercises.map(e => rankedReplacements(e, made.exercises, input.profile, input.setup!).map(r => r.id))
  return createHash('sha256').update(JSON.stringify([made, swaps])).digest('hex').slice(0, 16)
}

describe('golden workouts', () => {
  it(`are unchanged for ${MIXES} mixes`, async () => {
    const digests = Object.fromEntries(Array.from({ length: MIXES }, (_, i) => {
      const { key, input } = mix(i)
      return [key, digest(input)]
    }))
    await expect(`${JSON.stringify(digests, null, 1)}\n`).toMatchFileSnapshot('./golden.json')
  })
})
