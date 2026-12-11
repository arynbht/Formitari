import { describe, expect, it } from 'vitest'
import { BY_ID, EXERCISES } from '../data/exercises'
import { deficit } from './stats'
import { generateWorkout, type GenInput } from './generator'
import { isFillIn, slotAt, slotsFor, type DayDef } from './plan'
import type { Capability, Equipment, Experience, Goal, Muscle, Pattern, Profile, Setup, SplitStyle } from '../types'

const NEW_MUSCLES: Muscle[] = ['Traps', 'Forearms', 'Adductors', 'Abductors']
const NEW_PATTERNS: Pattern[] = ['shrug', 'carry', 'wrist', 'hip_adduction', 'hip_abduction', 'conditioning']
const CAPABILITIES: Capability[] = ['barbell', 'dumbbell', 'machine', 'cable', 'kettlebell', 'bench', 'rack', 'pull-up bar', 'dip bars', 'box']
const EQUIPMENT: Equipment[] = ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight']

const byMuscle = (m: Muscle) => EXERCISES.filter(e => e.muscle === m)
const byPattern = (p: Pattern) => EXERCISES.filter(e => e.pattern === p)

describe('catalog: new muscles and patterns', () => {
  it('adds at least 24 exercises that use them', () => {
    const fresh = EXERCISES.filter(e => NEW_MUSCLES.includes(e.muscle) || NEW_PATTERNS.includes(e.pattern))
    expect(fresh.length).toBeGreaterThanOrEqual(24)
  })

  it('gives each new muscle at least 3 exercises, one of them with dumbbells', () => {
    for (const m of NEW_MUSCLES) {
      expect(byMuscle(m).length, m).toBeGreaterThanOrEqual(3)
      expect(byMuscle(m).some(e => e.equipment === 'Dumbbell'), m).toBe(true)
    }
  })

  it('has a no-equipment option for adductors, abductors and conditioning', () => {
    const free = (list: typeof EXERCISES) => list.some(e => e.equipment === 'Bodyweight' && e.needs.length === 0)
    expect(free(byMuscle('Adductors'))).toBe(true)
    expect(free(byMuscle('Abductors'))).toBe(true)
    expect(free(byPattern('conditioning'))).toBe(true)
  })

  it('uses every new pattern', () => {
    for (const p of NEW_PATTERNS) expect(byPattern(p).length, p).toBeGreaterThan(0)
  })

  it('times every carry and never makes a carry or conditioning move a compound', () => {
    for (const e of byPattern('carry')) expect(e.hold, e.id).toBe(true)
    for (const e of [...byPattern('carry'), ...byPattern('conditioning')]) expect(e.compound, e.id).toBe(false)
  })
})

describe('catalog: every row', () => {
  it('has a unique id', () => {
    const ids = EXERCISES.map(e => e.id)
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([])
  })

  it('has valid needs codes and equipment', () => {
    for (const e of EXERCISES) {
      for (const n of e.needs) expect(CAPABILITIES, `${e.id} needs ${n}`).toContain(n)
      expect(EQUIPMENT, e.id).toContain(e.equipment)
    }
  })

  it('has a family', () => {
    for (const e of EXERCISES) expect(typeof e.family === 'string' && e.family.length > 0, e.id).toBe(true)
  })

  it('has a cue of 120 characters or fewer', () => {
    const long = EXERCISES.filter(e => !e.cue || e.cue.length > 120).map(e => `${e.id} (${e.cue.length})`)
    expect(long).toEqual([])
  })
})

describe('deficit', () => {
  it('is 0 for the new muscles, so they never pull picks away from the existing slots', () => {
    for (const exp of ['Beginner', 'Intermediate', 'Advanced']) for (const m of NEW_MUSCLES) {
      expect(deficit(m, {}, exp), `${m} ${exp}`).toBe(0)
      expect(deficit(m, { [m]: 3 }, exp), `${m} ${exp}`).toBe(0)
    }
  })

  it('is unchanged for the existing muscles', () => {
    expect(deficit('Chest', {}, 'Intermediate')).toBe(1)
    expect(deficit('Chest', { Chest: 6 }, 'Intermediate')).toBe(0.5)
    expect(deficit('Core', { Core: 3 }, 'Beginner')).toBe(0.5)
  })
})

describe('fill-in slots (traps on Pull days, adductors on Legs days)', () => {
  const TODAY = '2026-01-20'
  const gym: Profile = {
    name: 'T', goal: 'General Fitness', experience: 'Intermediate', daysPerWeek: 6, sessionMinutes: 60, unit: 'kg', bodyweightKg: 80,
    equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'], support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'],
    dumbbells: [], exclusions: [], prefs: {}, weekdays: [0, 1, 2, 3, 4, 5], startedOn: '2026-01-05', split: 'ppl',
  }
  const strip = (d: DayDef): DayDef => ({ ...d, specs: d.specs.filter(s => !isFillIn(s)) })
  const pullA = slotAt(gym, 1)
  const isShrug = (id: string) => BY_ID[id].pattern === 'shrug'

  it('puts the slots at priority 9 on Pull A/B and Legs A/B only', () => {
    const fills = (d: DayDef) => d.specs.filter(isFillIn).map(s => s.key)
    expect(pullA.name).toBe('Pull A')
    for (const d of slotsFor(gym)) expect(fills(d), d.name).toEqual(d.name.startsWith('Pull') ? ['traps'] : d.name.startsWith('Legs') ? ['adductors'] : [])
    for (const d of slotsFor({ daysPerWeek: 6, split: 'full-body' })) expect(fills(d), d.name).toEqual([])
  })

  it('adds a shrug to a 60-min Pull A with full gym kit and leaves every other exercise as it was', () => {
    const input: GenInput = { profile: gym, history: [], seq: 1, minutes: 60, today: TODAY }
    const g = generateWorkout(input)
    const base = generateWorkout({ ...input, day: strip(pullA) })
    expect(g.exercises.filter(e => isShrug(e.exerciseId))).toHaveLength(1)
    expect(g.exercises.filter(e => !isShrug(e.exerciseId))).toEqual(base.exercises)
    expect(g.feasibility).toEqual(base.feasibility)
    expect(g.targetCount).toBe(base.targetCount)
    expect(g.extras).toEqual(base.extras)
  })

  it('adds the adductor slot to a 60-min Legs A the same way', () => {
    const g = generateWorkout({ profile: gym, history: [], seq: 2, minutes: 60, today: TODAY })
    expect(g.exercises.filter(e => BY_ID[e.exerciseId].muscle === 'Adductors')).toHaveLength(1)
  })

  it('never adds a shrug to a 45-min Pull A', () => {
    for (const goal of ['Build Muscle', 'Get Stronger', 'Lose Fat', 'General Fitness'] as Goal[])
      for (const experience of ['Beginner', 'Intermediate', 'Advanced'] as Experience[]) {
        const g = generateWorkout({ profile: { ...gym, goal, experience }, history: [], seq: 1, minutes: 45, today: TODAY })
        expect(g.exercises.some(e => isShrug(e.exerciseId)), `${goal} ${experience}`).toBe(false)
      }
  })

  it('only ever adds on top: without its fill-ins, every day is exactly the day generated without fill-in slots', () => {
    const splits: [SplitStyle, number][] = [['auto', 3], ['auto', 4], ['auto', 5], ['ppl', 6], ['full-body', 3], ['upper-lower', 4]]
    for (const [split, daysPerWeek] of splits) {
      const p = { ...gym, split, daysPerWeek: daysPerWeek as Profile['daysPerWeek'] }
      slotsFor(p).forEach((day, seq) => {
        for (const goal of ['Build Muscle', 'Lose Fat', 'General Fitness'] as Goal[]) for (const experience of ['Beginner', 'Intermediate'] as Experience[])
          for (const minutes of [30, 45, 60, 75, 90]) for (const setup of ['home', 'bodyweight'] as Setup[]) {
            const input: GenInput = { profile: { ...p, goal, experience }, history: [], seq, minutes, setup, today: TODAY }
            const g = generateWorkout(input), base = generateWorkout({ ...input, day: strip(day) })
            const baseIds = new Set(base.exercises.map(e => e.exerciseId))
            const added = g.exercises.filter(e => !baseIds.has(e.exerciseId))
            const label = `${split} ${day.name} ${goal} ${experience} ${minutes} ${setup}`
            expect(g.exercises.filter(e => baseIds.has(e.exerciseId)), label).toEqual(base.exercises)
            expect([g.feasibility, g.targetCount, g.extras, g.trimmed], label).toEqual([base.feasibility, base.targetCount, base.extras, base.trimmed])
            expect(added.length, label).toBeLessThanOrEqual(day.specs.filter(isFillIn).length)
            if (minutes < 60) expect(added, label).toEqual([])
            for (const e of added) expect(['Traps', 'Adductors'], label).toContain(BY_ID[e.exerciseId].muscle)
          }
      })
    }
  })
})
