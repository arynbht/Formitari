import { describe, expect, it } from 'vitest'
import type { WorkoutExercise } from '../types'
import { laterSets, positionOf, progressOf, restAfter, setInHand } from './session'
import { SWITCH_SEC } from './supersets'

/** An exercise whose sets are done ('x') or not ('.'), in order. */
const ex = (sets: string, more: Partial<WorkoutExercise> = {}): WorkoutExercise => ({
  exerciseId: 'e', name: 'E', role: 'compound', restSec: 120, basis: 'repeat', why: '', planned: [],
  performed: [...sets].map((c, i) => ({ weight: 10, reps: i + 1, done: c === 'x' })), ...more,
})

describe('setInHand', () => {
  it('is the first undone set of the first exercise that has one and is not skipped', () => {
    expect(setInHand([ex('xx'), ex('..', { skipped: true }), ex('x..')])).toEqual({ first: 2, exercise: 2, set: 1 })
  })

  it('is nothing once every set is done or skipped', () => {
    expect(setInHand([ex('xx'), ex('..', { skipped: true })])).toEqual({ first: -1, exercise: -1, set: -1 })
  })

  it('takes turns inside a superset: A1, B1, A2, B2', () => {
    const at = (a: string, b: string) => setInHand([ex(a, { pair: 1 }), ex(b, { pair: 1 })])
    expect(at('..', '..')).toEqual({ first: 0, exercise: 0, set: 0 })
    expect(at('x.', '..')).toEqual({ first: 0, exercise: 1, set: 0 })
    expect(at('x.', 'x.')).toEqual({ first: 0, exercise: 0, set: 1 })
    expect(at('xx', 'x.')).toEqual({ first: 1, exercise: 1, set: 1 })
  })

  it('stays with one side of a superset when the other is skipped', () => {
    expect(setInHand([ex('x.', { pair: 1 }), ex('..', { pair: 1, skipped: true })])).toEqual({ first: 0, exercise: 0, set: 1 })
  })
})

describe('progressOf', () => {
  it('counts sets, leaving skipped exercises out', () => {
    expect(progressOf([ex('x..'), ex('xx', { skipped: true }), ex('x')])).toEqual({ done: 2, total: 4, percent: 50 })
  })

  it('is zero when there is nothing to do', () => {
    expect(progressOf([ex('..', { skipped: true })])).toEqual({ done: 0, total: 0, percent: 0 })
  })
})

describe('what comes next', () => {
  it('numbers the exercise in hand among those not skipped', () => {
    const list = [ex('x'), ex('.', { skipped: true }), ex('x..')]
    expect(positionOf(list, setInHand(list))).toEqual({ exercise: 2, exercises: 2, set: 2, sets: 3 })
  })

  it('has no position when nothing is in hand', () => {
    const list = [ex('x')]
    expect(positionOf(list, setInHand(list))).toBeNull()
  })

  it('lists the undone sets after the one in hand', () => {
    expect(laterSets(ex('x.x..'), 1).map(s => s.reps)).toEqual([4, 5])
  })

  it('rests the exercise’s own time, or a short switch before the superset partner', () => {
    const list = [ex('..', { pair: 1, restSec: 60 }), ex('..', { pair: 1, restSec: 90 }), ex('..')]
    expect([0, 1, 2].map(i => restAfter(list, i))).toEqual([SWITCH_SEC, 90, 120])
  })
})
