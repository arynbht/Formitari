import { describe, expect, it, vi } from 'vitest'
import type { Profile, WorkoutRecord } from '../types'
import { generateCircuit } from './circuit'
import { weeklyReview } from './review'
import { weekStrip } from './schedule'
import { weekStreak } from './stats'
import { actions, getState } from './store'
import { todayISO } from './units'

const mem = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) })

// Lifts Mon, Tue, Thu, Fri; 2026-01-19 is a Monday.
const profile: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 4, sessionMinutes: 45, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'], support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'],
  dumbbells: [], exclusions: [], prefs: {}, weekdays: [0, 1, 3, 4], startedOn: '2026-01-05',
}
const rec = (date: string, kind?: WorkoutRecord['kind']): WorkoutRecord => ({
  id: `${date}-${kind ?? 'lift'}`, kind, date, slotSeq: 0, name: kind ?? 'Upper A', status: 'completed', setup: 'home', minutes: 45, deload: false,
  startedAt: Date.parse(`${date}T10:00:00`), exercises: [],
})

describe('a stretch or circuit on a lifting day', () => {
  it('leaves that lift still to do on the week strip', () => {
    const today = '2026-01-20'
    const cell = weekStrip(profile, { history: [rec(today, 'mobility'), rec(today, 'circuit')], cursor: 1 }, today)[1]
    expect(cell).toMatchObject({ state: 'today', name: 'Lower A', stretched: true, circuit: true })
  })

  it('does not move the plan on when it is saved', () => {
    actions.saveProfile(profile)
    const { cursor } = getState()
    actions.startStretch([{ id: 'breathe', name: 'Slow breathing', kind: 'mobility', seconds: 60, cue: '', done: true }], 10, 'home')
    expect(actions.finishStretch()).toBe(true)
    actions.startCircuit(generateCircuit({ profile, setup: 'home', minutes: 20, history: [], today: todayISO() }), 20, 'home')
    actions.toggleExtra(0)
    expect(actions.finishCircuit()).toBe(true)
    expect(getState().history.map(r => r.kind)).toEqual(['circuit', 'mobility'])
    expect(getState().cursor).toBe(cursor)
  })
})

describe('the weekly review and the streak', () => {
  const today = '2026-01-23'
  // Two lifts, two stretches and a circuit this week; a lift and a stretch on the Sunday before it.
  const history = [
    rec('2026-01-22', 'mobility'), rec('2026-01-21', 'circuit'), rec('2026-01-20'), rec('2026-01-19', 'mobility'), rec('2026-01-19', 'lift'),
    rec('2026-01-18'), rec('2026-01-18', 'mobility'),
  ]

  it('count the same lifting sessions, from Monday', () => {
    expect(weeklyReview(history, today).sessions).toBe(2)
    // A week counts at 3 lifts: the stretches and the circuit don't make up the third.
    expect(weekStreak(history, 4, today)).toBe(0)
    const third = [rec(today), ...history]
    expect(weeklyReview(third, today).sessions).toBe(3)
    expect(weekStreak(third, 4, today)).toBe(1)
  })

  it('count stretch sessions on their own', () => {
    expect(weeklyReview(history, today).stretches).toBe(2)
  })
})
