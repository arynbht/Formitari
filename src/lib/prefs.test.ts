import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { BY_ID, EXERCISES } from '../data/exercises'
import { STRETCH_BY_ID } from '../data/stretches'
import { generateWorkout, type Generated } from './generator'
import { canPerform, capabilities } from './kit'
import { coolDown, warmUp, type MobilityCtx } from './mobility'
import { addDays } from './units'
import type { Equipment, Experience, Extra, Muscle, Profile, Region, Setup, SplitStyle, WorkoutExercise, WorkoutRecord } from '../types'

const START = '2026-03-02'
const gym: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 4, sessionMinutes: 60, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'],
  support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'], dumbbells: [], exclusions: [], prefs: {},
  weekdays: [0, 1, 3, 4], startedOn: '2026-01-05',
}

/** Generates `weeks` weeks of sessions in a row, each one logged as done before the next is built. */
function run(p: Profile, weeks = 1, setup: Setup = 'home'): Generated[] {
  const history: WorkoutRecord[] = []
  const out: Generated[] = []
  const n = p.daysPerWeek * weeks
  for (let seq = 0; seq < n; seq++) {
    const today = addDays(START, Math.floor((seq * 7) / p.daysPerWeek))
    const g = generateWorkout({ profile: p, history, seq, setup, today })
    out.push(g)
    history.unshift({
      id: `r${seq}`, date: today, slotSeq: seq, name: g.day.name, status: 'completed', setup, minutes: p.sessionMinutes,
      deload: g.deload, exercises: g.exercises, extras: g.extras, startedAt: seq,
    })
  }
  return out
}

/** What a workout is made of: the day, each exercise and its role in run order, and the warm-up and cool-down picks. */
const shape = (g: Generated) => `${g.day.name}:${g.exercises.map(e => `${e.exerciseId}/${e.role}`).join(',')}|${g.extras.map(x => x.id).join(',')}`
const digest = (gs: Generated[]) => createHash('sha256').update(gs.map(shape).join('\n')).digest('hex').slice(0, 16)

const split = (s: SplitStyle, daysPerWeek: Profile['daysPerWeek']) => ({ split: s, daysPerWeek })
/** Fixed profiles for the A3 snapshot. The digests below pin what a profile with neither generates. */
const A3_PROFILES: [string, Profile][] = [
  ['gym 4d 60 int', gym],
  ['gym 3d 45 beg fat', { ...gym, ...split('auto', 3), sessionMinutes: 45, experience: 'Beginner', goal: 'Lose Fat' }],
  ['gym ppl 75 adv strong', { ...gym, ...split('ppl', 6), sessionMinutes: 75, experience: 'Advanced', goal: 'Get Stronger' }],
  ['gym full-body 30 gen', { ...gym, ...split('full-body', 2), sessionMinutes: 30, goal: 'General Fitness' }],
  ['gym 5d 90 prefs', { ...gym, ...split('auto', 5), sessionMinutes: 90, prefs: { 'back-squat': 'less', 'push-up': 'more' }, exclusions: ['deadlift'] }],
  ['home dumbbells 3d 45', { ...gym, ...split('auto', 3), sessionMinutes: 45, equipment: ['Dumbbell', 'Bodyweight'], support: ['Bench'] }],
  ['bodyweight 3d 45', { ...gym, ...split('auto', 3), sessionMinutes: 45, equipment: ['Bodyweight'], support: [] }],
  ['special 3d 45 beg', { ...gym, ...split('special', 3), sessionMinutes: 45, experience: 'Beginner' }],
]
const A3_SETUPS: Setup[] = ['home', 'hotel', 'bodyweight']
const A3_DIGESTS: Record<string, string> = {
  'gym 4d 60 int home': '7fff6e0a0ff15e14',
  'gym 4d 60 int hotel': '1b84d9eacef97e86',
  'gym 4d 60 int bodyweight': '787b4bf87ce2fbbd',
  'gym 3d 45 beg fat home': '2f62438280e35179',
  'gym 3d 45 beg fat hotel': '9302968a90b08497',
  'gym 3d 45 beg fat bodyweight': 'cf6666cc9955d2bc',
  'gym ppl 75 adv strong home': '1b27b4b4d10d34be',
  'gym ppl 75 adv strong hotel': '77f9d88a80065e53',
  'gym ppl 75 adv strong bodyweight': 'b9f95f9bf58b733f',
  'gym full-body 30 gen home': 'ee8339e235e5ff23',
  'gym full-body 30 gen hotel': 'e9e09ecb92bc9cf3',
  'gym full-body 30 gen bodyweight': 'a44e3b06af66fd3a',
  'gym 5d 90 prefs home': '16081deeb9e32f0e',
  'gym 5d 90 prefs hotel': '283b5d654f523849',
  'gym 5d 90 prefs bodyweight': 'a4f48523a52597ee',
  'home dumbbells 3d 45 home': '9d355fed74cc8c36',
  'home dumbbells 3d 45 hotel': '9d355fed74cc8c36',
  'home dumbbells 3d 45 bodyweight': 'e8bed0b2fcd29d39',
  'bodyweight 3d 45 home': 'e8bed0b2fcd29d39',
  'bodyweight 3d 45 hotel': '9d355fed74cc8c36',
  'bodyweight 3d 45 bodyweight': 'e8bed0b2fcd29d39',
  'special 3d 45 beg home': '1bcf12c7d9ddb076',
  'special 3d 45 beg hotel': '292bcc93e246a8d0',
  'special 3d 45 beg bodyweight': '2198537eea00c4e4',
}

describe('A3: without a preference, nothing changes', () => {
  it('generates the same workouts as before, for fixed profiles and seeds', () => {
    const got: Record<string, string> = {}
    for (const [label, p] of A3_PROFILES) for (const setup of A3_SETUPS) got[`${label} ${setup}`] = digest(run(p, 2, setup))
    expect(got).toEqual(A3_DIGESTS)
  })

  it('treats favor "any" and no tight spots exactly like a profile without them', () => {
    const got: Record<string, string> = {}
    for (const [label, p] of A3_PROFILES) for (const setup of A3_SETUPS) got[`${label} ${setup}`] = digest(run({ ...p, favor: 'any', tightSpots: [] }, 2, setup))
    expect(got).toEqual(A3_DIGESTS)
  })
})

/** Every split a lifter can pick except Special Circumstance, whose slots are fixed lists of exercises. */
const SPLITS: [SplitStyle, Profile['daysPerWeek']][] = [['auto', 2], ['auto', 3], ['auto', 4], ['auto', 5], ['auto', 6], ['full-body', 3], ['upper-lower', 4], ['ppl', 6]]
const LEVELS: Experience[] = ['Beginner', 'Intermediate', 'Advanced']
const LENGTHS = [30, 45, 60, 90]
const equipmentOf = (e: WorkoutExercise) => BY_ID[e.exerciseId].equipment
const share = (list: WorkoutExercise[], eq: Equipment) => list.filter(e => equipmentOf(e) === eq).length / list.length

/** One generated week for each split, experience and session length. */
function* weeks(favor: Profile['favor'], levels = LEVELS): Generator<{ p: Profile; week: Generated[]; label: string }> {
  for (const [s, d] of SPLITS) for (const experience of levels) for (const sessionMinutes of LENGTHS) {
    const p: Profile = { ...gym, ...split(s, d), experience, sessionMinutes, favor }
    yield { p, week: run(p), label: `${s} ${d}d ${experience} ${sessionMinutes}min` }
  }
}

describe('A1: favoring dumbbells with a full gym', () => {
  it('makes at least 60% of every week dumbbell work, on every split', () => {
    for (const { week, label } of weeks('dumbbells')) expect(share(week.flatMap(g => g.exercises), 'Dumbbell'), label).toBeGreaterThanOrEqual(0.6)
  })

  it('leads with a dumbbell whenever a dumbbell compound fits the lead slot', () => {
    let fits = 0
    for (const { p, week, label } of weeks('dumbbells')) {
      const caps = capabilities(p)
      for (const g of week) {
        const spec = g.day.specs.find(s => s.lead)!
        const lead = g.exercises.find(e => e.role === 'lead')
        const dumbbellCompound = EXERCISES.some(e => e.equipment === 'Dumbbell' && e.compound && spec.muscles.includes(e.muscle) && spec.patterns.includes(e.pattern) && canPerform(e, caps))
        if (!lead || !dumbbellCompound) continue
        fits++
        expect(equipmentOf(lead), `${label} ${g.day.name} ${lead.exerciseId}`).toBe('Dumbbell')
      }
    }
    expect(fits).toBeGreaterThan(100)
  })
})

describe('A2: favoring bodyweight with a full gym', () => {
  it('makes at least 50% of every week bodyweight work for Intermediate and Advanced lifters, on every split', () => {
    for (const { week, label } of weeks('bodyweight', ['Intermediate', 'Advanced'])) expect(share(week.flatMap(g => g.exercises), 'Bodyweight'), label).toBeGreaterThanOrEqual(0.5)
  })

  it('still fills lateral raises and leg curls with loaded work', () => {
    const seen = { lateral_raise: 0, knee_flexion: 0 }
    for (const { week, label } of weeks('bodyweight')) for (const g of week) for (const e of g.exercises) {
      const pattern = BY_ID[e.exerciseId].pattern
      if (pattern !== 'lateral_raise' && pattern !== 'knee_flexion') continue
      seen[pattern]++
      expect(equipmentOf(e), `${label} ${g.day.name} ${e.exerciseId}`).not.toBe('Bodyweight')
    }
    expect(seen.lateral_raise).toBeGreaterThan(20)
    expect(seen.knee_flexion).toBeGreaterThan(20)
  })
})

describe('A4: tight spots in the warm-up and cool-down', () => {
  const tight: Region[] = ['Hip flexors', 'Shoulders']   // "Hips" and "Shoulders" in the app
  const stretchOf = (x: Extra) => STRETCH_BY_ID[x.id.replace(/^(warm|cool)-/, '')]
  const reaches = (list: Extra[], r: Region) => list.some(x => stretchOf(x).regions.includes(r))

  it('on every 45-minute day of every split, the cool-down picker stretches each tight spot and the warm-up picker adds a hip move', () => {
    let days = 0
    for (const { p, week, label } of weeks(undefined, ['Intermediate'])) {
      if (p.sessionMinutes !== 45) continue
      const ctx: MobilityCtx = { level: 3, gentle: false, caps: capabilities(p), previous: [], tight }
      for (const g of week) {
        const trained = [...new Set(g.exercises.map(e => BY_ID[e.exerciseId].muscle))] as Muscle[]
        const cool = coolDown(trained, 3, ctx)
        const warm = warmUp(g.day.focus, 45, ctx)
        for (const r of tight) expect(reaches(cool, r), `${label} ${g.day.name} cool-down ${r}`).toBe(true)
        expect(cool.length, label).toBe(3)
        expect(reaches(warm, 'Hip flexors'), `${label} ${g.day.name} warm-up`).toBe(true)
        // the next session of the day varies its stretches and still reaches both spots
        const next = coolDown(trained, 3, { ...ctx, previous: cool })
        for (const r of tight) expect(reaches(next, r), `${label} ${g.day.name} next cool-down ${r}`).toBe(true)
        days++
      }
    }
    expect(days).toBeGreaterThan(20)
  })

  it('a generated 45-minute session stretches each tight spot in the cool-down and has a hip move in the warm-up, on every split', () => {
    let sessions = 0
    for (const { p, label } of weeks(undefined, ['Intermediate'])) {
      if (p.sessionMinutes !== 45) continue
      for (const g of run({ ...p, tightSpots: tight }, 2)) {
        const cool = g.extras.filter(x => x.kind === 'mobility'), warm = g.extras.filter(x => x.kind === 'warmup')
        for (const r of tight) expect(reaches(cool, r), `${label} ${g.day.name} cool-down ${r}`).toBe(true)
        expect(cool.length, label).toBe(3)
        expect(reaches(warm, 'Hip flexors'), `${label} ${g.day.name} warm-up`).toBe(true)
        sessions++
      }
    }
    expect(sessions).toBeGreaterThan(50)
  })

  it('picks the same stretches as before when there are no tight spots', () => {
    const ctx: MobilityCtx = { level: 3, gentle: false, caps: capabilities(gym), previous: [] }
    const focus: Muscle[] = ['Quads', 'Hamstrings', 'Glutes', 'Calves']
    expect(coolDown(focus, 4, { ...ctx, tight: [] })).toEqual(coolDown(focus, 4, ctx))
    expect(warmUp(focus, 60, { ...ctx, tight: [] })).toEqual(warmUp(focus, 60, ctx))
  })
})
