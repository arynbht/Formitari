import { describe, expect, it } from 'vitest'
import type { Exercise, Goal, Profile, WorkoutExercise, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { generateWorkout, isDeloadWeek, rankedReplacements, type Generated } from './generator'
import { paramsFor } from './goals'
import { capabilities } from './kit'
import { ladderOf, ladderStep, type LadderCtx } from './ladder'
import { prescribeStep } from './progression'
import { addDays } from './units'

/** No gear at all: the push day leads with Incline Push-Up (a stable slot) at 4 × 4–6. */
const BW: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 3, sessionMinutes: 45, unit: 'kg', bodyweightKg: 80,
  equipment: [], support: [], dumbbells: [], exclusions: [], prefs: {}, weekdays: [0, 2, 4], startedOn: '2026-01-26',
}
/** Dumbbells, no bench, the floor press left out: the push day leads with Incline Push-Up. */
const DB: Profile = { ...BW, equipment: ['Dumbbell'], exclusions: ['dumbbell-floor-press'] }
const GYM: Partial<Profile> = { equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell'], support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'] }
const DATES = ['2026-02-02', '2026-02-04', '2026-02-06', '2026-02-09', '2026-02-11', '2026-02-13']
const PUSH = [0, 3, 6, 9, 12, 15]
const WEEKDAYS: Record<number, number[]> = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] }

const gen = (p: Profile, history: WorkoutRecord[], seq: number, today: string) =>
  generateWorkout({ profile: p, history, seq, today, setup: 'home' })
const rungs = (id: string) => ladderOf(BY_ID[id]).map(e => e.id)
const PUSHUPS = rungs('push-up')
const on = (g: Generated, ids: string[]) => {
  const e = g.exercises.find(x => ids.includes(x.exerciseId))
  if (!e) throw new Error(`${g.day.name}: no exercise from ${ids.join(', ')} in ${g.exercises.map(x => x.exerciseId).join(', ')}`)
  return e
}
const range = (p: Profile, e: WorkoutExercise) => paramsFor(p.goal, p.experience, BY_ID[e.exerciseId], e.role, p.sessionMinutes).range
/** T-0043's bodyweight rows that the picker hides from a loaded kit (the -60 in score()). */
const hiddenFromGym = (e: Exercise) => e.equipment === 'Bodyweight' && e.level !== undefined && e.id !== 'nordic-curl' && e.muscle !== 'Core'

type Reps = (e: WorkoutExercise, r: [number, number]) => number | undefined
/** Log a generated session as done: every planned set, at the planned reps unless `reps` says otherwise. */
function log(p: Profile, g: Generated, date: string, reps: Reps): WorkoutRecord {
  return {
    id: date, date, slotSeq: 0, name: g.day.name, status: 'completed', setup: 'home', minutes: p.sessionMinutes, deload: g.deload, startedAt: 0,
    exercises: g.exercises.map(e => ({ ...e, performed: e.planned.map(s => ({ ...s, reps: reps(e, range(p, e)) ?? s.reps, done: true })) })),
  }
}
const asPlanned: Reps = () => undefined
const top = (ids: string[]): Reps => (e, r) => (ids.includes(e.exerciseId) ? r[1] : undefined)
const under = (ids: string[]): Reps => (e, r) => (ids.includes(e.exerciseId) ? r[0] - 2 : undefined)
const allBW = (how: 'top' | 'under'): Reps => (e, r) => (BY_ID[e.exerciseId].equipment !== 'Bodyweight' ? undefined : how === 'top' ? r[1] : Math.max(1, r[0] - 2))

/** Two push days with every Incline Push-Up set at the top of the range, then the third. */
function climb(p = BW) {
  let h: WorkoutRecord[] = []
  const s0 = gen(p, h, PUSH[0], DATES[0])
  h = [log(p, s0, DATES[0], top(PUSHUPS)), ...h]
  const s1 = gen(p, h, PUSH[1], DATES[1])
  h = [log(p, s1, DATES[1], top(PUSHUPS)), ...h]
  const s2 = gen(p, h, PUSH[2], DATES[2])
  return { s0, s1, s2, h }
}

/** `n` sessions in a row on the profile's own week, each logged with `reps`. */
function rollout(p: Profile, n: number, reps: Reps) {
  const dates: string[] = []
  for (let w = 0; dates.length < n; w++) for (const d of WEEKDAYS[p.daysPerWeek]) if (dates.length < n) dates.push(addDays(p.startedOn, w * 7 + d))
  let h: WorkoutRecord[] = []
  const out: { g: Generated; date: string }[] = []
  for (let i = 0; i < n; i++) {
    const g = gen(p, h, i, dates[i])
    out.push({ g, date: dates[i] })
    h = [log(p, g, dates[i], reps), ...h]
  }
  return out
}

describe('the ladders read from the catalog (T-0044)', () => {
  it('orders each ladder by famRatio over bodyweight steps only, with grip variants and load-ratio rows left off', () => {
    expect(PUSHUPS).toEqual(['wall-push-up', 'incline-push-up', 'knee-push-up', 'push-up', 'decline-push-up', 'archer-push-up', 'pseudo-planche-push-up'])
    expect(rungs('pull-up')).toEqual(['scapular-pull-up', 'chin-up-negative', 'pull-up-negative', 'pull-up'])
    expect(rungs('pistol-squat')).toEqual(['skater-squat', 'box-pistol-squat', 'shrimp-squat', 'pistol-squat'])
    expect(rungs('nordic-curl')).toEqual(['hamstring-walkout', 'sliding-leg-curl', 'single-leg-sliding-leg-curl', 'nordic-curl'])
    for (const id of ['chin-up', 'v-bar-pull-up', 'push-up-wide', 'plank', 'dumbbell-bench-press']) expect(rungs(id), id).toEqual([])
  })
})

describe('moving up and down a bodyweight ladder (T-0044)', () => {
  it('A1: two top-of-range sessions of Incline Push-Up move the next session to Knee Push-Up, and say why', () => {
    const { s0, s1, s2 } = climb()
    const first = on(s0, PUSHUPS), second = on(s1, PUSHUPS), next = on(s2, PUSHUPS)
    expect(first.exerciseId).toBe('incline-push-up')
    expect(first.role).toBe('lead')
    // one session at the top is not enough: hold the reps at bodyweight, and say which day moves the user up
    expect(second.exerciseId).toBe('incline-push-up')
    expect(second.basis).toBe('hold')
    expect(second.planned.every(s => s.weight === 0)).toBe(true)
    expect(second.why).toBe('Every set hit 6. Hit 6 again on your next Push day and you move up to Knee Push-Up.')
    expect(next.exerciseId).toBe('knee-push-up')
    expect(next.basis).toBe('ladder-up')
    expect(first.planned.length).toBe(second.planned.length)
    expect(next.why).toBe(`You hit ${second.planned.length} × 6 twice. Next step: Knee Push-Up.`)
  })

  it('A2: two sessions under the range on a step move the next session one step down', () => {
    let { s2, h } = climb()
    h = [log(BW, s2, DATES[2], under(PUSHUPS)), ...h]
    const s3 = gen(BW, h, PUSH[3], DATES[3])
    expect(on(s3, PUSHUPS).exerciseId).toBe('knee-push-up')
    h = [log(BW, s3, DATES[3], under(PUSHUPS)), ...h]
    const back = on(gen(BW, h, PUSH[4], DATES[4]), PUSHUPS)
    expect(back.exerciseId).toBe('incline-push-up')
    expect(back.basis).toBe('ladder-down')
    expect(back.why).toBe('Two sessions with every set under 4 reps. Back a step: Incline Push-Up.')
  })

  it('A3: the first session on a new step plans bodyweight reps at the bottom of its range, up or down', () => {
    const { s2, h } = climb()
    const up = on(s2, PUSHUPS)
    expect(up.planned.length).toBeGreaterThan(0)
    expect(up.planned.every(s => s.weight === 0 && s.reps === range(BW, up)[0])).toBe(true)

    let hist = [log(BW, s2, DATES[2], under(PUSHUPS)), ...h]
    hist = [log(BW, gen(BW, hist, PUSH[3], DATES[3]), DATES[3], under(PUSHUPS)), ...hist]
    const down = on(gen(BW, hist, PUSH[4], DATES[4]), PUSHUPS)
    expect(down.basis).toBe('ladder-down')
    expect(down.planned.every(s => s.weight === 0 && s.reps === range(BW, down)[0])).toBe(true)
  })

  it('A4: a stable (main) slot keeps the new step for the rest of its 4-session block', () => {
    let { s2, h } = climb()
    h = [log(BW, s2, DATES[2], asPlanned), ...h]
    // the fourth push day is still in block 0, where the slot's own pick is Incline Push-Up
    expect(h.filter(r => r.name === s2.day.name).length).toBe(3)
    expect(on(gen(BW, [], PUSH[3], DATES[3]), PUSHUPS).exerciseId).toBe('incline-push-up')
    const s3 = gen(BW, h, PUSH[3], DATES[3])
    const kept = on(s3, PUSHUPS)
    expect(kept.exerciseId).toBe('knee-push-up')
    expect(kept.role).toBe('lead')
    expect(['ladder-up', 'ladder-down']).not.toContain(kept.basis)
    // and the next block starts where the user is, not back on the step they outgrew
    h = [log(BW, s3, DATES[3], asPlanned), ...h]
    expect(on(gen(BW, h, PUSH[4], DATES[4]), PUSHUPS).exerciseId).toBe('knee-push-up')
  })

  it('A5: with dumbbells owned, a step below the top climbs the ladder first, and the top step gets added load', () => {
    const { s0, s1, s2 } = climb(DB)
    expect(on(s0, PUSHUPS).exerciseId).toBe('incline-push-up')
    expect(on(s1, PUSHUPS).basis).toBe('hold')
    const up = on(s2, PUSHUPS)
    expect(up.exerciseId).toBe('push-up')
    expect(up.basis).toBe('ladder-up')
    // Push-Up is the top for a loaded kit: Decline needs a bench, and Archer is a T-0043 row the picker hides from loaded kits
    let h = climb(DB).h
    h = [log(DB, s2, DATES[2], top(PUSHUPS)), ...h]
    const s3 = gen(DB, h, PUSH[3], DATES[3])
    expect(on(s3, PUSHUPS).exerciseId).toBe('push-up')
    h = [log(DB, s3, DATES[3], top(PUSHUPS)), ...h]
    const loaded = on(gen(DB, h, PUSH[4], DATES[4]), PUSHUPS)
    expect(loaded.exerciseId).toBe('push-up')
    expect(loaded.basis).toBe('added-load')
    expect(loaded.planned[0].weight).toBeGreaterThan(0)
  })

  it('A5: a `more` on the current step keeps the user there and adds load instead', () => {
    const fond: Profile = { ...DB, prefs: { 'incline-push-up': 'more' } }
    const { s2 } = climb(fond)
    const kept = on(s2, PUSHUPS)
    expect(kept.exerciseId).toBe('incline-push-up')
    expect(kept.basis).toBe('added-load')
  })
})

describe('which step comes next (T-0044)', () => {
  const hist = (id: string, sessions: [number, number][], feedback?: WorkoutRecord['feedback']): WorkoutRecord[] =>
    sessions.map(([sets, reps], i) => {
      const date = DATES[sessions.length - 1 - i]
      return {
        id: date, date, slotSeq: 0, name: 'Push', status: 'completed', setup: 'home', minutes: 45, deload: false, startedAt: 0, feedback: i === 0 ? feedback : undefined,
        exercises: [{ exerciseId: id, name: id, role: 'lead', restSec: 120, basis: 'repeat', why: '',
          planned: Array.from({ length: sets }, () => ({ weight: 0, reps })), performed: Array.from({ length: sets }, () => ({ weight: 0, reps, done: true })) }],
      }
    })
  const ctx = (p: Profile, h: WorkoutRecord[], more: Partial<LadderCtx> = {}): LadderCtx =>
    ({ profile: p, caps: capabilities(p), history: h, today: DATES[2], deload: false, dayName: 'Push', range: () => [4, 6], ...more })
  const step = (p: Profile, h: WorkoutRecord[], more: Partial<LadderCtx> = {}) => ladderStep(BY_ID['incline-push-up'], ctx(p, h, more))
  const twiceAtTop = (id: string) => hist(id, [[4, 6], [4, 6]])

  it('skips a step the kit rules out or the user marked less', () => {
    // from Push-Up with no bench: Decline Push-Up is out, so the next step is Archer Push-Up
    expect(step(BW, twiceAtTop('push-up'))?.ex.id).toBe('archer-push-up')
    expect(step({ ...BW, prefs: { 'push-up': 'less' } }, twiceAtTop('knee-push-up'))?.ex.id).toBe('archer-push-up')
    expect(step({ ...BW, support: ['Bench'], exclusions: ['push-up'] }, twiceAtTop('knee-push-up'))?.ex.id).toBe('decline-push-up')
  })

  it('never lands on or jumps past a step in use elsewhere (a sibling day or this day)', () => {
    const blocked = step(BW, twiceAtTop('incline-push-up'), { taken: new Set(['knee-push-up']) })
    expect(blocked).toEqual({ ex: BY_ID['incline-push-up'] })
    expect(step(BW, twiceAtTop('push-up'), { taken: new Set(['push-up']) })).toEqual({ ex: BY_ID['incline-push-up'] })
  })

  it('holds the step up back in a deload week, after a "too much" session or a long break', () => {
    expect(step(BW, twiceAtTop('incline-push-up'))?.move?.dir).toBe('up')
    expect(step(BW, twiceAtTop('incline-push-up'), { deload: true })?.move).toBeUndefined()
    expect(step(BW, hist('incline-push-up', [[4, 6], [4, 6]], 'too-much'))?.move).toBeUndefined()
    expect(step(BW, twiceAtTop('incline-push-up'), { today: '2026-03-01' })?.move).toBeUndefined()
  })

  it('reads only the same day: sessions of another day neither place the user nor count toward a move', () => {
    expect(step(BW, twiceAtTop('incline-push-up'), { dayName: 'Upper A' })).toEqual({ ex: BY_ID['incline-push-up'] })
    expect(step(BW, twiceAtTop('push-up'), { dayName: 'Upper A' })).toEqual({ ex: BY_ID['incline-push-up'] })
  })

  it('needs both sessions on the same step: one session on each side of a move does not count', () => {
    const mixed = [...hist('incline-push-up', [[4, 6]]), ...hist('knee-push-up', [[4, 6]]).map(r => ({ ...r, date: DATES[0], id: 'x' }))]
    expect(step(BW, mixed)).toEqual({ ex: BY_ID['incline-push-up'], next: BY_ID['knee-push-up'] })
  })

  it('a step the user can no longer do today leaves the pick as it is', () => {
    expect(step(BW, twiceAtTop('decline-push-up'))).toEqual({ ex: BY_ID['incline-push-up'] })
  })

  it('names both sessions in the why line when they differ', () => {
    const plan = step(BW, hist('incline-push-up', [[3, 7], [4, 6]]))
    expect(plan?.move?.sessions).toEqual([{ sets: 4, reps: 6 }, { sets: 3, reps: 7 }])
    const rx = prescribeStep(BY_ID['push-up'], 3, { sets: 3, range: [4, 6], rest: 120 }, plan!.move!)
    expect(rx.why).toBe('You hit 4 × 6, then 3 × 7. Next step: Push-Up.')
  })

  it('gentle days keep their curated lists and their old progression', () => {
    const fnd: Profile = { ...BW, split: 'special' }
    const { s2 } = climb(fnd)
    expect(s2.day.gentle).toBe(true)
    for (const e of s2.exercises) expect(['ladder-up', 'ladder-down', 'hold'], e.exerciseId).not.toContain(e.basis)
  })
})

describe('review regressions (T-0044)', () => {
  it('B1: no gear, 2 days: Full Body B never repeats an exercise of Full Body A, at the plan or at the top of the range', () => {
    for (const support of [[], ['Pull-up bar']] as Profile['support'][]) for (const reps of [asPlanned, allBW('top')]) {
      const p: Profile = { ...BW, daysPerWeek: 2, weekdays: WEEKDAYS[2], support }
      const run = rollout(p, 32, reps)
      for (let i = 1; i < run.length; i++) {
        const prev = new Set(run[i - 1].g.exercises.map(e => e.exerciseId))
        const shared = run[i].g.exercises.filter(e => prev.has(e.exerciseId)).map(e => e.exerciseId)
        expect(shared, `${support.join() || 'no gear'} s${i} ${run[i].g.day.name}`).toEqual([])
      }
    }
  })

  it('B2: no gear, 4 to 6 days, done as planned: every plan climbs, and a promised step up always comes', { timeout: 60000 }, () => {
    for (const days of [4, 5, 6] as const) for (const goal of ['Build Muscle', 'General Fitness', 'Lose Fat', 'Get Stronger'] as Goal[]) {
      const p: Profile = { ...BW, goal, daysPerWeek: days, weekdays: WEEKDAYS[days], startedOn: '2026-01-05' }
      const run = rollout(p, 60, asPlanned)
      const rows = run.flatMap(({ g, date }) => g.exercises.filter(e => ladderOf(BY_ID[e.exerciseId]).length).map(e => ({ day: g.day.name, ladder: ladderOf(BY_ID[e.exerciseId])[0].id, e, date })))
      expect(rows.some(r => r.e.basis === 'ladder-up'), `${goal} ${days} days`).toBe(true)
      for (let i = 0; i < rows.length; i++) {
        const a = rows[i]
        if (a.e.basis !== 'hold' || !/move up to/.test(a.e.why)) continue
        const b = rows.slice(i + 1).find(r => r.day === a.day && r.ladder === a.ladder)
        if (!b || isDeloadWeek(p, b.date)) continue
        // done as planned, the hold is the top of the range again, so the same day's next session must move up
        expect(b.e.basis, `${goal} ${days}d ${a.day} ${a.date} ${a.e.exerciseId} -> ${b.date} ${b.e.exerciseId}`).toBe('ladder-up')
      }
    }
  })

  it('B3: a full gym never sees a hidden T-0043 row, at the plan, at the top, or failing every bodyweight set', { timeout: 60000 }, () => {
    for (const reps of [asPlanned, allBW('top'), allBW('under')]) for (const days of [2, 3, 4, 5, 6] as const) for (const sessionMinutes of [30, 60]) {
      const p: Profile = { ...BW, ...GYM, daysPerWeek: days, weekdays: WEEKDAYS[days], sessionMinutes, startedOn: '2026-01-05' }
      for (const { g } of rollout(p, 24, reps)) for (const e of g.exercises) {
        expect(hiddenFromGym(BY_ID[e.exerciseId]), `${days}d ${sessionMinutes}m ${g.day.name}: ${e.exerciseId}`).toBe(false)
      }
    }
  })

  it('B3: a full gym failing every pull-up keeps rotating loaded pulls into the pull slots', () => {
    const p: Profile = { ...BW, ...GYM }
    const run = rollout(p, 24, allBW('under'))
    const pulls = run.flatMap(({ g }) => g.exercises.filter(e => BY_ID[e.exerciseId].pattern === 'vertical_pull'))
    expect(pulls.some(e => BY_ID[e.exerciseId].equipment !== 'Bodyweight')).toBe(true)
    expect(pulls.filter(e => e.basis === 'ladder-down')).toEqual([])
  })

  it('accessories keep rotating: no gear, isolation and core work repeats the same day no more than on develop (15%)', () => {
    let same = 0, all = 0
    for (const reps of [asPlanned, allBW('top')]) {
      const p: Profile = { ...BW, daysPerWeek: 2, weekdays: WEEKDAYS[2] }
      const run = rollout(p, 32, reps)
      run.forEach(({ g }, i) => {
        const before = run.slice(0, i).reverse().find(r => r.g.day.name === g.day.name)
        if (!before) return
        const ids = new Set(before.g.exercises.map(e => e.exerciseId))
        const acc = g.exercises.filter(e => e.role === 'isolation' || e.role === 'core')
        all += acc.length; same += acc.filter(e => ids.has(e.exerciseId)).length
      })
    }
    expect(same / all).toBeLessThan(0.2)
  })
})

describe('swapping back after a step (T-0044, A6)', () => {
  it('puts the step the user came from first in the swap list', () => {
    const { s2 } = climb()
    const next = on(s2, PUSHUPS)
    expect(rankedReplacements(next, s2.exercises, BW, 'home')[0].id).toBe('incline-push-up')
  })
})

describe('ladder reads across days (T-0044 review round 2)', () => {
  it('never calls a step "first time" when the user already did it on another day', () => {
    for (const days of [4, 5, 6] as const) {
      const p: Profile = { ...BW, daysPerWeek: days, weekdays: WEEKDAYS[days] }
      const seen = new Set<string>()
      for (const { g } of rollout(p, 40, asPlanned)) {
        for (const e of g.exercises) {
          if (seen.has(e.exerciseId)) expect(e.basis, `${days}d ${g.day.name} ${e.exerciseId}`).not.toBe('first-time')
        }
        for (const e of g.exercises) seen.add(e.exerciseId)
      }
    }
  })
  it('holds a step up back when the latest session on the ladder, on any day, was "too much"', () => {
    const { s2, h } = climb()
    expect(on(s2, PUSHUPS).basis).toBe('ladder-up')
    const tooMuch: WorkoutRecord = { ...h[0], id: 'other', name: 'Pull', date: addDays(DATES[1], 1), feedback: 'too-much' }
    const g = gen(BW, [tooMuch, ...h], PUSH[2], DATES[2])
    expect(on(g, PUSHUPS).basis).not.toBe('ladder-up')
  })
})
