import { describe, expect, it } from 'vitest'
import type { AppState, BodyEntry, Profile, WeightPlan, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { beyondScale, gentleCardio, movementTarget, weekMovement } from './foundation'
import { generateWorkout } from './generator'
import { paramsFor } from './goals'
import { mergeStates } from './merge'
import { prescribe } from './progression'
import { checkIn, planNumbers } from './weightloss'

const TODAY = '2026-03-11' // a Wednesday
const profile: Profile = {
  name: 'T', goal: 'Lose Fat', experience: 'Beginner', daysPerWeek: 3, sessionMinutes: 45, unit: 'kg', bodyweightKg: 115,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'],
  support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'], dumbbells: [], exclusions: [], prefs: {},
  weekdays: [0, 2, 4], startedOn: '2026-01-05', split: 'special',
}
const rec = (date: string, name: string, o: Partial<WorkoutRecord> = {}): WorkoutRecord => ({
  id: `${name}-${date}`, date, slotSeq: 0, name, status: 'completed', setup: 'home', minutes: 45, deload: false, exercises: [], startedAt: 0, ...o,
})
const lift = (id: string, weight: number, reps: number) => ({
  exerciseId: id, name: BY_ID[id].name, role: 'lead' as const, planned: [{ weight, reps }], performed: [{ weight, reps, done: true }], restSec: 90, basis: 'repeat' as const, why: '',
})

describe('cardio builds over the program', () => {
  it('stays easy for the first 12 sessions, then every other session is intervals', () => {
    for (let d = 0; d < 12; d++) expect(gentleCardio(d, 900).name).toBe('Easy cardio')
    expect([12, 13, 14, 15].map(d => gentleCardio(d, 1200).name)).toEqual(['Bike intervals', 'Easy cardio', 'Bike intervals', 'Easy cardio'])
  })
  it('intervals start at 4 rounds, add one every 6 sessions up to 8, and fit the time', () => {
    const rounds = (d: number, s: number) => Number(/(\d+) rounds/.exec(gentleCardio(d, s).cue)![1])
    expect(rounds(12, 1200)).toBe(4); expect(rounds(24, 1200)).toBe(6); expect(rounds(60, 1500)).toBe(8)
    expect(rounds(24, 900)).toBe(5)    // 6 wanted, 5 fit in 15 minutes
    expect(rounds(12, 600)).toBe(3)    // never fewer than 3
    expect(gentleCardio(24, 900).seconds).toBe(300 + 5 * 120)
  })
  it('the generator counts finished program sessions to choose', () => {
    const history = Array.from({ length: 12 }, (_, i) => rec(`2026-02-${String(i + 1).padStart(2, '0')}`, i % 2 ? 'Foundation B' : 'Foundation A'))
    expect(generateWorkout({ profile, history: history.slice(0, 11), seq: 11, today: TODAY }).extras[0].name).toBe('Easy cardio')
    expect(generateWorkout({ profile, history, seq: 12, today: TODAY }).extras[0].name).toBe('Bike intervals')
    // other programs' sessions don't count
    const others = history.map(r => ({ ...r, name: 'Full Body A' }))
    expect(generateWorkout({ profile, history: others, seq: 12, today: TODAY }).extras[0].name).toBe('Easy cardio')
  })
})

describe('weekly movement', () => {
  it('the target starts at 150 minutes and rises 25 every 12 sessions to 250', () => {
    expect([0, 11, 12, 24, 47, 48, 200].map(movementTarget)).toEqual([150, 150, 175, 200, 225, 250, 250])
  })
  it('counts walks logged this week (from Monday) and cardio ticked off in workouts', () => {
    const fin = (done: boolean) => [{ id: 'fin', name: 'Easy cardio', kind: 'finisher' as const, seconds: 900, cue: '', done }, { id: 'mob0', name: 'x', kind: 'mobility' as const, seconds: 600, cue: '', done: true }]
    const state: Pick<AppState, 'history' | 'moves'> = {
      moves: [{ id: 'a', date: '2026-03-11', minutes: 20 }, { id: 'b', date: '2026-03-09', minutes: 30 }, { id: 'c', date: '2026-03-08', minutes: 45 }],
      history: [rec('2026-03-10', 'Foundation A', { extras: fin(true) }), rec('2026-03-09', 'Foundation B', { extras: fin(false) }), rec('2026-03-06', 'Foundation A', { extras: fin(true) })],
    }
    expect(weekMovement(state, TODAY)).toEqual({ minutes: 65, logged: 50, workouts: 15 })
  })
})

describe('progress beyond the scale', () => {
  it('is empty before the first program session', () => {
    expect(beyondScale({ history: [rec('2026-03-01', 'Full Body A')], bodyLog: [] }, TODAY)).toBeNull()
  })
  it('shows sessions, main-lift gains, waist change and the weekly weight trend', () => {
    const history = [
      rec('2026-03-09', 'Foundation B', { exercises: [lift('dumbbell-romanian-deadlift', 14, 12)] }),
      rec('2026-03-06', 'Foundation A', { exercises: [lift('goblet-squat', 16, 12)] }),
      rec('2026-02-20', 'Foundation B', { exercises: [lift('dumbbell-romanian-deadlift', 10, 10)] }),
      rec('2026-02-16', 'Foundation A', { exercises: [lift('goblet-squat', 10, 10)] }),
    ]
    const bodyLog: BodyEntry[] = [
      { date: '2026-03-10', kg: 112, waistCm: 104 }, { date: '2026-03-08', kg: 113 },
      { date: '2026-02-17', kg: 115, waistCm: 108 }, { date: '2026-02-15', kg: 116 },
    ]
    const b = beyondScale({ history, bodyLog }, TODAY)!
    expect(b.since).toBe('2026-02-16'); expect(b.sessions).toBe(4)
    expect(b.lifts.map(l => [l.id, l.from.weight, l.to.weight])).toEqual([['dumbbell-romanian-deadlift', 10, 14], ['goblet-squat', 10, 16]])
    expect(b.waist).toEqual({ fromCm: 108, toCm: 104 })
    expect(b.weight).toEqual({ fromKg: 115.5, toKg: 112.5 })
  })
  it('waits for two weeks before comparing weight', () => {
    const b = beyondScale({ history: [rec('2026-03-02', 'Foundation A')], bodyLog: [{ date: '2026-03-10', kg: 112 }, { date: '2026-03-02', kg: 113 }] }, TODAY)!
    expect(b.weight).toBeNull()
  })
})

describe('gentle starting weights', () => {
  it('first-time estimates on a program day start about a quarter lighter', () => {
    for (const id of ['goblet-squat', 'lat-pulldown', 'leg-press', 'machine-chest-press']) {
      const ex = BY_ID[id], rp = paramsFor('Lose Fat', 'Beginner', ex, 'compound', 45)
      const ctx = { profile, history: [], setup: 'home' as const, today: TODAY, deload: false }
      const normal = prescribe(ex, 3, rp, ctx).planned[0].weight, gentle = prescribe(ex, 3, rp, { ...ctx, gentle: true }).planned[0].weight
      expect(gentle).toBeLessThan(normal); expect(gentle).toBeGreaterThanOrEqual(normal * 0.6)
    }
  })
  it('the generator uses them on program days', () => {
    const special = generateWorkout({ profile, history: [], seq: 0, today: TODAY }).exercises.find(e => e.exerciseId === 'seated-cable-row')!
    const rp = paramsFor('Lose Fat', 'Beginner', BY_ID['seated-cable-row'], special.role, 45)
    const normal = prescribe(BY_ID['seated-cable-row'], 3, rp, { profile, history: [], setup: 'home', today: TODAY, deload: false })
    expect(special.planned[0].weight).toBeLessThan(normal.planned[0].weight)
  })
})

describe('weight-loss plan at a higher body weight', () => {
  const plan: WeightPlan = { sex: 'female', age: 30, heightCm: 165, activity: 'light', startKg: 115, targetKg: 85, weeklyPct: 0.5, startDate: '2026-01-05' }
  it('sets protein from the goal weight from BMI 30', () => {
    const n = planNumbers(plan, 115, TODAY)
    expect(n.proteinFromGoal).toBe(true); expect(n.proteinG).toBe(135)   // 85 kg x 1.6, not 115 x 1.8 = 207
  })
  it('keeps 1.8 g/kg of current weight below BMI 30', () => {
    const n = planNumbers({ ...plan, startKg: 78, targetKg: 68 }, 78, TODAY)
    expect(n.proteinFromGoal).toBe(false); expect(n.proteinG).toBe(140)
  })
  it('a slow fortnight gets patience on the program, not an instant cut', () => {
    const log: BodyEntry[] = [{ date: '2026-03-10', kg: 115 }, { date: '2026-02-24', kg: 115 }]
    const p = { ...plan, startDate: '2026-02-01' }, n = planNumbers(p, 115, TODAY)
    expect(checkIn(p, n, log, TODAY).tone).toBe('warn')
    const gentle = checkIn(p, n, log, TODAY, true)
    expect(gentle.tone).toBe('info'); expect(gentle.body).toMatch(/two more weeks/)
  })
})

describe('sync keeps logged movement and unlocks from both devices', () => {
  it('unions them', () => {
    const a: AppState = { profile, history: [], current: null, cursor: 0, updatedAt: 100, moves: [{ id: 'x', date: TODAY, minutes: 10 }], unlocks: ['special'] }
    const b: AppState = { profile, history: [], current: null, cursor: 0, updatedAt: 200, moves: [{ id: 'y', date: TODAY, minutes: 20 }] }
    const m = mergeStates(a, b)
    expect(m.moves!.map(x => x.id).sort()).toEqual(['x', 'y']); expect(m.unlocks).toEqual(['special'])
  })
})
