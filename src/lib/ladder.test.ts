import { describe, expect, it } from 'vitest'
import type { Profile, WorkoutExercise, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { generateWorkout, rankedReplacements, type Generated } from './generator'
import { paramsFor } from './goals'
import { capabilities } from './kit'
import { ladderOf, ladderStep } from './ladder'
import { prescribe } from './progression'

/** No gear at all: the push day leads with Incline Push-Up (a stable slot) at 4 × 4–6. */
const BW: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 3, sessionMinutes: 45, unit: 'kg', bodyweightKg: 80,
  equipment: [], support: [], dumbbells: [], exclusions: [], prefs: {}, weekdays: [0, 2, 4], startedOn: '2026-01-26',
}
/** Dumbbells and a pull-up bar: the pull day has Pull-Up as a compound. */
const DB: Profile = { ...BW, equipment: ['Dumbbell'], support: ['Pull-up bar'] }
const DATES = ['2026-02-02', '2026-02-04', '2026-02-06', '2026-02-09', '2026-02-11', '2026-02-13']
const PUSH = [0, 3, 6, 9, 12, 15], PULL = [1, 4, 7, 10, 13, 16]

const gen = (p: Profile, history: WorkoutRecord[], seq: number, today: string) =>
  generateWorkout({ profile: p, history, seq, today, setup: 'home' })
const rungs = (id: string) => ladderOf(BY_ID[id]).map(e => e.id)
const PUSHUPS = rungs('push-up'), PULLUPS = rungs('pull-up')
const on = (g: Generated, ids: string[]) => {
  const e = g.exercises.find(x => ids.includes(x.exerciseId))
  if (!e) throw new Error(`${g.day.name}: no exercise from ${ids.join(', ')} in ${g.exercises.map(x => x.exerciseId).join(', ')}`)
  return e
}
const range = (p: Profile, e: WorkoutExercise) => paramsFor(p.goal, p.experience, BY_ID[e.exerciseId], e.role, 45).range

/** Log a generated session as done: every planned set, at the planned reps unless `reps` says otherwise. */
function log(p: Profile, g: Generated, date: string, reps: (e: WorkoutExercise, r: [number, number]) => number | undefined, feedback?: WorkoutRecord['feedback']): WorkoutRecord {
  return {
    id: date, date, slotSeq: 0, name: g.day.name, status: 'completed', setup: 'home', minutes: 45, deload: false, startedAt: 0, feedback,
    exercises: g.exercises.map(e => ({ ...e, performed: e.planned.map(s => ({ ...s, reps: reps(e, range(p, e)) ?? s.reps, done: true })) })),
  }
}
const top = (ids: string[]) => (e: WorkoutExercise, r: [number, number]) => (ids.includes(e.exerciseId) ? r[1] : undefined)
const under = (ids: string[]) => (e: WorkoutExercise, r: [number, number]) => (ids.includes(e.exerciseId) ? r[0] - 2 : undefined)

/** Two push days with every Incline Push-Up set at the top of the range, then the third. */
function climb() {
  let h: WorkoutRecord[] = []
  const s0 = gen(BW, h, PUSH[0], DATES[0])
  h = [log(BW, s0, DATES[0], top(PUSHUPS)), ...h]
  const s1 = gen(BW, h, PUSH[1], DATES[1])
  h = [log(BW, s1, DATES[1], top(PUSHUPS)), ...h]
  const s2 = gen(BW, h, PUSH[2], DATES[2])
  return { s0, s1, s2, h }
}

describe('the ladders read from the catalog (T-0044)', () => {
  it('orders each ladder by famRatio over bodyweight steps only, with grip variants and load-ratio rows left off', () => {
    expect(PUSHUPS).toEqual(['wall-push-up', 'knee-push-up', 'incline-push-up', 'push-up', 'decline-push-up', 'archer-push-up', 'pseudo-planche-push-up'])
    expect(PULLUPS).toEqual(['scapular-pull-up', 'chin-up-negative', 'pull-up-negative', 'pull-up'])
    expect(rungs('pistol-squat')).toEqual(['skater-squat', 'box-pistol-squat', 'shrimp-squat', 'pistol-squat'])
    expect(rungs('nordic-curl')).toEqual(['hamstring-walkout', 'sliding-leg-curl', 'single-leg-sliding-leg-curl', 'nordic-curl'])
    for (const id of ['chin-up', 'v-bar-pull-up', 'push-up-wide', 'plank', 'dumbbell-bench-press']) expect(rungs(id), id).toEqual([])
  })
})

describe('moving up and down a bodyweight ladder (T-0044)', () => {
  it('A1: two top-of-range sessions of Incline Push-Up move the next session to Push-Up, and say why', () => {
    const { s0, s1, s2 } = climb()
    const first = on(s0, PUSHUPS), second = on(s1, PUSHUPS), next = on(s2, PUSHUPS)
    expect(first.exerciseId).toBe('incline-push-up')
    expect(first.role).toBe('lead')
    // one session at the top is not enough: hold the reps, and no added load while a harder step is open
    expect(second.exerciseId).toBe('incline-push-up')
    expect(second.basis).toBe('hold')
    expect(second.planned.every(s => s.weight === 0)).toBe(true)
    expect(second.why).toBe('Every set hit 6. Do it again and you move up to Push-Up next time.')
    expect(next.exerciseId).toBe('push-up')
    expect(next.basis).toBe('ladder-up')
    expect(next.why).toBe(`You hit ${second.planned.length} × 6 twice. Next step: Push-Up.`)
  })

  it('A2: two sessions under the range on a step move the next session one step down', () => {
    let { s2, h } = climb()
    h = [log(BW, s2, DATES[2], under(PUSHUPS)), ...h]
    const s3 = gen(BW, h, PUSH[3], DATES[3])
    expect(on(s3, PUSHUPS).exerciseId).toBe('push-up')
    h = [log(BW, s3, DATES[3], under(PUSHUPS)), ...h]
    const s4 = gen(BW, h, PUSH[4], DATES[4])
    const back = on(s4, PUSHUPS)
    expect(back.exerciseId).toBe('incline-push-up')
    expect(back.basis).toBe('ladder-down')
    expect(back.why).toBe('Two sessions with every set under 4 reps. Back a step: Incline Push-Up.')
  })

  it('A3: the first session on a new step plans bodyweight reps at the bottom of its range, up or down', () => {
    const { s2, h } = climb()
    const up = on(s2, PUSHUPS)
    expect(up.planned.length).toBeGreaterThan(0)
    expect(up.planned.every(s => s.weight === 0 && s.reps === range(BW, up)[0])).toBe(true)
    // a plain first session of Push-Up would start two reps above the bottom
    expect(prescribe(BY_ID['push-up'], 3, paramsFor(BW.goal, BW.experience, BY_ID['push-up'], 'lead', 45), { profile: BW, history: [], setup: 'home', today: DATES[2], deload: false }).planned[0].reps).toBe(range(BW, up)[0] + 2)

    let hist = [log(BW, s2, DATES[2], under(PUSHUPS)), ...h]
    hist = [log(BW, gen(BW, hist, PUSH[3], DATES[3]), DATES[3], under(PUSHUPS)), ...hist]
    const down = on(gen(BW, hist, PUSH[4], DATES[4]), PUSHUPS)
    expect(down.basis).toBe('ladder-down')
    expect(down.planned.every(s => s.weight === 0 && s.reps === range(BW, down)[0])).toBe(true)
  })

  it('A4: a stable (main) slot keeps the new step for the rest of its 4-session block', () => {
    let { s2, h } = climb()
    h = [log(BW, s2, DATES[2], () => undefined), ...h]
    // the fourth push day is still in block 0, where the slot's own pick is Incline Push-Up
    expect(h.filter(r => r.name === s2.day.name).length).toBe(3)
    expect(on(gen(BW, [], PUSH[3], DATES[3]), PUSHUPS).exerciseId).toBe('incline-push-up')
    const s3 = gen(BW, h, PUSH[3], DATES[3])
    const kept = on(s3, PUSHUPS)
    expect(kept.exerciseId).toBe('push-up')
    expect(kept.role).toBe('lead')
    expect(['ladder-up', 'ladder-down']).not.toContain(kept.basis)
    // and the next block starts where the user is, not back on the step they outgrew
    h = [log(BW, s3, DATES[3], () => undefined), ...h]
    expect(on(gen(BW, h, PUSH[4], DATES[4]), PUSHUPS).exerciseId).toBe('push-up')
  })

  it('A5: with dumbbells owned, the top step gets added load', () => {
    let h: WorkoutRecord[] = []
    for (const i of [0, 1]) h = [log(DB, gen(DB, h, PULL[i], DATES[i]), DATES[i], top(['pull-up'])), ...h]
    const pu = on(gen(DB, h, PULL[2], DATES[2]), PULLUPS)
    expect(pu.exerciseId).toBe('pull-up')
    expect(pu.basis).toBe('added-load')
    expect(pu.planned[0].weight).toBeGreaterThan(0)
  })

  it('A5: with dumbbells owned, a step below the top climbs the ladder first', () => {
    // two pull days where the user swapped Pull-Up for Pull-Up Negative and hit the top of its range
    const negative = (g: Generated, date: string) => {
      const swapped: Generated = { ...g, exercises: g.exercises.map(e => e.exerciseId === 'pull-up' ? { ...e, exerciseId: 'pull-up-negative', name: 'Pull-Up Negative' } : e) }
      return log(DB, swapped, date, top(['pull-up-negative']))
    }
    let h: WorkoutRecord[] = [negative(gen(DB, [], PULL[0], DATES[0]), DATES[0])]
    // one session at the top: the user stays on the negative they chose (it isn't re-scored), at bodyweight
    const stay = on(gen(DB, h, PULL[1], DATES[1]), PULLUPS)
    expect(stay.exerciseId).toBe('pull-up-negative')
    expect(stay.basis).toBe('hold')
    h = [negative(gen(DB, h, PULL[1], DATES[1]), DATES[1]), ...h]
    const up = on(gen(DB, h, PULL[2], DATES[2]), PULLUPS)
    expect(up.exerciseId).toBe('pull-up')
    expect(up.basis).toBe('ladder-up')
    expect(up.why).toMatch(/^You hit \d × 6 twice\. Next step: Pull-Up\.$/)
    expect(up.planned.every(s => s.weight === 0)).toBe(true)

    // a `more` on the current step keeps the user there and adds load instead
    const fond: Profile = { ...DB, prefs: { 'pull-up-negative': 'more' } }
    const kept = on(gen(fond, h, PULL[2], DATES[2]), PULLUPS)
    expect(kept.exerciseId).toBe('pull-up-negative')
    expect(kept.basis).toBe('added-load')
  })
})

describe('which step comes next (T-0044)', () => {
  const hist = (id: string, reps: number, dates = [DATES[1], DATES[0]], feedback?: WorkoutRecord['feedback']): WorkoutRecord[] => dates.map(date => ({
    id: date, date, slotSeq: 0, name: 'Push', status: 'completed', setup: 'home', minutes: 45, deload: false, startedAt: 0, feedback,
    exercises: [{ exerciseId: id, name: id, role: 'lead', restSec: 120, basis: 'repeat', why: '', planned: [{ weight: 0, reps }, { weight: 0, reps }, { weight: 0, reps }], performed: [0, 1, 2].map(() => ({ weight: 0, reps, done: true })) }],
  }))
  const step = (p: Profile, h: WorkoutRecord[], today = DATES[2], deload = false) =>
    ladderStep(BY_ID['incline-push-up'], { profile: p, caps: capabilities(p), history: h, today, deload })

  it('skips a step the kit rules out or the user marked less', () => {
    // from Push-Up with no bench: Decline Push-Up is out, so the next step is Archer Push-Up
    expect(step(BW, hist('push-up', 6)).ex.id).toBe('archer-push-up')
    expect(step({ ...BW, prefs: { 'push-up': 'less' } }, hist('incline-push-up', 6)).ex.id).toBe('archer-push-up')
    expect(step({ ...BW, support: ['Bench'], exclusions: ['push-up'] }, hist('incline-push-up', 6)).ex.id).toBe('decline-push-up')
  })

  it('holds the step up back in a deload week, after a "too much" session or a long break', () => {
    expect(step(BW, hist('incline-push-up', 6)).move?.dir).toBe('up')
    expect(step(BW, hist('incline-push-up', 6), DATES[2], true).move).toBeUndefined()
    expect(step(BW, hist('incline-push-up', 6, undefined, 'too-much')).move).toBeUndefined()
    expect(step(BW, hist('incline-push-up', 6), '2026-03-01').move).toBeUndefined()
  })

  it('needs both sessions on the same step: one session on each side of a move does not count', () => {
    const mixed = [...hist('incline-push-up', 6, [DATES[1]]), ...hist('push-up', 6, [DATES[0]])]
    expect(step(BW, mixed)).toEqual({ ex: BY_ID['incline-push-up'] })
  })

  it('a step the user can no longer do today leaves the pick as it is', () => {
    expect(step(BW, hist('decline-push-up', 6)).ex.id).toBe('incline-push-up')
  })

  it('gentle days keep added load on their curated steps', () => {
    const ex = BY_ID['incline-push-up']
    const rp = paramsFor(BW.goal, BW.experience, ex, 'lead', 45)
    const ctx = { profile: BW, history: hist('incline-push-up', rp.range[1]), setup: 'home' as const, today: DATES[2], deload: false }
    expect(prescribe(ex, 3, rp, ctx).basis).toBe('hold')
    expect(prescribe(ex, 3, rp, { ...ctx, gentle: true }).basis).toBe('added-load')
  })

  it('a Beginner on kettlebells who keeps missing on Nordic curls steps down to the single-leg sliding curl', () => {
    const KB: Profile = { ...BW, experience: 'Beginner', equipment: ['Kettlebell'] }
    const LEGS = [2, 5, 8]
    let h: WorkoutRecord[] = []
    for (const i of [0, 1]) {
      const g = gen(KB, h, LEGS[i], DATES[i])
      expect(on(g, ['nordic-curl']).exerciseId).toBe('nordic-curl')
      h = [log(KB, g, DATES[i], under(['nordic-curl'])), ...h]
    }
    const down = on(gen(KB, h, LEGS[2], DATES[2]), rungs('nordic-curl'))
    expect(down.exerciseId).toBe('single-leg-sliding-leg-curl')
    expect(down.basis).toBe('ladder-down')
  })
})

describe('swapping back after a step (T-0044, A6)', () => {
  it('puts the step the user came from first in the swap list', () => {
    const { s2 } = climb()
    const next = on(s2, PUSHUPS)
    expect(rankedReplacements(next, s2.exercises, BW, 'home')[0].id).toBe('incline-push-up')
  })
})
