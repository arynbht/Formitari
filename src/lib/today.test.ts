import { describe, expect, it } from 'vitest'
import type { AppState, Profile } from '../types'
import { exerciseDetail, planToday, type TodayInput } from './today'

const gym: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 4, sessionMinutes: 45, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'],
  support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'], dumbbells: [], exclusions: [], prefs: {},
  weekdays: [0, 1, 3, 4], startedOn: '2026-01-12',
}
const TODAY = '2026-02-10' // a Tuesday, a training day, not in a deload week
const state: AppState = { profile: gym, history: [], current: null, cursor: 0 }
const plan = (over: Partial<TodayInput> = {}) =>
  planToday({ state, profile: gym, today: TODAY, now: Date.parse(TODAY), stretchMinutes: 20, areas: [], circuitMinutes: 20, ...over })

describe('planToday', () => {
  it('builds a lifting day from the saved gear and session length', () => {
    const t = plan()
    expect(t).toMatchObject({ kind: 'lift', setup: 'home', minutes: 45, emphasis: 'none', dumbbellsHelp: false, circuit: null, stretches: [] })
    expect(t.workout.feasibility.status).toBe('ok')
    expect(t.workout.exercises.length).toBeGreaterThan(0)
    expect(t.workout.deload).toBe(false)
  })

  it('uses the choices made today, and forgets them the next day', () => {
    const picked: AppState = { ...state, todayMinutes: { date: TODAY, minutes: 30, setup: 'hotel', emphasis: 'arms' } }
    expect(plan({ state: picked })).toMatchObject({ minutes: 30, setup: 'hotel', emphasis: 'arms' })
    expect(plan({ state: picked, today: '2026-02-11' })).toMatchObject({ minutes: 45, setup: 'home', emphasis: 'none' })
  })

  it('opens a stretch day on stretches', () => {
    const t = plan({ today: '2026-02-11', profile: { ...gym, stretchDays: [2] } })
    expect(t).toMatchObject({ kind: 'mobility', stretchDay: true, circuit: null })
    expect(t.stretches.length).toBeGreaterThan(0)
  })

  it('builds a circuit of the chosen length', () => {
    const picked: AppState = { ...state, todayMinutes: { date: TODAY, minutes: 45, setup: 'home', kind: 'circuit' } }
    const t = plan({ state: picked, circuitMinutes: 10 })
    expect(t.kind).toBe('circuit')
    expect(t.circuit?.stations.length).toBeGreaterThan(0)
    expect(t.circuit!.seconds).toBeLessThan(plan({ state: picked, circuitMinutes: 30 }).circuit!.seconds)
    expect(t.stretches).toEqual([])
  })

  it('marks a deload week', () => {
    expect(plan({ profile: { ...gym, startedOn: '2026-01-05' } }).workout.deload).toBe(true)
  })

  it('offers the saved dumbbells when today is short of gear', () => {
    const t = plan({ state: { ...state, todayMinutes: { date: TODAY, minutes: 45, setup: 'bodyweight' } } })
    expect(t.workout.feasibility.status).not.toBe('ok')
    expect(t.dumbbellsHelp).toBe(true)
  })

  it('falls back to the saved gear when the dumbbells are gone', () => {
    const t = plan({
      state: { ...state, todayMinutes: { date: TODAY, minutes: 45, setup: 'dumbbells' } },
      profile: { ...gym, equipment: ['Bodyweight'], support: [] },
    })
    expect(t).toMatchObject({ setup: 'home', hasDumbbells: false, dumbbellsHelp: false })
    expect(t.workout.feasibility.status).not.toBe('ok')
  })

  it('gives a loaded barbell lift warm-up sets and plates, and a bodyweight one neither', () => {
    const [first] = plan().workout.exercises
    const detail = (exerciseId: string, weight: number) =>
      exerciseDetail({ ...first, exerciseId, role: 'lead', planned: [{ weight, reps: 5 }] }, [], gym)
    const squat = detail('back-squat', 100)
    expect(squat).toMatchObject({ barbell: true, best: null, note: null })
    expect(squat.ramp.length).toBeGreaterThan(0)
    expect(detail('push-up', 0)).toMatchObject({ barbell: false, ramp: [] })
  })
})

describe('planToday on the week the user built', () => {
  const custom: Profile = {
    ...gym, follow: 'custom',
    custom: {
      editedAt: 1,
      days: [
        { kind: 'rest' },
        { kind: 'workout', name: 'Push day', exercises: [{ exerciseId: 'barbell-bench-press', sets: 4, reps: 6 }] },
        { kind: 'stretch' },
        { kind: 'rest' }, { kind: 'rest' }, { kind: 'rest' }, { kind: 'rest' },
      ],
    },
  }
  const own = (over: Partial<TodayInput> = {}) => plan({ profile: custom, ...over })

  it('shows the weekday’s workout as chosen', () => {
    const t = own()
    expect(t).toMatchObject({ kind: 'lift', weekday: 1, rest: false, dumbbellsHelp: false, offer: null })
    expect(t.workout.day.name).toBe('Push day')
    expect(t.workout.custom).toBe(true)
    expect(t.workout.exercises.map(e => [e.exerciseId, e.planned.length, e.planned[0].reps])).toEqual([['barbell-bench-press', 4, 6]])
  })

  it('shows a stretch day and a rest day, whatever was picked for Auto', () => {
    const picked: AppState = { ...state, todayMinutes: { date: '2026-02-11', minutes: 90, setup: 'hotel', kind: 'circuit', emphasis: 'arms' } }
    const t = own({ state: picked, today: '2026-02-11', stretchMinutes: 45 })
    expect(t).toMatchObject({ kind: 'mobility', rest: false, setup: 'hotel', emphasis: 'none', circuit: null, stretchMinutes: 15 })
    expect(t.stretches.length).toBeGreaterThan(0)
    const rest = own({ today: '2026-02-09' })
    expect(rest).toMatchObject({ rest: true, stretches: [], circuit: null })
    expect(rest.workout.exercises).toEqual([])
  })

  it('shows another day when it is picked by hand', () => {
    const t = own({ today: '2026-02-09', weekday: 1 })
    expect(t).toMatchObject({ rest: false, weekday: 1 })
    expect(t.workout.day.name).toBe('Push day')
  })

  it('stays on Auto when Auto is followed, even with a week saved', () => {
    const t = plan({ profile: { ...custom, follow: 'auto' }, weekday: 2 })
    expect(t).toMatchObject({ kind: 'lift', rest: false, weekday: null })
    expect(t.workout.custom).toBeUndefined()
  })
})
