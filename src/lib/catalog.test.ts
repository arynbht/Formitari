import { describe, expect, it } from 'vitest'
import { EXERCISES } from '../data/exercises'
import { deficit } from './stats'
import type { Capability, Equipment, Muscle, Pattern } from '../types'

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
