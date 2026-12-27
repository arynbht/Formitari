import { describe, expect, it } from 'vitest'
import { STRETCH_BY_ID } from '../data/stretches'
import type { Extra, Profile, Setup, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { fitSession, type Item } from './fit'
import { generateWorkout, type GenInput } from './generator'
import { capabilities, effectiveProfile } from './kit'
import { maxLevel, warmUp } from './mobility'
import { slotsFor } from './plan'

const LENGTHS = [20, 30, 45, 60, 75, 90]
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const
const GOALS = ['Build Muscle', 'Lose Fat', 'Get Stronger', 'General Fitness'] as const
const SPLITS = ['full-body', 'upper-lower', 'ppl', 'special'] as const
const TIGHT: Profile['tightSpots'] = ['Hip flexors', 'Neck', 'Calves', 'Lower back']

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
  { setup: 'home', equipment: ['Kettlebell'], support: [], dumbbells: [] },
  { setup: 'home', equipment: [], support: [], dumbbells: [] },
  { setup: 'home', equipment: ['Dumbbell', 'Bodyweight'], support: ['Bench'], dumbbells: [5, 10, 15, 20] },
  { setup: 'home', equipment: ['Bodyweight'], support: ['Pull-up bar', 'Dip bars', 'Box'], dumbbells: [] },
  { setup: 'home', equipment: ['Bodyweight'], support: [], dumbbells: [] },
  { setup: 'home', equipment: ['Machine', 'Cable'], support: [], dumbbells: [] },
]

// The sweeps build thousands of sessions: seconds each alone, past the default 5 s when the other test files run too
const SWEEP = { timeout: 60_000 }

const day = (n: number) => new Date(Date.UTC(2026, 0, 5 + n)).toISOString().slice(0, 10)

const profileOf = (gear: Gear, more: Partial<Profile>): Profile => ({
  name: 'T', unit: 'kg', bodyweightKg: 80, weekdays: [0, 2, 4], startedOn: day(0), goal: 'Build Muscle', experience: 'Intermediate',
  daysPerWeek: 3, sessionMinutes: 45, split: 'full-body', favor: 'any', exclusions: [], prefs: {},
  equipment: gear.equipment, support: gear.support, dumbbells: gear.dumbbells, ...more,
})

const record = (made: ReturnType<typeof generateWorkout>, n: number): WorkoutRecord => ({
  id: `h${n}`, date: day(n * 2), slotSeq: n, name: made.day.name, status: 'completed', setup: 'home', minutes: 45,
  deload: made.deload, startedAt: n, extras: made.extras,
  exercises: made.exercises.map(e => ({ ...e, performed: e.planned.map(s => ({ ...s, done: true })) })),
})

/** Past gentle sessions, enough of them that the cardio turns into intervals. */
const gentleHistory = (input: GenInput, sessions: number) => {
  const history: WorkoutRecord[] = []
  for (let n = 0; n < sessions; n++) history.unshift(record(generateWorkout({ ...input, history, seq: n, today: day(n * 2) }), n))
  return history
}

/** Every length, level, gear, goal, split and day, plain and with tight spots. */
function* mixes(): Generator<{ label: string; input: GenInput }> {
  for (const [g, gear] of GEAR.entries()) for (const experience of LEVELS) for (const goal of GOALS) for (const split of SPLITS) {
    for (const minutes of LENGTHS) for (const tightSpots of [undefined, TIGHT]) {
      const profile = profileOf(gear, { experience, goal, split, tightSpots })
      for (let seq = 0; seq < slotsFor(profile).length; seq++) {
        yield {
          label: `gear ${g} ${experience} ${goal} ${split} ${minutes}min day ${seq}${tightSpots ? ' tight' : ''}`,
          input: { profile, history: [], seq, minutes, setup: gear.setup, today: day(0) },
        }
      }
    }
  }
}

const muscleOf = (id: string) => BY_ID[id].muscle
const stretchOf = (x: Extra) => STRETCH_BY_ID[x.id.replace(/^(warm|cool)-/, '')]

describe('sessions fit their minutes', () => {
  it('for every length, level, gear, goal and day', SWEEP, () => {
    const over: string[] = []
    for (const { label, input } of mixes()) {
      const g = generateWorkout(input)
      if (g.seconds > input.minutes! * 60) over.push(`${label}: ${g.seconds}s`)
    }
    expect(over.length, over.slice(0, 15).join('\n')).toBe(0)
  })

  it('with a long gentle history, an emphasis, a weight plan and a deload week', SWEEP, () => {
    const over: string[] = []
    for (const gear of GEAR) for (const minutes of LENGTHS) for (const experience of LEVELS) {
      const gentle: GenInput = { profile: profileOf(gear, { split: 'special', experience }), history: [], seq: 0, minutes, setup: gear.setup }
      const history = gentleHistory(gentle, 26)
      const plain: GenInput = { profile: profileOf(gear, { split: 'ppl', experience }), history: [], seq: 0, minutes, setup: gear.setup }
      const weightPlan = { sex: 'female' as const, age: 34, heightCm: 168, activity: 'light' as const, startKg: 82, targetKg: 72, weeklyPct: 0.5, startDate: day(0) }
      const inputs: GenInput[] = [
        ...[24, 25, 26, 27].map(seq => ({ ...gentle, history, seq, today: day(60) })),
        ...(['arms', 'chest', 'back', 'glutes', 'shoulders'] as const).map(emphasis => ({ ...plain, emphasis, today: day(0) })),
        { ...plain, weightPlan, today: day(0) },
        { ...plain, today: day(36) },
      ]
      for (const input of inputs) {
        const g = generateWorkout(input)
        if (g.seconds > minutes * 60) over.push(`${experience} ${gear.setup} ${minutes}min ${input.profile.split} seq ${input.seq} ${input.emphasis ?? ''}: ${g.seconds}s`)
      }
    }
    expect(over.length, over.slice(0, 15).join('\n')).toBe(0)
  })
})

describe('the cool-down', () => {
  it('stretches only muscles of the final exercises or tight spots, and at least one trained muscle', SWEEP, () => {
    const wrong: string[] = []
    for (const { label, input } of mixes()) {
      const g = generateWorkout(input)
      const trained: string[] = g.exercises.map(e => muscleOf(e.exerciseId))
      const tight: string[] = input.profile.tightSpots ?? []
      const cool = g.extras.filter(x => x.kind === 'mobility').map(x => stretchOf(x).regions)
      if (!cool.length) continue
      if (cool.some(regions => !regions.some(r => trained.includes(r) || tight.includes(r)))) wrong.push(`${label}: stretches a muscle not trained`)
      if (!cool.some(regions => regions.some(r => trained.includes(r)))) wrong.push(`${label}: no trained muscle`)
    }
    expect(wrong.length, wrong.slice(0, 15).join('\n')).toBe(0)
  })

  it('is there in every session of 30 minutes or more', SWEEP, () => {
    const none: string[] = []
    for (const { label, input } of mixes()) {
      const g = generateWorkout(input)
      if (input.minutes! >= 30 && g.exercises.length && !g.extras.some(x => x.kind === 'mobility')) none.push(label)
    }
    expect(none.length, none.slice(0, 15).join('\n')).toBe(0)
  })
})

describe('the warm-up', () => {
  it('repeats a drill of the last session of this day only when no unused one fits in its place', () => {
    const repeated: string[] = []
    for (const gear of GEAR) for (const experience of LEVELS) for (const split of SPLITS) for (const minutes of [30, 45, 60]) {
      const profile = profileOf(gear, { experience, split })
      const gentle = split === 'special'
      const caps = capabilities(effectiveProfile(profile, gear.setup))
      for (const { focus, name } of slotsFor(profile)) {
        const ctx = { level: maxLevel(profile, gentle), gentle, caps, previous: [] as Extra[] }
        const first = warmUp(focus, minutes, ctx)
        const second = warmUp(focus, minutes, { ...ctx, previous: first })
        const used = new Set(first.map(x => x.name))
        // What the library still offers once last time's drills are taken out of it
        const unused = warmUp(focus, 60, { ...ctx, previous: first }).filter(x => !used.has(x.name))
        const fresh = second.filter(x => !used.has(x.name))
        if (fresh.length < Math.min(unused.length, second.length)) {
          repeated.push(`${gear.setup} ${experience} ${name} ${minutes}min: ${second.map(x => x.name).join(', ')}`)
        }
      }
    }
    expect(repeated.length, repeated.slice(0, 15).join('\n')).toBe(0)
  })
})

describe('a short session', () => {
  const item = (id: string, role: Item['role'], drop: number, ideal: number): Item => ({
    ex: BY_ID[id], role, drop, ideal, bonus: 0, rp: { sets: ideal, range: [8, 12], rest: 120 },
    spec: { key: id, muscles: [BY_ID[id].muscle], patterns: [BY_ID[id].pattern], priority: 1 },
  })
  const items = [
    item('back-squat', 'lead', -99, 5), item('barbell-bench-press', 'compound', 2, 3), item('lat-pulldown', 'compound', 3, 3),
    item('dumbbell-lateral-raise', 'isolation', 5, 3),
  ]
  const fit = (budget: number) => fitSession(items, { budget, minutes: 30, superOn: false, plain: null, isAdded: () => false })

  it('drops its least important accessory before the main lift loses a set', () => {
    // Room for the main lift at 5 sets and two accessories at 2, but not for all three
    const { rows } = fit(180 + (5 * 35 + 4 * 120 + 75) + 2 * (2 * 35 + 120 + 75))
    expect(rows.map(r => [r.item.ex.id, r.sets])).toEqual([['back-squat', 5], ['barbell-bench-press', 2], ['lat-pulldown', 2]])
  })

  it('takes sets from the main lift only once two accessories are left', () => {
    const { rows } = fit(180 + (4 * 35 + 3 * 120 + 75) + 2 * (2 * 35 + 120 + 75))
    expect(rows.map(r => [r.item.ex.id, r.sets])).toEqual([['back-squat', 4], ['barbell-bench-press', 2], ['lat-pulldown', 2]])
  })
})
