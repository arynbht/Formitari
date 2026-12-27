import { describe, expect, it } from 'vitest'
import type { Profile, Setup, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { paramsFor } from './goals'
import { prescribe } from './progression'

const TODAY = '2026-02-10'
const gym: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 4, sessionMinutes: 45, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Dumbbell', 'Bodyweight'], support: ['Bench', 'Rack'], dumbbells: [], exclusions: [], prefs: {},
  weekdays: [0, 1, 3, 4], startedOn: '2026-01-05',
}

interface Session {
  id?: string
  weight?: number
  /** reps of each set that was done; three sets were planned */
  reps: number[]
  /** one load per done set, when they differ */
  weights?: number[]
  date?: string
  setup?: Setup
  rir?: number
  feedback?: WorkoutRecord['feedback']
}

const session = ({ id = 'dumbbell-curl', weight = 12, reps, weights, date = '2026-02-08', setup = 'home', rir, feedback }: Session): WorkoutRecord => ({
  id: date, date, slotSeq: 0, name: 'Upper A', status: 'completed', setup, minutes: 45, deload: false, startedAt: 0, feedback,
  exercises: [{
    exerciseId: id, name: id, role: 'isolation', restSec: 60, basis: 'repeat', why: '',
    planned: Array.from({ length: 3 }, () => ({ weight, reps: 12 })),
    performed: reps.map((r, i) => ({ weight: weights?.[i] ?? weight, reps: r, done: true, rir })),
  }],
})

function next(history: WorkoutRecord[], { id = 'dumbbell-curl', deload = false, gentle = false } = {}) {
  const ex = BY_ID[id]
  const rp = paramsFor('Build Muscle', 'Intermediate', ex, 'isolation', 60)
  const { planned, basis, why } = prescribe(ex, 3, rp, { profile: gym, history, setup: 'home', today: TODAY, deload, gentle })
  expect(planned).toHaveLength(3)
  return { ...planned[0], basis, why }
}

describe('firstTime', () => {
  it('estimates a load from bodyweight and experience', () => {
    expect(next([])).toMatchObject({ basis: 'estimate', weight: 8, reps: 12 })
  })
  it('starts a gentle day lighter', () => {
    expect(next([], { gentle: true })).toMatchObject({ basis: 'estimate', weight: 6 })
  })
  it('starts a bodyweight move with no load', () => {
    expect(next([], { id: 'push-up' })).toMatchObject({ basis: 'first-time', weight: 0, why: 'First time: start with bodyweight and aim for the target reps.' })
  })
  it('asks for a hold on a timed move', () => {
    expect(next([], { id: 'plank' })).toMatchObject({ basis: 'first-time', weight: 0, reps: 32, why: 'Hold for as long as you can with good form.' })
  })
})

describe('transfer', () => {
  it('works from the same lift done with other kit', () => {
    expect(next([session({ weight: 20, reps: [10, 10, 10], setup: 'hotel' })]))
      .toMatchObject({ basis: 'transfer', weight: 20, reps: 12, why: 'Based on your hotel session of this lift on 2026-02-08.' })
  })
  it('works from a lift of the same family', () => {
    expect(next([session({ id: 'barbell-bench-press', weight: 80, reps: [8, 8, 8] })], { id: 'dumbbell-bench-press' }))
      .toMatchObject({ basis: 'transfer', weight: 26, reps: 12, why: 'Estimated from your Barbell Bench Press (same movement family). Adjust on your first set.' })
  })
})

describe('stalled', () => {
  it('steps down after two unfinished sessions at one load', () => {
    expect(next([session({ reps: [12] }), session({ reps: [12], date: '2026-02-04' })]))
      .toMatchObject({ basis: 'stalled', weight: 10, reps: 10 })
  })
  it('is not lightened again by a deload week or a long break', () => {
    expect(next([session({ reps: [12], date: '2025-10-04' }), session({ reps: [12], date: '2025-10-01' })], { deload: true }))
      .toMatchObject({ basis: 'stalled', weight: 10 })
  })
})

describe('repeat', () => {
  it('asks for the same again after one unfinished session', () => {
    expect(next([session({ reps: [12, 12] })]))
      .toMatchObject({ basis: 'repeat', weight: 12, reps: 12, why: 'You finished 2 of 3 sets last time. Repeat 12 kg × 12 and complete them all.' })
  })
})

describe('mixedLoad', () => {
  it('holds the lightest load until every set matches', () => {
    expect(next([session({ reps: [12, 11, 13], weights: [14, 12, 12] })]))
      .toMatchObject({ basis: 'mixed-load', weight: 12, reps: 11 })
  })
})

describe('rangeChanged', () => {
  it('re-sets the load when the reps are far outside the range', () => {
    expect(next([session({ reps: [25, 25, 25] })])).toMatchObject({ basis: 'transfer', weight: 16, reps: 11 })
  })
})

describe('easyJump', () => {
  it('raises the load early when the last set was easy', () => {
    expect(next([session({ reps: [13, 13, 13], rir: 4 })])).toMatchObject({ basis: 'easy-jump', weight: 14, reps: 10 })
  })
})

describe('moreReps', () => {
  it('adds a rep at the same load', () => {
    expect(next([session({ reps: [12, 11, 12] })]))
      .toMatchObject({ basis: 'rep-increase', weight: 12, reps: 12, why: 'Last time your lowest set was 11 at 12 kg. Aim for 12 on every set.' })
  })
  it('adds five seconds to a timed move', () => {
    expect(next([session({ id: 'plank', weight: 0, reps: [40, 40, 40] })], { id: 'plank' }))
      .toMatchObject({ basis: 'rep-increase', weight: 0, reps: 45 })
  })
})

describe('moreWeight', () => {
  it('raises the load at the top of the range', () => {
    expect(next([session({ reps: [15, 15, 15] })])).toMatchObject({ basis: 'load-increase', weight: 14, reps: 10 })
  })
  it('adds load to a bodyweight move', () => {
    expect(next([session({ id: 'push-up', weight: 0, reps: [15, 15, 15] })], { id: 'push-up' }))
      .toMatchObject({ basis: 'added-load', weight: 2.5, reps: 10 })
  })
  it('holds a timed move at the top of its range', () => {
    expect(next([session({ id: 'plank', weight: 0, reps: [60, 60, 60] })], { id: 'plank' }))
      .toMatchObject({ basis: 'hold', weight: 0, reps: 60 })
  })
})

describe('tooMuch', () => {
  it('steps down instead of progressing', () => {
    expect(next([session({ reps: [15, 15, 15], feedback: 'too-much' })])).toMatchObject({ basis: 'deload', weight: 10, reps: 10 })
  })
  it('is lightened again in a deload week', () => {
    expect(next([session({ weight: 20, reps: [15, 15, 15], feedback: 'too-much' })], { deload: true }))
      .toMatchObject({ basis: 'deload', weight: 16, reps: 10, why: 'Planned deload week: about 10% lighter at 16 kg so you come back stronger.' })
  })
})

describe('comeback', () => {
  it('comes back lighter after a long break, ahead of a deload week', () => {
    expect(next([session({ weight: 20, reps: [12, 12, 12], date: '2025-10-01' })], { deload: true }))
      .toMatchObject({ basis: 'comeback', weight: 16, reps: 10 })
  })
})

describe('plannedDeload', () => {
  it('takes about a tenth off in a deload week', () => {
    expect(next([session({ weight: 20, reps: [12, 12, 12] })], { deload: true })).toMatchObject({ basis: 'deload', weight: 18, reps: 10 })
  })
})
