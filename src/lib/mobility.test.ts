import { describe, expect, it } from 'vitest'
import { BY_ID } from '../data/exercises'
import { STRETCHES, STRETCH_BY_ID } from '../data/stretches'
import { generateWorkout, type Generated, type GenInput } from './generator'
import { coolDown, extraTime, stretchSeconds } from './mobility'
import { slotsFor } from './plan'
import { warmUpSec } from './time'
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
