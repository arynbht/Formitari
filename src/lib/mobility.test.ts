import { describe, expect, it } from 'vitest'
import { BY_ID } from '../data/exercises'
import { STRETCHES, STRETCH_BY_ID } from '../data/stretches'
import { generateWorkout, type Generated, type GenInput } from './generator'
import { AREAS, coolDown, extraTime, generateMobility, STRETCH_MINUTES, stretchSeconds, stretchTotal, type Area, type StretchInput } from './mobility'
import { weekMovement } from './foundation'
import { slotsFor } from './plan'
import { recovering } from './recovery'
import { weeklyReview } from './review'
import { weeklyVolume, weekStreak } from './stats'
import { muscleStrength } from './strength'
import { warmUpSec } from './time'
import { addDays } from './units'
import type { Capability, Experience, Extra, Goal, Muscle, Profile, Region, Setup, SplitStyle, WorkoutRecord } from '../types'

const REGIONS: Region[] = [
  'Chest', 'Back', 'Shoulders', 'Side Delts', 'Rear Delts', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core',
  'Traps', 'Forearms', 'Adductors', 'Abductors', 'Hip flexors', 'Thoracic spine', 'Lower back', 'Neck', 'Wrists', 'Ankles',
]
const OLD_NAMES = [
  'Doorway chest stretch', 'Child’s pose with reach', 'Cross-body shoulder stretch', 'Overhead triceps stretch', 'Kneeling hip flexor stretch',
  'Figure-four glute stretch', 'Standing calf stretch', 'Seated hamstring reach', 'Cat-cow', 'Standing quad stretch', 'Seated figure-four stretch', 'Seated side reach',
]
const TODAY = '2026-03-11'
const gym: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 4, sessionMinutes: 60, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'],
  support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'], dumbbells: [], exclusions: [], prefs: {},
  weekdays: [0, 1, 3, 4], startedOn: '2026-01-05',
}
const SPLITS: [SplitStyle, Profile['daysPerWeek']][] = [['auto', 3], ['auto', 4], ['ppl', 6], ['full-body', 3], ['upper-lower', 4], ['special', 3]]
const MINUTES = [30, 45, 60, 75, 90]

/** Every generated session across splits, goals, experience, lengths and gear, with its input. */
function* sessions(): Generator<{ input: GenInput; g: Generated; label: string }> {
  for (const [split, daysPerWeek] of SPLITS) {
    const p = { ...gym, split, daysPerWeek }
    for (let seq = 0; seq < slotsFor(p).length; seq++)
      for (const goal of ['Build Muscle', 'Lose Fat'] as Goal[]) for (const experience of ['Beginner', 'Advanced'] as Experience[])
        for (const minutes of MINUTES) for (const setup of ['home', 'bodyweight'] as Setup[]) {
          const input: GenInput = { profile: { ...p, goal, experience }, history: [], seq, minutes, setup, today: TODAY }
          const g = generateWorkout(input)
          if (g.exercises.length) yield { input, g, label: `${split} ${g.day.name} ${goal} ${experience} ${minutes} ${setup}` }
        }
  }
}
const of = (g: Generated, kind: Extra['kind']) => g.extras.filter(x => x.kind === kind)
const stretchOf = (x: Extra) => STRETCH_BY_ID[x.id.replace(/^(warm|cool)-/, '')]
const asDone = (g: Generated, input: GenInput): WorkoutRecord => ({
  id: `r${input.seq}`, date: '2026-03-09', slotSeq: input.seq, name: g.day.name, status: 'completed', setup: input.setup ?? 'home', minutes: input.minutes ?? 60,
  deload: false, exercises: g.exercises, extras: g.extras, startedAt: 0,
})

describe('A1: the stretch library', () => {
  it('has at least 90 entries with unique ids and names, and keeps the 12 original stretches', () => {
    expect(STRETCHES.length).toBeGreaterThanOrEqual(90)
    expect(new Set(STRETCHES.map(s => s.id)).size).toBe(STRETCHES.length)
    expect(new Set(STRETCHES.map(s => s.name)).size).toBe(STRETCHES.length)
    const names = STRETCHES.map(s => s.name)
    for (const n of OLD_NAMES) expect(names).toContain(n)
  })

  it('gives every region at least 3 static and 2 dynamic options (Neck and Wrists at least 2 of each)', () => {
    for (const r of REGIONS) {
      const count = (style: string) => STRETCHES.filter(s => s.style === style && s.regions.includes(r)).length
      expect(count('static'), `${r} static`).toBeGreaterThanOrEqual(r === 'Neck' || r === 'Wrists' ? 2 : 3)
      expect(count('dynamic'), `${r} dynamic`).toBeGreaterThanOrEqual(2)
    }
  })

  it('has a cue and a sensible time for every entry', () => {
    for (const s of STRETCHES) {
      expect(s.cue.length, s.id).toBeGreaterThan(10)
      expect(s.seconds, s.id).toBeGreaterThanOrEqual(15)
      expect(stretchSeconds(s), s.id).toBeLessThanOrEqual(60)
    }
  })
})

describe('A2: warm-ups', () => {
  it('starts every session of 30+ minutes with 3 to 5 dynamic drills for the day’s focus muscles, inside the warm-up time', () => {
    let n = 0
    for (const { input, g, label } of sessions()) {
      const warm = of(g, 'warmup')
      expect(warm.length, label).toBeGreaterThanOrEqual(3)
      expect(warm.length, label).toBeLessThanOrEqual(5)
      for (const x of warm) {
        const s = stretchOf(x)
        expect(s?.style, `${label} ${x.name}`).toBe('dynamic')
        expect(s.regions.some(r => (g.day.focus as Region[]).includes(r)), `${label} ${x.name}`).toBe(true)
      }
      expect(warm.reduce((t, x) => t + x.seconds, 0), label).toBeLessThanOrEqual(warmUpSec(input.minutes!))
      n++
    }
    expect(n).toBeGreaterThan(100)
  })

  it('keeps gentle days off the floor and at the easiest level', () => {
    for (const { g, label } of sessions()) if (g.day.gentle) for (const x of of(g, 'warmup')) {
      expect(stretchOf(x).position, label).not.toBe('floor')
      expect(stretchOf(x).level, label).toBe(1)
    }
  })

  it('treats the inchworm as floor work, so gentle days never get it', () => {
    expect(STRETCH_BY_ID.inchworm.position).toBe('floor')
    let gentle = 0
    for (const { g, label } of sessions()) if (g.day.gentle) { gentle++; expect(g.extras.map(x => x.name), label).not.toContain('Inchworm') }
    expect(gentle).toBeGreaterThan(0)
  })
})

describe('A3: cool-downs', () => {
  it('picks static library stretches for the trained muscles: 3 under 60 minutes, 4 at 60 or more', () => {
    for (const { input, g, label } of sessions()) {
      const cool = of(g, 'mobility')
      expect(cool.length, label).toBe(input.minutes! >= 60 ? 4 : 3)
      for (const x of cool) expect(stretchOf(x)?.style, `${label} ${x.name}`).toBe('static')
    }
  })

  it('stretches the muscles trained, covering as many of them as it can, first muscles first', () => {
    const ctx = { level: 3 as const, gentle: false, caps: new Set<Capability>(), previous: [] }
    const cases: Muscle[][] = [['Quads', 'Hamstrings', 'Glutes', 'Calves'], ['Chest', 'Shoulders', 'Triceps'], ['Back', 'Biceps', 'Rear Delts'], ['Traps', 'Forearms'], ['Adductors', 'Abductors', 'Core']]
    for (const trained of cases) {
      const cool = coolDown(trained, trained.length >= 4 ? 4 : 3, ctx)
      const hit = new Set(cool.flatMap(x => stretchOf(x).regions))
      for (const x of cool) expect(stretchOf(x).regions.some(r => (trained as Region[]).includes(r)), `${trained} ${x.name}`).toBe(true)
      for (const m of trained) expect(hit, `${trained}`).toContain(m)
    }
  })

  it('in a session, stretches only muscles the day planned to train', () => {
    for (const { g, label } of sessions()) {
      const planned = new Set<Region>([...g.day.specs.flatMap(s => s.muscles), ...g.exercises.map(e => BY_ID[e.exerciseId].muscle)])
      for (const x of of(g, 'mobility')) expect(stretchOf(x).regions.some(r => planned.has(r)), `${label} ${x.name}`).toBe(true)
    }
  })

  it('keeps the gentle and floor rules: no floor work on gentle days, gentle-only stretches only on gentle days', () => {
    for (const { g, label } of sessions()) for (const x of [...of(g, 'mobility'), ...of(g, 'warmup')]) {
      const s = stretchOf(x)
      if (g.day.gentle) expect(s.position, `${label} ${x.name}`).not.toBe('floor')
      else expect(s.gentle, `${label} ${x.name}`).toBeUndefined()
    }
  })

  it('never repeats the previous session of that day exactly when another option exists', () => {
    let checked = 0
    for (const { input, g, label } of sessions()) {
      const next = generateWorkout({ ...input, history: [asDone(g, input)] })
      if (!next.exercises.length) continue
      const names = (x: Generated, kind: Extra['kind']) => of(x, kind).map(e => e.name).sort().join('|')
      expect(names(next, 'mobility'), label).not.toBe(names(g, 'mobility'))
      checked++
    }
    expect(checked).toBeGreaterThan(100)
  })
})

describe('A4: stretches done on each side', () => {
  it('count both sides in the time and show “each side”', () => {
    const side = STRETCHES.filter(s => s.perSide)
    expect(side.length).toBeGreaterThan(0)
    let seen = 0
    for (const { g } of sessions()) for (const x of g.extras) {
      const s = stretchOf(x)
      if (!s) continue
      expect(x.seconds, x.name).toBe(s.perSide ? s.seconds * 2 : s.seconds)
      expect(extraTime(x), x.name).toBe(s.perSide ? `${s.seconds}s each side` : `${s.seconds}s`)
      if (s.perSide) seen++
    }
    expect(seen).toBeGreaterThan(0)
  })

  it('leaves the finisher and older stored extras as they were', () => {
    expect(extraTime({ id: 'fin', name: 'Zone 2 cardio', kind: 'finisher', seconds: 600, cue: '', done: false })).toBe('10 min')
    expect(extraTime({ id: 'mob0', name: 'Cross-body shoulder stretch', kind: 'mobility', seconds: 30, cue: '', done: false })).toBe('30s')
  })
})

describe('T-0046: stretch sessions', () => {
  const NOW = Date.parse(`${TODAY}T09:00:00`)
  const allCaps = new Set<Capability>(['barbell', 'dumbbell', 'machine', 'cable', 'kettlebell', 'bench', 'rack', 'pull-up bar', 'dip bars', 'box'])
  const base: StretchInput = { minutes: 20, areas: [], history: [], today: TODAY, now: NOW, ctx: { level: 3, gentle: false, caps: allCaps } }
  const CTXS: [string, StretchInput['ctx']][] = [
    ['full gym', base.ctx], ['beginner', { level: 2, gentle: false, caps: allCaps }],
    ['bodyweight', { level: 3, gentle: false, caps: new Set() }], ['gentle', { level: 1, gentle: true, caps: new Set() }],
  ]
  const AREA_SETS: Area[][] = [[], ['Hips'], ['Neck', 'Shoulders'], ['Calves and ankles'], Object.keys(AREAS) as Area[]]
  const holds = (xs: Extra[]) => xs.filter(x => x.kind === 'mobility' && x.id !== 'breathe')
  const share = (xs: Extra[], regions: Region[]) => {
    const h = holds(xs), all = h.reduce((t, x) => t + x.seconds, 0)
    return h.filter(x => stretchOf(x).regions.some(r => regions.includes(r))).reduce((t, x) => t + x.seconds, 0) / all
  }
  const legDay: WorkoutRecord = {
    id: 'legs', date: '2026-03-10', slotSeq: 1, name: 'Legs', status: 'completed', setup: 'home', minutes: 60, deload: false, startedAt: NOW - 18 * 3_600_000, endedAt: NOW - 17 * 3_600_000,
    exercises: ['back-squat', 'romanian-deadlift', 'leg-curl', 'standing-calf-raise'].map(id => ({
      exerciseId: id, name: BY_ID[id].name, role: 'compound' as const, planned: [{ weight: 60, reps: 8 }], performed: [{ weight: 60, reps: 8, done: true }], restSec: 90, basis: 'repeat' as const, why: '',
    })),
  }

  it('A1: lasts within 10% of 10, 20, 30 or 45 minutes, for every kind of profile and any areas', () => {
    for (const minutes of STRETCH_MINUTES) for (const [who, ctx] of CTXS) for (const areas of AREA_SETS) {
      const xs = generateMobility({ ...base, minutes, ctx, areas })
      const total = stretchTotal(xs), label = `${minutes} min ${who} ${areas.join('+') || 'no areas'}: ${total}s`
      expect(Math.abs(total - minutes * 60) / (minutes * 60), label).toBeLessThanOrEqual(0.1)
    }
  })

  it('A1: runs dynamic moves for 2 to 4 minutes, then holds standing, seated, floor, then slow breathing', () => {
    const rank = { standing: 0, wall: 0, seated: 1, floor: 2 }
    for (const minutes of STRETCH_MINUTES) for (const [who, ctx] of CTXS) {
      const xs = generateMobility({ ...base, minutes, ctx }), label = `${minutes} ${who}`
      const warm = xs.filter(x => x.kind === 'warmup')
      expect(xs.slice(0, warm.length), label).toEqual(warm)
      for (const x of warm) expect(stretchOf(x).style, label).toBe('dynamic')
      const dynamicSec = stretchTotal(warm)
      expect(dynamicSec, label).toBeGreaterThanOrEqual(90); expect(dynamicSec, label).toBeLessThanOrEqual(240)
      const h = holds(xs).map(stretchOf)
      for (const s of h) expect(s.style, label).toBe('static')
      expect(h.map(s => rank[s.position]), label).toEqual([...h.map(s => rank[s.position])].sort((a, b) => a - b))
      expect(xs[xs.length - 1].name, label).toBe('Slow breathing')
      expect(new Set(xs.map(x => x.id)).size, label).toBe(xs.length)
    }
  })

  it('A1: keeps gentle sessions off the floor and every session inside the person’s level and gear', () => {
    for (const minutes of STRETCH_MINUTES) for (const [who, ctx] of CTXS) for (const x of generateMobility({ ...base, minutes, ctx }).filter(stretchOf)) {
      const s = stretchOf(x), label = `${minutes} ${who} ${x.name}`
      expect(s.level, label).toBeLessThanOrEqual(ctx.level)
      if (ctx.gentle) expect(s.position, label).not.toBe('floor')
      for (const n of s.needs) if (n !== 'wall' && n !== 'towel') expect(ctx.caps.has(n), label).toBe(true)
    }
  })

  it('A2: with Hips picked, at least 40% of the hold time is on the hips', () => {
    const hips: Region[] = ['Hip flexors', 'Glutes', 'Adductors', 'Abductors']
    for (const minutes of STRETCH_MINUTES) for (const [who, ctx] of CTXS) for (const history of [[], [legDay]]) {
      const xs = generateMobility({ ...base, minutes, ctx, history, areas: ['Hips'] })
      expect(share(xs, hips), `${minutes} ${who} ${history.length}`).toBeGreaterThanOrEqual(0.4)
    }
  })

  it('A2: with nothing picked, the day after a Legs session leans toward the legs', () => {
    const legs: Region[] = ['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Adductors', 'Abductors']
    let more = 0
    for (const minutes of STRETCH_MINUTES) for (const [who, ctx] of CTXS) {
      const before = share(generateMobility({ ...base, minutes, ctx }), legs)
      const after = share(generateMobility({ ...base, minutes, ctx, history: [legDay] }), legs)
      // A long gentle session already uses nearly every leg stretch it may, so it can only match.
      expect(after, `${minutes} ${who}`).toBeGreaterThanOrEqual(Math.max(before, 0.5))
      if (after > before) more++
    }
    expect(more).toBeGreaterThanOrEqual(STRETCH_MINUTES.length * CTXS.length - 2)
  })

  it('A3: the same inputs on consecutive days give different sessions', () => {
    for (const minutes of STRETCH_MINUTES) for (const [who, ctx] of CTXS) for (const areas of AREA_SETS) for (let d = 0; d < 7; d++) {
      const day = (n: number) => generateMobility({ ...base, minutes, ctx, areas, today: addDays(TODAY, d + n) }).map(x => `${x.name}:${x.seconds}`).join('|')
      expect(day(1), `${minutes} ${who} ${areas.join('+')} day ${d}`).not.toBe(day(0))
    }
  })

  it('A3: moves away from the last stretch session’s picks', () => {
    const first = generateMobility(base)
    const last: WorkoutRecord = { ...legDay, id: 's1', kind: 'mobility', name: 'Stretch', exercises: [], extras: first.map(x => ({ ...x, done: true })) }
    const next = generateMobility({ ...base, history: [last] })
    const again = new Set(first.map(x => x.name))
    expect(next.filter(x => !again.has(x.name)).length).toBeGreaterThan(next.length / 3)
  })
})

describe('T-0046 A4: a stretch session in history', () => {
  const stretchRec: WorkoutRecord = {
    id: 'm1', kind: 'mobility', date: TODAY, slotSeq: 3, name: 'Stretch', status: 'completed', setup: 'home', minutes: 20, deload: false, exercises: [], startedAt: 0, endedAt: 1,
    extras: [
      { id: 'cool-pigeon', name: 'Pigeon stretch', kind: 'mobility', seconds: 600, cue: '', done: true },
      { id: 'breathe', name: 'Slow breathing', kind: 'mobility', seconds: 120, cue: '', done: true },
      { id: 'cool-cobra', name: 'Cobra stretch', kind: 'mobility', seconds: 300, cue: '', done: false },
    ],
  }

  it('counts its done minutes toward the weekly movement total', () => {
    const m = weekMovement({ history: [stretchRec], moves: [{ id: 'w', date: TODAY, minutes: 20 }] }, TODAY)
    expect(m).toEqual({ minutes: 32, logged: 20, workouts: 12 })
  })

  it('is left out of volume, records, strength estimates, recovery and the training streak', () => {
    const four = [1, 2, 3, 4].map(i => ({ ...stretchRec, id: `m${i}` }))
    expect(weeklyVolume(four, TODAY)).toEqual({})
    expect(muscleStrength(four, gym)).toEqual([])
    expect(recovering(four, Date.parse(`${TODAY}T12:00:00`)).size).toBe(0)
    expect(weekStreak(four, 2, TODAY)).toBe(0)
    const review = weeklyReview(four, TODAY)
    expect(review.sets).toBe(0); expect(review.prs).toBe(0)
  })
})
