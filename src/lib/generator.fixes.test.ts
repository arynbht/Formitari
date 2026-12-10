import { describe, expect, it } from 'vitest'
import type { Experience, Goal, Profile, Unit, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { BLOCK_LENGTH, generateWorkout, type Generated } from './generator'
import { paramsFor } from './goals'
import { minLoad, prevLoad, roundLoad } from './kit'
import { SPLITS } from './plan'
import { BAR } from './plates'
import { prescribe } from './progression'
import { displayWeight, toKg } from './units'
import { rampSets } from './warmup'

const gym: Profile = {
  name: 'T', goal: 'Lose Fat', experience: 'Beginner', daysPerWeek: 2, sessionMinutes: 60, unit: 'lb', bodyweightKg: 80,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'],
  support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'], dumbbells: [], exclusions: [], prefs: {},
  weekdays: [0, 3], startedOn: '2026-01-05',
}
const TODAY = '2026-02-10'
const barKg = (unit: Unit) => toKg(BAR[unit], unit)

function asRecord(g: Generated, date: string, i: number): WorkoutRecord {
  return {
    id: `${date}-${i}`, date, slotSeq: i, name: g.day.name, status: 'completed', setup: 'home', minutes: 60, deload: false, startedAt: i,
    exercises: g.exercises.map(e => ({ ...e, performed: e.planned.map(s => ({ ...s, done: true })) })),
  }
}

describe('fix 1: no barbell load below the empty bar', () => {
  const ohp = BY_ID['overhead-press']
  for (const unit of ['lb', 'kg'] as const) {
    const p: Profile = { ...gym, unit, bodyweightKg: 55 }   // light lifter: the raw estimate is well under the bar
    const rp = paramsFor('Lose Fat', 'Beginner', ohp, 'compound', 60)
    const ctx = (history: WorkoutRecord[], deload = false) => ({ profile: p, history, setup: 'home' as const, today: TODAY, deload })
    const hist = (weight: number, done: boolean, date: string): WorkoutRecord[] => [{
      id: date, date, slotSeq: 0, name: 'Full Body B', status: 'completed', setup: 'home', minutes: 60, deload: false, startedAt: 0,
      exercises: [{ exerciseId: ohp.id, name: ohp.name, role: 'compound', restSec: 60, basis: 'repeat', why: '',
        planned: [1, 2, 3].map(() => ({ weight, reps: 10 })), performed: [1, 2, 3].map((_, i) => ({ weight, reps: 10, done: done || i === 0 })) }],
    }]

    it(`a beginner's first Overhead Press is at least the bar (${unit})`, () => {
      const rx = prescribe(ohp, 3, rp, ctx([]))
      expect(rx.basis).toBe('estimate')
      for (const s of rx.planned) {
        expect(s.weight).toBeGreaterThanOrEqual(barKg(unit) - 1e-9)
        expect(displayWeight(s.weight, unit)).toBeGreaterThanOrEqual(BAR[unit])
      }
    })
    it(`a deload, a stall reset and a comeback never go under the bar (${unit})`, () => {
      const bar = barKg(unit)
      const deload = prescribe(ohp, 3, rp, ctx(hist(bar, true, '2026-02-08'), true))
      expect(deload.basis).toBe('deload')
      const stalled = prescribe(ohp, 3, rp, ctx([...hist(bar, false, '2026-02-08'), ...hist(bar, false, '2026-02-04')]))
      expect(stalled.basis).toBe('stalled')
      const comeback = prescribe(ohp, 3, rp, ctx(hist(bar, true, '2025-09-01')))
      expect(comeback.basis).toBe('comeback')
      const legacy = prescribe(ohp, 3, rp, ctx(hist(15, true, '2026-02-08')))   // an old record logged under the bar
      for (const rx of [deload, stalled, comeback, legacy]) for (const s of rx.planned) {
        expect(s.weight).toBeGreaterThanOrEqual(bar - 1e-9)
        expect(displayWeight(s.weight, unit)).toBeGreaterThanOrEqual(BAR[unit])
      }
    })
    it(`rounding, step-downs and warm-ups respect the bar (${unit})`, () => {
      const bar = barKg(unit)
      expect(minLoad(ohp, p)).toBeCloseTo(bar, 9)
      expect(minLoad(BY_ID['dumbbell-shoulder-press'], p)).toBe(0)
      expect(roundLoad(5, ohp, p)).toBeGreaterThanOrEqual(bar - 1e-9)
      expect(prevLoad(bar, ohp, p)).toBeGreaterThanOrEqual(bar - 1e-9)
      for (const work of [30, 35, 45, 60]) for (const r of rampSets(ohp, work, p)) {
        expect(r.weight).toBeGreaterThanOrEqual(bar - 1e-9)
        expect(displayWeight(r.weight, unit)).toBeGreaterThanOrEqual(BAR[unit])
      }
    })
  }
  it('every barbell weight in a generated beginner full-body week is at least the bar', () => {
    for (const unit of ['lb', 'kg'] as const) for (const bodyweightKg of [50, 80]) for (const seq of [0, 1]) {
      const p: Profile = { ...gym, unit, bodyweightKg }
      for (const e of generateWorkout({ profile: p, history: [], seq, today: TODAY }).exercises) {
        if (BY_ID[e.exerciseId].equipment !== 'Barbell') continue
        for (const s of e.planned) expect(displayWeight(s.weight, unit), `${e.name} ${unit}`).toBeGreaterThanOrEqual(BAR[unit])
      }
    }
  })
})

describe('fix 2: Full Body A and B do not repeat exercises', () => {
  const [FULL_A, FULL_B] = SPLITS[2]
  // The stable (main-lift) slots of each day, identified by their muscle.
  const MAIN: Record<string, string[]> = { 'Full Body A': ['Quads', 'Chest', 'Back'], 'Full Body B': ['Hamstrings', 'Shoulders', 'Back'] }
  const mainLifts = (g: Generated) => g.exercises.filter(e => MAIN[g.day.name].includes(BY_ID[e.exerciseId].muscle)).map(e => e.exerciseId).sort().join(',')

  for (const daysPerWeek of [2, 3] as const) for (const experience of ['Beginner', 'Intermediate'] as Experience[]) {
    it(`share no exercise id across 3 blocks (${daysPerWeek} days, ${experience})`, () => {
      // 3 days a week runs the same A/B rotation (A, B, A, B, ...); there is no split choice on this branch, so pass the day.
      for (const goal of ['Lose Fat', 'Build Muscle', 'Get Stronger', 'General Fitness'] as Goal[]) {
        const p: Profile = { ...gym, goal, experience, daysPerWeek }
        const history: WorkoutRecord[] = []
        const main: Record<string, string[]> = { 'Full Body A': [], 'Full Body B': [] }
        for (let k = 0; k < 3 * BLOCK_LENGTH; k++) {
          const date = `2026-01-${String(5 + k * 2).padStart(2, '0')}`
          const a = generateWorkout({ profile: p, history, seq: 2 * k, today: date, day: FULL_A })
          history.unshift(asRecord(a, date, 2 * k))
          const b = generateWorkout({ profile: p, history, seq: 2 * k + 1, today: date, day: FULL_B })
          history.unshift(asRecord(b, date, 2 * k + 1))
          const shared = a.exercises.map(e => e.exerciseId).filter(id => b.exercises.some(e => e.exerciseId === id))
          expect(shared, `${goal} session ${k}`).toEqual([])
          main[a.day.name].push(mainLifts(a)); main[b.day.name].push(mainLifts(b))
        }
        // main lifts stay put for a whole block on both days
        for (const day of Object.keys(main)) for (let blk = 0; blk < 3; blk++) {
          expect(new Set(main[day].slice(blk * BLOCK_LENGTH, (blk + 1) * BLOCK_LENGTH)).size, `${goal} ${day} block ${blk}`).toBe(1)
        }
      }
    })
  }
  it('share no exercise id on day one, for every seq', () => {
    for (const experience of ['Beginner', 'Intermediate'] as Experience[]) {
      const p: Profile = { ...gym, experience }
      const days = [0, 1, 2, 3, 4, 5].map(seq => generateWorkout({ profile: p, history: [], seq, today: TODAY }))
      for (let seq = 0; seq + 1 < days.length; seq++) {
        const ids = new Set(days[seq].exercises.map(e => e.exerciseId))
        expect(days[seq + 1].exercises.filter(e => ids.has(e.exerciseId)).map(e => e.name), `${experience} seq ${seq}`).toEqual([])
      }
    }
  })
})

describe('fix 3: the lead lift favours free weights', () => {
  it('Full Body A lead is a free-weight squat with a full gym (Intermediate, Lose Fat), in every block', () => {
    for (const experience of ['Intermediate', 'Beginner'] as Experience[]) {
      const p: Profile = { ...gym, experience, goal: 'Lose Fat' }
      const history: WorkoutRecord[] = []
      for (let k = 0; k < 4 * BLOCK_LENGTH; k++) {
        const g = generateWorkout({ profile: p, history, seq: 0, today: TODAY })
        expect(g.day.name).toBe('Full Body A')
        const lead = BY_ID[g.exercises.find(e => e.role === 'lead')!.exerciseId]
        expect(lead.pattern, `${experience} session ${k}`).toBe('squat')
        expect(['Barbell', 'Dumbbell'], `${experience} session ${k}: ${lead.name}`).toContain(lead.equipment)
        history.unshift(asRecord(g, `2026-01-${String(5 + k).padStart(2, '0')}`, k))
      }
    }
  })
  it('a "more" preference can still put a machine in the lead', () => {
    const g = generateWorkout({ profile: { ...gym, experience: 'Intermediate', prefs: { 'leg-press': 'more' } }, history: [], seq: 0, today: TODAY })
    expect(g.exercises.find(e => e.role === 'lead')!.exerciseId).toBe('leg-press')
  })
})
