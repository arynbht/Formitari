import { describe, expect, it } from 'vitest'
import type { Profile, WorkoutExercise } from '../types'
import { BY_ID, EXERCISES } from '../data/exercises'
import { freeWeightOptions, isMachineLike, withLoad } from './freeweight'

const gym: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 4, sessionMinutes: 45, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'], support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'],
  dumbbells: [10, 15, 18, 22, 25], exclusions: [], prefs: {}, weekdays: [0, 1, 3, 4], startedOn: '2026-01-05',
}
const we = (id: string, kg: number, done = false): WorkoutExercise => ({
  exerciseId: id, name: BY_ID[id]?.name ?? id, role: 'compound', restSec: 90, basis: 'repeat', why: '',
  planned: [{ weight: kg, reps: 8 }, { weight: kg, reps: 8 }],
  performed: [{ weight: kg, reps: 8, done }, { weight: kg, reps: 8, done: false }],
})
const opts = (r: ReturnType<typeof freeWeightOptions>) => (r.kind === 'options' ? r.options : [])
const rank = { Dumbbell: 0, Kettlebell: 1, Bodyweight: 2 } as Record<string, number>

describe('free-weight alternatives', () => {
  it('leg press 140 gives a squat dumbbell option capped at the heaviest owned', () => {
    const leg = we('leg-press', 140)
    const r = freeWeightOptions(leg, [leg], gym, 'home')
    const first = opts(r)[0]
    expect(first.exercise.pattern).toBe('squat')
    expect(first.exercise.equipment).toBe('Dumbbell')
    expect(gym.dumbbells).toContain(first.load)
    expect(first.load).toBe(25)
    expect(first.capped).toBe(true)
    // Dumbbell Squat, same family: 140 * 0.4 / 1.6 = 35 kg, capped to 25
    const sq = opts(r).find(o => o.exercise.id === 'dumbbell-squat')
    expect(sq).toBeDefined()
    expect(sq!.converted).toBeCloseTo(35)
    expect(sq!.load).toBe(25)
  })
  it('no match for a pec deck with no gear, not machine for free weights and unknown ids', () => {
    const pd = we('pec-deck', 50)
    expect(freeWeightOptions(pd, [pd], gym, 'bodyweight')).toEqual({ kind: 'no-match' })
    for (const id of ['back-squat', 'goblet-squat', 'nope-not-real']) {
      const x = we(id, 50)
      expect(freeWeightOptions(x, [x], gym, 'home')).toEqual({ kind: 'not-machine' })
    }
    expect(isMachineLike(BY_ID['leg-press'])).toBe(true)
    expect(isMachineLike(BY_ID['back-squat'])).toBe(false)
  })
  it('filters: day, excluded, kit, family', () => {
    const leg = we('leg-press', 140)
    const ids = (r: ReturnType<typeof freeWeightOptions>) => opts(r).map(o => o.exercise.id)
    const base = ids(freeWeightOptions(leg, [leg], gym, 'home'))
    expect(base).toContain('goblet-squat')
    expect(ids(freeWeightOptions(leg, [leg, we('goblet-squat', 20)], gym, 'home'))).not.toContain('goblet-squat')
    expect(ids(freeWeightOptions(leg, [leg], { ...gym, exclusions: ['goblet-squat'] }, 'home'))).not.toContain('goblet-squat')
    const bw = opts(freeWeightOptions(leg, [leg], gym, 'bodyweight'))
    expect(bw.length).toBeGreaterThan(0)
    for (const o of bw) expect(o.exercise.equipment).toBe('Bodyweight')
    const noKb = opts(freeWeightOptions(leg, [leg], { ...gym, equipment: ['Dumbbell', 'Machine'] }, 'home'))
    for (const o of noKb) expect(o.exercise.equipment).not.toBe('Kettlebell')
    const withFam = ids(freeWeightOptions(leg, [leg, we('back-squat', 100)], gym, 'home'))
    expect(withFam).not.toContain('goblet-squat'); expect(withFam).not.toContain('dumbbell-squat'); expect(withFam).toContain('bodyweight-squat')
  })
  it('order: dumbbell before kettlebell before bodyweight, at most 3', () => {
    const leg = we('leg-press', 140)
    const all = opts(freeWeightOptions(leg, [leg], gym, 'home'))
    expect(all.length).toBeLessThanOrEqual(3)
    const r = all.map(o => rank[o.exercise.equipment])
    expect(r).toEqual([...r].sort((a, b) => a - b))
    const noDb = opts(freeWeightOptions(leg, [leg], { ...gym, equipment: ['Machine', 'Kettlebell', 'Bodyweight'] }, 'home'))
    expect(noDb.map(o => o.exercise.equipment)).toEqual(['Kettlebell', 'Bodyweight'])
  })
  it('load: adjustable rack, lb profile, bodyweight, and withLoad', () => {
    const leg = we('leg-press', 100)
    const rack = opts(freeWeightOptions(leg, [leg], { ...gym, dumbbells: [] }, 'home'))[0]
    expect(rack.exercise.equipment).toBe('Dumbbell')
    expect(rack.load % 2).toBe(0)
    expect(rack.capped).toBe(false)
    const lb = opts(freeWeightOptions(leg, [leg], { ...gym, unit: 'lb', dumbbells: [4.5, 9, 13.6, 18.1] }, 'home'))[0]
    expect([4.5, 9, 13.6, 18.1]).toContain(lb.load)
    const bw = opts(freeWeightOptions(leg, [leg], gym, 'bodyweight'))[0]
    expect(bw.load).toBe(0)
    const lbRack = opts(freeWeightOptions(leg, [leg], { ...gym, unit: 'lb', dumbbells: [] }, 'home'))[0]
    const lbs = lbRack.load / 0.45359237
    expect(lbRack.load).toBeGreaterThan(0)
    expect(Math.abs(lbs - Math.round(lbs))).toBeLessThan(0.01)
    const x = we('goblet-squat', 20)
    x.performed[0].done = true
    const y = withLoad(x, 12)
    expect(y.planned.map(s => s.weight)).toEqual([20, 12])
    expect(y.performed.map(s => s.weight)).toEqual([20, 12])
    expect(x.performed[1].weight).toBe(20)
  })
  it('load: floored when rounded up to the lightest owned, and an estimate when the machine load is missing', () => {
    const kick = we('leg-press', 3)
    const o = opts(freeWeightOptions(kick, [kick], gym, 'home'))[0]
    expect(o.load).toBe(10)
    expect(o.floored).toBe(true)
    expect(o.capped).toBe(false)
    const heavy = we('leg-press', 140)
    expect(opts(freeWeightOptions(heavy, [heavy], gym, 'home'))[0].floored).toBe(false)
    for (const bad of [0, NaN]) {
      const z = we('leg-press', bad)
      const r = opts(freeWeightOptions(z, [z], gym, 'home'))[0]
      expect(Number.isFinite(r.load)).toBe(true)
      expect(r.load).toBeGreaterThan(0)
    }
    const empty = { ...we('leg-press', 0), planned: [], performed: [] }
    const r = opts(freeWeightOptions(empty, [empty], gym, 'home'))[0]
    expect(r.load).toBeGreaterThan(0)
  })
})

describe('conversion is never heavier than the machine or cable', () => {
  const LB = 0.45359237
  const lbGym: Profile = { ...gym, unit: 'lb' }
  it('cable lateral raise 40 lb is not 55 lb per hand', () => {
    const cable = we('cable-lateral-raise', 40 * LB)
    for (const dumbbells of [[], [4.5, 6.8, 9, 11.3, 13.6, 18.1]]) {
      const o = opts(freeWeightOptions(cable, [cable], { ...lbGym, dumbbells }, 'home')).find(x => x.exercise.id === 'dumbbell-lateral-raise')
      expect(o).toBeDefined()
      expect(o!.load / LB).toBeLessThanOrEqual(40)   // sensible ceiling: the cable load itself; actual is 35 lb on a rack
      expect(o!.load).toBeGreaterThan(0)
    }
    const rack = opts(freeWeightOptions(cable, [cable], { ...lbGym, dumbbells: [] }, 'home')).find(x => x.exercise.id === 'dumbbell-lateral-raise')!
    expect(Math.round(rack.load / LB)).toBe(35)
  })
  it('sweep: every machine and cable exercise, two loads, kg and lb, rack and fixed set', () => {
    const machines = EXERCISES.filter(isMachineLike)
    expect(machines.length).toBeGreaterThan(20)
    let checked = 0
    for (const m of machines) for (const kg of [20, 60]) for (const unit of ['kg', 'lb'] as const) for (const dumbbells of [[], [10, 15, 18, 22, 25]]) {
      const cur = we(m.id, kg)
      const r = freeWeightOptions(cur, [cur], { ...gym, unit, dumbbells }, 'home')
      for (const o of opts(r)) {
        checked++
        if (o.exercise.equipment === 'Bodyweight') { expect(o.load).toBe(0); continue }
        expect(Number.isFinite(o.load)).toBe(true)
        expect(o.load).toBeGreaterThan(0)
        // never above the source, except where the smallest available weight is itself heavier (flagged floored)
        const smallest = dumbbells.length ? Math.min(...dumbbells) : 5
        expect(o.load).toBeLessThanOrEqual(Math.max(kg, smallest))
      }
    }
    expect(checked).toBeGreaterThan(50)
  })
})
