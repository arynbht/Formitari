import { describe, expect, it, vi } from 'vitest'
import type { Emphasis, Experience, Goal, Muscle, Profile, Setup, SplitStyle, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { EMPHASES, emphasisDef, emphasisFor, planEmphasis } from './emphasis'
import { famKey, generateWorkout, isDeloadWeek, type Generated, type GenInput } from './generator'
import { slotAt, slotsFor } from './plan'
import { addDays } from './units'

const mem = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) })

const GYM: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 6, sessionMinutes: 45, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'], support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'],
  dumbbells: [], exclusions: [], prefs: {}, weekdays: [0, 1, 2, 3, 4, 5], startedOn: '2026-01-05', split: 'ppl',
}
const TODAY = '2026-03-02'    // week 8: a normal week
const DELOAD = '2026-02-11'   // week 5: a deload week
const PUSH_A = 0, PULL_A = 1
const GOALS: Goal[] = ['Build Muscle', 'Lose Fat', 'Get Stronger', 'General Fitness']
const LEVELS: Experience[] = ['Beginner', 'Intermediate', 'Advanced']
const MINUTES = [20, 30, 45, 60, 90]
const ALL = EMPHASES.map(e => e.id).filter(id => id !== 'none')

const gen = (p: Profile, seq: number, emphasis?: Emphasis, o: Partial<GenInput> = {}) =>
  generateWorkout({ profile: p, history: [], seq, setup: 'home', minutes: 45, today: TODAY, emphasis, ...o })
const muscleOf = (id: string) => BY_ID[id].muscle
const on = (g: Generated, muscles: Muscle[]) => g.exercises.filter(e => muscles.includes(muscleOf(e.exerciseId)))
const setsOn = (g: Generated, muscles: Muscle[]) => on(g, muscles).reduce((n, e) => n + e.planned.length, 0)
const lead = (g: Generated) => g.exercises.filter(e => e.role === 'lead')
const added = (g: Generated) => g.exercises.filter(e => / emphasis: added /.test(e.why))
/** T-0043's bodyweight rows that the picker hides from a loaded kit (the -60 in score()). */
const gymHidden = (id: string) => { const e = BY_ID[id]; return e.equipment === 'Bodyweight' && e.level !== undefined && e.id !== 'nordic-curl' && e.muscle !== 'Core' }

describe('the emphasis list', () => {
  it('offers None and the eight emphases, Grip & traps on the traps and forearms with shrugs, carries and wrist work', () => {
    expect(EMPHASES.map(e => e.label)).toEqual(['None', 'Arms', 'Shoulders', 'Chest', 'Back', 'Glutes', 'Legs', 'Core', 'Grip & traps'])
    const grip = emphasisDef('grip')!
    expect(grip.muscles).toEqual(['Traps', 'Forearms'])
    expect(grip.slots.flatMap(s => s.patterns).sort()).toEqual(['carry', 'shrug', 'wrist'])
    expect(emphasisDef('none')).toBeNull()
    expect(emphasisDef(undefined)).toBeNull()
  })

  it('adds at most two slots, right after the main lifts, never required and never a lead', () => {
    for (const style of ['ppl', 'upper-lower', 'full-body'] as SplitStyle[]) for (const day of slotsFor({ daysPerWeek: 3, split: style })) {
      const mains = Math.max(...day.specs.filter(s => s.stable).map(s => s.priority))
      for (const id of ALL) {
        const plan = planEmphasis(day, emphasisDef(id)!)
        expect(plan.added.length + plan.promoted.size, `${day.name} ${id}`).toBeLessThanOrEqual(2)
        expect(plan.priority).toBe(Math.max(3, mains))
        for (const s of plan.added) {
          expect(s.lead || s.required || s.stable, `${day.name} ${id}`).toBeFalsy()
          expect(s.emphasis).toBe(id)
        }
        for (const s of plan.promoted) expect(s.lead || s.required || s.stable || s.priority <= plan.priority, `${day.name} ${id}`).toBeFalsy()
      }
    }
  })
})

describe('A1: Arms on a 45-minute Push A', () => {
  for (const goal of GOALS) for (const experience of LEVELS) {
    it(`adds biceps or triceps work and stays within 45 min (${goal}, ${experience})`, () => {
      const p = { ...GYM, goal, experience }
      const plain = gen(p, PUSH_A), arms = gen(p, PUSH_A, 'arms')
      expect(arms.day.name).toBe('Push A')
      expect(on(arms, ['Biceps', 'Triceps']).length).toBeGreaterThanOrEqual(on(plain, ['Biceps', 'Triceps']).length + 1)
      expect(arms.seconds).toBeLessThanOrEqual(45 * 60)
    })
  }
})

describe('A2: Chest on Push A, a day that already leads with chest', () => {
  it('moves up one chest accessory and adds no new slot', () => {
    const plan = planEmphasis(slotAt(GYM, PUSH_A), emphasisDef('chest')!)
    expect(plan.added).toEqual([])
    expect([...plan.promoted].map(s => s.key)).toEqual(['chest-second'])
  })
  for (const goal of GOALS) for (const experience of LEVELS) {
    it(`keeps one lead with at least its sets, adds at most one chest exercise, and adds chest sets (${goal}, ${experience})`, () => {
      const p = { ...GYM, goal, experience }
      for (const minutes of MINUTES) {
        const plain = gen(p, PUSH_A, undefined, { minutes }), chest = gen(p, PUSH_A, 'chest', { minutes })
        const tag = `${minutes} min`
        expect(lead(chest).map(e => e.exerciseId), tag).toEqual(lead(plain).map(e => e.exerciseId))
        expect(lead(chest)[0].planned.length, tag).toBeGreaterThanOrEqual(lead(plain)[0].planned.length)
        expect(on(chest, ['Chest']).length, tag).toBeLessThanOrEqual(on(plain, ['Chest']).length + 1)
        expect(chest.seconds, tag).toBeLessThanOrEqual(minutes * 60)
        if (minutes >= 45) expect(setsOn(chest, ['Chest']), tag).toBeGreaterThan(setsOn(plain, ['Chest']))
      }
    })
  }
})

describe('A3: Grip & traps', () => {
  const grip = (g: Generated) => g.exercises.filter(e => ['shrug', 'carry', 'wrist'].includes(BY_ID[e.exerciseId].pattern))
  it('adds a shrug, carry or wrist exercise when the kit allows, and says so', () => {
    for (const seq of [PUSH_A, PULL_A, 2]) for (const minutes of [45, 60, 90]) {
      const g = gen(GYM, seq, 'grip', { minutes })
      const found = grip(g)
      expect(found.length, `${g.day.name} ${minutes}`).toBeGreaterThan(0)
      expect(found.some(e => e.why.startsWith(`Grip & traps emphasis: added ${e.name}.`)), `${g.day.name} ${minutes}`).toBe(true)
      expect(g.emphasisNote).toBeUndefined()
    }
  })
  it('says why when the kit has nothing for it, and changes nothing', () => {
    for (const seq of [PUSH_A, PULL_A, 2]) {
      const plain = gen(GYM, seq, undefined, { setup: 'bodyweight' }), g = gen(GYM, seq, 'grip', { setup: 'bodyweight' })
      expect(grip(g)).toEqual([])
      expect(g.emphasisNote).toBe('Grip & traps emphasis: today’s gear has no exercise to add for your grip or traps.')
      expect(g.exercises).toEqual(plain.exercises)
    }
  })
  it('says there is no room when the session is too short for what it found', () => {
    const p = { ...GYM, experience: 'Beginner' as const }
    const g = gen(p, PUSH_A, 'grip', { minutes: 20 })
    expect(added(g)).toEqual([])
    expect(g.emphasisNote).toBe('Grip & traps emphasis: no room in 20 min for more. Pick more time to add some.')
  })
})

describe('A4: each added exercise says so in its why', () => {
  it('reads "<Emphasis> emphasis: added <exercise>." ahead of the usual reason, and only on exercises the plain day lacks', () => {
    const arms = gen(GYM, PUSH_A, 'arms')
    const curl = arms.exercises.find(e => muscleOf(e.exerciseId) === 'Biceps')!
    expect(curl.why).toMatch(new RegExp(`^Arms emphasis: added ${curl.name}\\. \\S`))
    for (const seq of [0, 1, 2, 3, 4, 5]) for (const id of ALL) for (const minutes of [45, 60]) {
      const plain = gen(GYM, seq, undefined, { minutes }), g = gen(GYM, seq, id, { minutes })
      const label = emphasisDef(id)!.label
      const before = new Set(plain.exercises.map(e => e.exerciseId))
      for (const e of g.exercises) {
        const tag = `${g.day.name} ${id} ${minutes} ${e.name}`
        if (before.has(e.exerciseId)) expect(e.why, tag).not.toMatch(/emphasis: added/)
        else expect(e.why, tag).toMatch(new RegExp(`^${label} emphasis: added ${e.name}\\.`))
        if (e.why.includes('emphasis:')) expect(e.why, tag).toMatch(new RegExp(`^${label} emphasis: (added ${e.name}|one more set|\\d more sets)\\.`))
      }
      // an emphasis always shows: in a why, or in a note that says why not
      expect(g.exercises.some(e => e.why.startsWith(`${label} emphasis`)) !== !!g.emphasisNote, `${g.day.name} ${id} ${minutes}`).toBe(true)
    }
  })
  it('names the extra set on the day’s own work when it gets one', () => {
    const g = gen(GYM, PUSH_A, 'chest', { minutes: 60 })
    const bench = lead(g)[0]
    expect(bench.planned.length).toBe(lead(gen(GYM, PUSH_A, undefined, { minutes: 60 }))[0].planned.length + 1)
    expect(bench.why).toMatch(/^Chest emphasis: one more set\. \S/)
  })
})

describe('A5: today only', () => {
  it('is stored with today’s choices, kept when time or gear change, cleared by None, and gone the next day', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date(2026, 2, 2, 9, 0))
      vi.resetModules(); mem.clear()
      const { actions, getState } = await import('./store')
      const { todayISO } = await import('./units')
      actions.saveProfile(GYM)
      const day = todayISO()
      expect(emphasisFor(getState().todayMinutes, day)).toBe('none')
      actions.setToday(45, 'home', 'lift', 'arms')
      expect(getState().todayMinutes).toEqual({ date: day, minutes: 45, setup: 'home', kind: 'lift', emphasis: 'arms' })
      actions.setToday(30, 'dumbbells', 'lift')
      expect(emphasisFor(getState().todayMinutes, day)).toBe('arms')
      actions.setToday(30, 'dumbbells', 'lift', 'none')
      expect(getState().todayMinutes).toEqual({ date: day, minutes: 30, setup: 'dumbbells', kind: 'lift' })
      expect(emphasisFor(getState().todayMinutes, day)).toBe('none')
      actions.setToday(30, 'home', 'lift', 'grip')
      expect(getState().profile).toEqual(GYM)

      vi.setSystemTime(new Date(2026, 2, 3, 9, 0))
      const next = todayISO()
      expect(next).not.toBe(day)
      expect(emphasisFor(getState().todayMinutes, next)).toBe('none')
      actions.setToday(45, 'home')   // a choice made the next day doesn't bring yesterday's emphasis back
      expect(getState().todayMinutes).toEqual({ date: next, minutes: 45, setup: 'home', kind: undefined })
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('A6: with no emphasis the workout is the plain day', () => {
  const KITS: Partial<Profile>[] = [
    {},
    { equipment: ['Dumbbell', 'Bodyweight'], support: ['Bench', 'Pull-up bar'], dumbbells: [4, 8, 12, 16, 20, 24] },
    { equipment: [], support: [], dumbbells: [] },
  ]
  const SETUPS: Setup[] = ['home', 'dumbbells', 'hotel', 'bodyweight']
  it('is byte-identical with "none", missing, or an unknown value, over splits, kits, setups, lengths and rolled-forward history', () => {
    let checked = 0
    for (const [days, split] of [[3, 'auto'], [4, 'upper-lower'], [2, 'full-body'], [6, 'ppl'], [3, 'special']] as [Profile['daysPerWeek'], SplitStyle][]) {
      for (const [k, kit] of KITS.entries()) {
        const p: Profile = { ...GYM, ...kit, daysPerWeek: days, split, goal: GOALS[(k + days) % 4], experience: LEVELS[days % 3], favor: k === 1 ? 'dumbbells' : 'any' }
        let history: WorkoutRecord[] = []
        for (let s = 0; s < 8; s++) {
          const today = addDays('2026-02-01', s * 2)   // runs into the week-5 deload
          for (const setup of SETUPS) for (const minutes of MINUTES) {
            const input: GenInput = { profile: p, history, seq: s, setup, minutes, today }
            const base = JSON.stringify(generateWorkout(input))
            expect(JSON.stringify(generateWorkout({ ...input, emphasis: 'none' }))).toBe(base)
            expect(JSON.stringify(generateWorkout({ ...input, emphasis: 'bogus' as Emphasis }))).toBe(base)
            checked++
          }
          const g = generateWorkout({ profile: p, history, seq: s, setup: 'home', minutes: 45, today })
          history = [{
            id: `${s}`, date: today, slotSeq: s, name: g.day.name, status: 'completed', setup: 'home', minutes: 45, deload: g.deload, startedAt: s,
            exercises: g.exercises.map(e => ({ ...e, performed: e.planned.map((x, i) => ({ ...x, reps: x.reps + (s % 3 === 0 ? 2 : 0), done: i < 3 || s % 2 === 0 })) })),
          }, ...history]
        }
      }
    }
    expect(checked).toBe(5 * 3 * 8 * 4 * 5)
  }, 30_000)
  it('leaves nothing behind: an emphasis then none gives the plain day again', () => {
    const input: GenInput = { profile: GYM, history: [], seq: PUSH_A, setup: 'home', minutes: 45, today: TODAY }
    const before = JSON.stringify(generateWorkout(input))
    for (const id of ALL) generateWorkout({ ...input, emphasis: id })
    expect(JSON.stringify(generateWorkout(input))).toBe(before)
  })
})

describe('every emphasis, every day: time, main lifts, the family rule, the gym rule, deloads and gentle days', () => {
  const SPLITS: [Profile['daysPerWeek'], SplitStyle][] = [[6, 'ppl'], [4, 'upper-lower'], [2, 'full-body'], [3, 'special']]
  for (const goal of GOALS) for (const experience of LEVELS) {
    it(`${goal}, ${experience}`, () => {
      for (const [days, split] of SPLITS) for (const [k, today] of [TODAY, DELOAD].entries()) {
        const p: Profile = { ...GYM, goal, experience, daysPerWeek: days, split, pairExercises: k === 0 }
        for (let seq = 0; seq < slotsFor(p).length; seq++) for (const minutes of MINUTES) {
          const plain = gen(p, seq, undefined, { minutes, today })
          for (const id of ALL) {
            const g = gen(p, seq, id, { minutes, today })
            const tag = `${g.day.name} ${minutes} min ${today} ${id}`
            if (g.day.gentle) { expect(g, tag).toEqual(plain); continue }
            expect(g.seconds, tag).toBeLessThanOrEqual(minutes * 60)
            expect(lead(g).map(e => e.exerciseId), tag).toEqual(lead(plain).map(e => e.exerciseId))
            expect(lead(g)[0].planned.length, tag).toBeGreaterThanOrEqual(lead(plain)[0].planned.length)
            // a main lift (a stable slot's pick, where only one of the plain day's exercises fits that slot) stays, with its sets
            for (const spec of slotAt(p, seq).specs.filter(s => s.stable && !s.lead)) {
              const fits = plain.exercises.filter(x => spec.muscles.includes(muscleOf(x.exerciseId)) && spec.patterns.includes(BY_ID[x.exerciseId].pattern))
              if (fits.length !== 1) continue
              const same = g.exercises.find(x => x.exerciseId === fits[0].exerciseId)
              expect(same, `${tag} ${fits[0].name}`).toBeDefined()
              expect(same!.planned.length, `${tag} ${fits[0].name}`).toBeGreaterThanOrEqual(fits[0].planned.length)
            }
            const fams = g.exercises.map(e => famKey(BY_ID[e.exerciseId]))
            expect(new Set(fams).size, tag).toBe(fams.length)
            for (const e of added(g)) expect(gymHidden(e.exerciseId), `${tag} ${e.name}`).toBe(false)
            expect(g.feasibility, tag).toEqual(plain.feasibility)
            if (isDeloadWeek(p, today)) for (const e of g.exercises) expect(e.why, tag).not.toMatch(/more sets?\./)
          }
        }
      }
    })
  }
})

describe('interactions', () => {
  it('supersets still pair two isolation moves that share no muscle', () => {
    for (const id of ALL) {
      const g = gen(GYM, PUSH_A, id)
      const pairs = new Map<number, string[]>()
      for (const e of g.exercises) if (e.pair) pairs.set(e.pair, [...(pairs.get(e.pair) ?? []), e.exerciseId])
      for (const [n, ids] of pairs) {
        expect(ids.length, `${id} pair ${n}`).toBe(2)
        for (const x of ids) expect(g.exercises.find(e => e.exerciseId === x)!.role, `${id} ${x}`).toBe('isolation')
      }
    }
  })

  it('a bodyweight ladder step on the lead is the same with an emphasis', () => {
    const BW: Profile = { ...GYM, equipment: [], support: [], daysPerWeek: 3, split: 'auto', startedOn: '2026-01-26' }
    const dates = ['2026-02-02', '2026-02-04', '2026-02-06', '2026-02-09', '2026-02-11', '2026-02-13', '2026-02-16']
    let h: WorkoutRecord[] = []
    for (let s = 0; s < 6; s++) {
      const g = generateWorkout({ profile: BW, history: h, seq: s, setup: 'home', minutes: 45, today: dates[s] })
      h = [{ id: `${s}`, date: dates[s], slotSeq: s, name: g.day.name, status: 'completed', setup: 'home', minutes: 45, deload: false, startedAt: s,
        exercises: g.exercises.map(e => ({ ...e, performed: e.planned.map(x => ({ ...x, reps: x.reps + 10, done: true })) })) }, ...h]
    }
    const input: GenInput = { profile: BW, history: h, seq: 6, setup: 'home', minutes: 45, today: dates[6] }
    const plain = generateWorkout(input)
    expect(lead(plain)[0].basis).toBe('ladder-up')
    for (const id of ALL) {
      const g = generateWorkout({ ...input, emphasis: id })
      expect(lead(g)[0].exerciseId, id).toBe(lead(plain)[0].exerciseId)
      expect(lead(g)[0].basis, id).toBe('ladder-up')
    }
  })

  it('favored equipment still wins the added exercise', () => {
    const g = gen({ ...GYM, favor: 'dumbbells' }, PUSH_A, 'arms')
    const curl = added(g).find(e => muscleOf(e.exerciseId) === 'Biceps')!
    expect(BY_ID[curl.exerciseId].equipment).toBe('Dumbbell')
  })

  it('fill-ins still go on top at 60+ minutes without repeating a family', () => {
    const plain = gen(GYM, PULL_A, undefined, { minutes: 90 }), g = gen(GYM, PULL_A, 'grip', { minutes: 90 })
    expect(plain.exercises.some(e => muscleOf(e.exerciseId) === 'Traps')).toBe(true)   // the traps fill-in
    expect(g.exercises.filter(e => BY_ID[e.exerciseId].family === 'shrug').length).toBe(1)
    expect(g.seconds).toBeLessThanOrEqual(90 * 60)
  })

  it('a deload week keeps its lighter sets and says so when that is all the emphasis would change', () => {
    const plain = gen(GYM, PUSH_A, undefined, { today: DELOAD, minutes: 90 }), g = gen(GYM, PUSH_A, 'shoulders', { today: DELOAD, minutes: 90 })
    expect(g.deload).toBe(true)
    const sets = (w: Generated) => w.exercises.map(e => `${e.exerciseId} ${e.planned.length}`).sort()
    expect(sets(g)).toEqual(sets(plain))
    expect(g.emphasisNote).toBe('Shoulders emphasis: it’s a deload week, so no extra sets today.')
  })

  it('gentle days (Special Circumstance) keep their program', () => {
    const p: Profile = { ...GYM, daysPerWeek: 3, split: 'special' }
    for (const id of ALL) expect(gen(p, 0, id)).toEqual(gen(p, 0))
  })
})
