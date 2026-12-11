import { describe, expect, it, vi } from 'vitest'
import { BY_ID } from '../data/exercises'
import type { Profile, WorkoutRecord } from '../types'
import { generateWorkout } from './generator'
import { capabilities, effectiveProfile, sameKit } from './kit'

const mem = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) })

const TODAY = '2026-03-11'
const gym: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 4, sessionMinutes: 60, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'],
  support: ['Bench', 'Pull-up bar', 'Rack'], dumbbells: [6, 8, 12, 16, 20, 24, 30], exclusions: [], prefs: {},
  weekdays: [0, 1, 3, 4], startedOn: '2026-01-05',
}

describe('dumbbells-only setup', () => {
  it('keeps only the saved dumbbells, the saved supports and the owned loads', () => {
    const before = structuredClone(gym)
    const p = effectiveProfile(gym, 'dumbbells')
    expect(p.equipment).toEqual(['Dumbbell'])
    expect(p.support).toEqual(gym.support)
    expect(p.dumbbells).toEqual(gym.dumbbells)
    expect([...capabilities(p)].sort()).toEqual(['bench', 'dumbbell', 'pull-up bar', 'rack'])
    expect(gym).toEqual(before)
  })

  it('gives a profile without dumbbells no loaded kit at all', () => {
    const p = effectiveProfile({ ...gym, equipment: ['Barbell', 'Machine'] }, 'dumbbells')
    expect(p.equipment).toEqual([])
  })

  it('builds every day of the week from dumbbells and bodyweight only, at owned loads', () => {
    for (let seq = 0; seq < gym.daysPerWeek; seq++) {
      const g = generateWorkout({ profile: gym, history: [], seq, setup: 'dumbbells', minutes: 60, today: TODAY })
      expect(g.exercises.length).toBeGreaterThan(0)
      expect(g.exercises.some(e => BY_ID[e.exerciseId].equipment === 'Dumbbell')).toBe(true)
      for (const e of g.exercises) {
        const ex = BY_ID[e.exerciseId]
        expect(['Dumbbell', 'Bodyweight'], `${g.day.name}: ${ex.name}`).toContain(ex.equipment)
        if (ex.equipment === 'Dumbbell' && e.planned[0].weight > 0) expect(gym.dumbbells).toContain(e.planned[0].weight)
      }
    }
  })

  it('shares history with the saved gear, since the dumbbells are the same ones', () => {
    expect(sameKit('dumbbells', 'home')).toBe(true)
    expect(sameKit('home', 'dumbbells')).toBe(true)
    expect(sameKit('dumbbells', 'hotel')).toBe(false)
    expect(sameKit('hotel', 'home')).toBe(false)

    const first = generateWorkout({ profile: gym, history: [], seq: 0, setup: 'dumbbells', minutes: 60, today: '2026-03-09' })
    const rec: WorkoutRecord = {
      id: 'h1', date: '2026-03-09', slotSeq: 0, name: first.day.name, status: 'completed', setup: 'home', minutes: 60, deload: false, startedAt: 1, endedAt: 2,
      exercises: first.exercises.map(e => ({ ...e, performed: e.planned.map(s => ({ ...s, done: true })) })),
    }
    const next = generateWorkout({ profile: gym, history: [rec], seq: 0, setup: 'dumbbells', minutes: 60, today: TODAY })
    const again = next.exercises.filter(e => first.exercises.some(f => f.exerciseId === e.exerciseId))
    expect(again.length).toBeGreaterThan(0)
    for (const e of again) expect(e.basis, e.name).not.toBe('transfer')
  })
})

describe('today-only choices', () => {
  it('setToday stores the gear and the kind of session for today and never touches the saved profile', async () => {
    vi.resetModules(); mem.clear()
    const { actions, getState } = await import('./store')
    const { todayISO } = await import('./units')
    actions.saveProfile(gym)
    const saved = getState().profile
    actions.setToday(45, 'dumbbells')
    expect(getState().todayMinutes).toEqual({ date: todayISO(), minutes: 45, setup: 'dumbbells' })
    actions.setToday(45, 'dumbbells', 'mobility')
    expect(getState().todayMinutes).toEqual({ date: todayISO(), minutes: 45, setup: 'dumbbells', kind: 'mobility' })
    expect(getState().profile).toBe(saved)
    expect(getState().profile).toEqual(gym)
  })
})
