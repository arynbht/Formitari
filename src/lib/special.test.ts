import { describe, expect, it } from 'vitest'
import type { Experience, Goal, Profile } from '../types'
import { generateWorkout } from './generator'
import { LOCKED, slotAt, slotsFor } from './plan'
import { noteWrong, programForCode, tooManyTries } from '../../api/_programs'

const gym: Profile = {
  name: 'T', goal: 'Lose Fat', experience: 'Beginner', daysPerWeek: 3, sessionMinutes: 45, unit: 'lb', bodyweightKg: 110,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'],
  support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'], dumbbells: [], exclusions: [], prefs: {},
  weekdays: [0, 2, 4], startedOn: '2026-01-05', split: 'special',
}
const KITS: Partial<Profile>[] = [{}, { equipment: ['Dumbbell', 'Bodyweight'], support: ['Bench'] }, { equipment: ['Bodyweight'], support: [] }]
const TODAY = '2026-02-10'
const FLOOR_STRETCHES = ['Child’s pose with reach', 'Kneeling hip flexor stretch', 'Figure-four glute stretch', 'Cat-cow']

describe('Special Circumstance program', () => {
  it('is its own locked split of two Foundation days', () => {
    expect(slotsFor({ daysPerWeek: 3, split: 'special' }).map(d => d.name)).toEqual(['Foundation A', 'Foundation B'])
    expect([0, 1, 2, 3].map(i => slotAt({ daysPerWeek: 3, split: 'special' }, i).name)).toEqual(['Foundation A', 'Foundation B', 'Foundation A', 'Foundation B'])
    expect(LOCKED.special).toBe('special')
  })

  it('only ever programs the hand-picked, joint-friendly exercises', () => {
    for (const kit of KITS) for (const experience of ['Beginner', 'Intermediate', 'Advanced'] as Experience[])
      for (const goal of ['Lose Fat', 'Build Muscle', 'General Fitness'] as Goal[]) for (const minutes of [30, 45, 60, 90]) for (const seq of [0, 1, 2, 3]) {
        const p = { ...gym, ...kit, experience, goal }
        const g = generateWorkout({ profile: p, history: [], seq, minutes, today: TODAY })
        const allowed = new Set(slotAt(p, seq).specs.flatMap(s => s.only ?? []))
        expect(g.exercises.length).toBeGreaterThan(0)
        for (const e of g.exercises) expect(allowed, `${e.exerciseId} on ${g.day.name}`).toContain(e.exerciseId)
      }
  })

  it('leads with a supported squat or hinge, not a barbell on the back', () => {
    const a = generateWorkout({ profile: gym, history: [], seq: 0, today: TODAY })
    const b = generateWorkout({ profile: gym, history: [], seq: 1, today: TODAY })
    expect(['dumbbell-squat-to-bench', 'goblet-squat', 'kettlebell-goblet-squat']).toContain(a.exercises[0].exerciseId)
    expect(['dumbbell-romanian-deadlift', 'smith-stiff-leg-deadlift', 'romanian-deadlift']).toContain(b.exercises[0].exerciseId)
  })

  it('ends every session of 30 minutes or more with easy cardio, whatever the goal, and no floor stretches', () => {
    for (const goal of ['Build Muscle', 'Get Stronger', 'Lose Fat'] as Goal[]) for (const [minutes, secs] of [[30, 600], [45, 900], [60, 1200]]) {
      const g = generateWorkout({ profile: { ...gym, goal }, history: [], seq: 0, minutes, today: TODAY })
      expect(g.extras[0]).toMatchObject({ name: 'Easy cardio', kind: 'finisher', seconds: secs })
      for (const x of g.extras) expect(FLOOR_STRETCHES).not.toContain(x.name)
    }
  })

  it('leaves the other splits as they were', () => {
    const g = generateWorkout({ profile: { ...gym, goal: 'Build Muscle', split: 'full-body' }, history: [], seq: 0, minutes: 60, today: TODAY })
    expect(g.extras.some(x => x.name === 'Easy cardio')).toBe(false)
    expect(g.extras.some(x => ['Standing quad stretch', 'Seated figure-four stretch', 'Seated side reach'].includes(x.name))).toBe(false)
  })
})

describe('program codes (server)', () => {
  it('workout123 unlocks the Special Circumstance program, ignoring case and spaces', () => {
    expect(programForCode('workout123')).toBe('special')
    expect(programForCode('  WorkOut123 ')).toBe('special')
  })
  it('anything else unlocks nothing', () => {
    for (const c of ['', 'workout12', 'workout1234', 'special', 'd8cf94b5683a7595f7cd142194272575056a7736602e35677a90d3cd47dbb99f']) expect(programForCode(c)).toBeNull()
  })
  it('stops guessing after 10 wrong codes for 15 minutes', () => {
    const t = 1_000_000
    for (let i = 0; i < 9; i++) noteWrong('u1', t)
    expect(tooManyTries('u1', t)).toBe(false)
    noteWrong('u1', t)
    expect(tooManyTries('u1', t + 60_000)).toBe(true)
    expect(tooManyTries('u2', t)).toBe(false)
    expect(tooManyTries('u1', t + 15 * 60_000 + 1)).toBe(false)
  })
})
