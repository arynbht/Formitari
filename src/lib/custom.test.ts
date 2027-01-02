import { describe, expect, it, vi } from 'vitest'
import type { CustomDay, CustomWeek, Profile, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import {
  addExercise, autoWeek, clampSets, copyDay, customDayOn, customWorkout, dayInfo, deleteSaved, emptyWeek, fromSaved, keepDay, MAX_EXERCISES, MAX_SETS, renameSaved, setDay, weekSets,
} from './custom'
import { generateWorkout } from './generator'
import { weekStrip } from './schedule'

const mem = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) })

// Lifts Mon, Tue, Thu, Fri; 2026-01-19 is a Monday.
const base: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 4, sessionMinutes: 60, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'], support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'],
  dumbbells: [], exclusions: [], prefs: {}, weekdays: [0, 1, 3, 4], startedOn: '2026-01-05',
}
const TODAY = '2026-01-21' // Wednesday
type WorkoutDay = Extract<CustomDay, { kind: 'workout' }>
const day = (name: string, ...ex: [string, number, number][]): WorkoutDay =>
  ({ kind: 'workout', name, exercises: ex.map(([exerciseId, sets, reps]) => ({ exerciseId, sets, reps })) })
const arms = day('Arms', ['dumbbell-curl', 4, 25], ['barbell-bench-press', 2, 3], ['plank', 1, 45])

const record = (date: string, name: string, exercises: WorkoutRecord['exercises'], custom = true): WorkoutRecord => ({
  id: date + name, date, slotSeq: 0, name, status: 'completed', setup: 'home', minutes: 60, deload: false, startedAt: Date.parse(date + 'T10:00:00'),
  exercises, ...(custom ? { custom: true } : {}),
})
/** `d` as it was done on `date`, every set completed at `weight`. */
const logged = (date: string, d: WorkoutDay, weight: number, profile = base): WorkoutRecord =>
  record(date, d.name, customWorkout({ profile, history: [], day: d, today: date }).exercises.map(e => ({
    ...e, performed: e.planned.map(s => ({ reps: s.reps, weight, done: true })), planned: e.planned.map(s => ({ ...s, weight })),
  })))

describe('a custom day as a workout (A1)', () => {
  it('has exactly its exercises, sets and reps in order, with rest times, marked custom', () => {
    const w = customWorkout({ profile: base, history: [], day: arms, today: TODAY })
    expect(w.custom).toBe(true)
    expect(w.day.name).toBe('Arms')
    expect(w.exercises.map(e => [e.exerciseId, e.planned.length, e.planned[0].reps])).toEqual([['dumbbell-curl', 4, 25], ['barbell-bench-press', 2, 3], ['plank', 1, 45]])
    expect(w.exercises.every(e => e.planned.every(s => s.reps === e.planned[0].reps) && e.restSec > 0 && e.why)).toBe(true)
    expect(w.extras).toEqual([])
  })

  it('suggests the next weight from the history, and says why', () => {
    const d = day('Push', ['barbell-bench-press', 3, 8])
    const [bench] = customWorkout({ profile: base, history: [logged('2026-01-19', d, 60)], day: d, today: TODAY }).exercises
    expect(bench.planned[0]).toEqual({ weight: 62.5, reps: 8 })
    expect(bench.why).toBe('Every set hit 8 at 60 kg. Up to 62.5 kg and back to 8 reps.')
  })

  it('counts reps over the target as the target reached, never as a new target', () => {
    const next = (id: string, target: number, weight: number, reps: number[], done = reps.length) => {
      const d = day('Day', [id, reps.length, target])
      const before = logged('2026-01-19', d, weight)
      before.exercises[0].performed = reps.map((r, i) => ({ weight, reps: r, done: i < done }))
      return customWorkout({ profile: base, history: [before], day: d, today: TODAY }).exercises[0]
    }
    for (const reps of [[8, 8, 8], [9, 8, 8], [9, 9, 9], [15, 14, 12]]) {
      expect(next('barbell-bench-press', 8, 100, reps)).toMatchObject({ basis: 'load-increase', planned: [{ weight: 102.5, reps: 8 }, {}, {}] })
      expect(next('pull-up', 8, 0, reps)).toMatchObject({ basis: 'added-load', planned: [{ weight: 2.5, reps: 8 }, {}, {}] })
    }
    expect(next('dumbbell-curl', 10, 20, [12, 12, 12])).toEqual(next('dumbbell-curl', 10, 20, [10, 10, 10]))
    expect(next('barbell-bench-press', 8, 100, [10, 7, 7])).toMatchObject({ basis: 'rep-increase', planned: [{ weight: 100, reps: 8 }, {}, {}] })
    expect(next('barbell-bench-press', 8, 100, [10, 8, 8], 1)).toMatchObject({
      basis: 'repeat', planned: [{ weight: 100, reps: 8 }, {}, {}], why: "You didn't finish every set last time, so don't add load yet: complete them all.",
    })
  })

  it('never gives a reason that names other reps than the chosen ones', () => {
    const before = logged('2026-01-19', day('Push', ['barbell-bench-press', 3, 7]), 60)
    const why = (reps: number, history = [before]) =>
      customWorkout({ profile: base, history, day: day('Push', ['barbell-bench-press', 3, reps]), today: TODAY }).exercises[0].why
    expect(why(8)).toBe("Not every set reached 8 last time, so the load doesn't go up yet.")
    expect(why(12)).toBe('Worked out from your last session of this lift, for your target of 12.')
    const unfinished = structuredClone(before)
    unfinished.exercises[0].performed[2].done = false
    expect(why(8, [unfinished])).toBe("You didn't finish every set last time, so don't add load yet: complete them all.")
  })

  it('works the load out again for far-off reps, even after unfinished or mixed-load sets', () => {
    const bench = (reps: number) => day('Push', ['barbell-bench-press', 3, reps])
    const next = (reps: number, history: WorkoutRecord[], today = TODAY) =>
      customWorkout({ profile: base, history, day: bench(reps), today }).exercises[0]
    const fives = logged('2026-01-19', bench(5), 100)
    const unfinished = structuredClone(fives)
    unfinished.exercises[0].performed[2].done = false
    const mixed = structuredClone(fives)
    mixed.exercises[0].performed[2].weight = 90
    for (const before of [unfinished, mixed]) {
      expect(next(15, [before])).toMatchObject({
        basis: 'transfer', why: 'Worked out from your last session of this lift, for your target of 15.',
        planned: next(15, [fives]).planned,
      })
      expect(next(15, [before]).planned[0]).toEqual({ weight: 75, reps: 15 })
    }
    expect(next(15, [unfinished, structuredClone(unfinished)]).planned[0]).toEqual({ weight: 75, reps: 15 })
    expect(next(15, [unfinished], '2026-03-04')).toMatchObject({ basis: 'comeback' })
    const light = logged('2026-01-19', bench(15), 50)
    light.exercises[0].performed[2].done = false
    expect(next(5, [light]).planned[0]).toEqual(next(5, [logged('2026-01-19', bench(15), 50)]).planned[0])
    expect(next(5, [light]).planned[0].weight).toBeGreaterThan(50)
  })

  it('leaves out an exercise this app does not know', () => {
    const w = customWorkout({ profile: base, history: [], day: day('New', ['from-a-newer-app', 3, 8], ['plank', 1, 30]), today: TODAY })
    expect(w.exercises.map(e => e.exerciseId)).toEqual(['plank'])
  })
})

describe('building a week (A2)', () => {
  it('starts empty: seven rest days', () => {
    expect(emptyWeek(5)).toEqual({ days: Array.from({ length: 7 }, () => ({ kind: 'rest' })), editedAt: 5 })
  })

  it('starts from the week Formitari would have given', () => {
    const profile: Profile = { ...base, stretchDays: [2] }
    const week = autoWeek(profile, [], 0, TODAY, 7)
    expect(week.editedAt).toBe(7)
    expect(week.days.map(d => (d.kind === 'workout' ? d.name : d.kind))).toEqual(['Upper B', 'Lower B', 'stretch', 'Upper A', 'Lower A', 'rest', 'rest'])
    const thursday = week.days[3] as WorkoutDay
    const auto = generateWorkout({ profile, history: [], seq: 0, today: TODAY })
    expect(thursday.exercises).toEqual(auto.exercises.map(e => ({ exerciseId: e.exerciseId, sets: e.planned.length, reps: e.planned[0].reps })))
  })

  it('keeps a deload week out of the week it starts from', () => {
    const deload = '2026-02-11' // the sixth week
    expect(autoWeek(base, [], 0, deload, 1)).toEqual(autoWeek({ ...base, startedOn: deload }, [], 0, deload, 1))
  })

  it('copies a day to other days, each its own copy, and stamps the change', () => {
    const week = setDay(emptyWeek(1), 0, arms, 2)
    const copied = copyDay(week, 0, [2, 4], 3)
    expect(copied.editedAt).toBe(3)
    expect(copied.days.map(d => d.kind)).toEqual(['workout', 'rest', 'workout', 'rest', 'workout', 'rest', 'rest'])
    expect(copied.days[2]).toEqual(arms)
    expect(copied.days[2]).not.toBe(copied.days[4])
    expect(week.days[2]).toEqual({ kind: 'rest' })
  })

  it('adds an exercise up to the limit, and keeps sets within 1 to 10', () => {
    const one = addExercise(base, day('Arms'), BY_ID['dumbbell-curl'])
    expect(one.exercises).toEqual([{ exerciseId: 'dumbbell-curl', sets: 3, reps: 10 }])
    let full = one
    for (let i = 1; i < MAX_EXERCISES; i++) full = addExercise(base, full, BY_ID.plank)
    expect(full.exercises).toHaveLength(15)
    expect(addExercise(base, full, BY_ID.plank)).toBe(full)
    expect([clampSets(0), clampSets(4), clampSets(MAX_SETS + 1)]).toEqual([1, 4, 10])
  })
})

describe('keeping a day to use again', () => {
  const kept = keepDay(setDay(emptyWeek(1), 0, arms, 2), arms, '  Big arms ', 3)
  const [one] = kept.saved!

  it('saves a copy under the name, and stamps the change', () => {
    expect(kept.editedAt).toBe(3)
    expect(one).toMatchObject({ name: 'Big arms', exercises: arms.exercises })
    expect(one.exercises[0]).not.toBe(arms.exercises[0])
  })

  it('gives each saved day its own id', () => {
    const two = keepDay(kept, arms, 'Big arms', 3).saved!
    expect(two).toHaveLength(2)
    expect(two[0].id).not.toBe(two[1].id)
  })

  it('puts a saved day into any weekday as a workout of its own', () => {
    const put = setDay(kept, 6, fromSaved(one), 4)
    expect(put.days[6]).toEqual({ kind: 'workout', name: 'Big arms', exercises: arms.exercises })
    expect((put.days[6] as WorkoutDay).exercises[0]).not.toBe(one.exercises[0])
  })

  it('renames and deletes a saved day, leaving the week as it was', () => {
    const renamed = renameSaved(kept, one.id, ' Arms two ', 4)
    expect(renamed).toMatchObject({ editedAt: 4, saved: [{ id: one.id, name: 'Arms two' }], days: kept.days })
    expect(deleteSaved(renamed, one.id, 5)).toEqual({ days: kept.days, editedAt: 5, saved: [] })
  })

  it('keeps the saved days when a day of the week changes', () => {
    expect(setDay(kept, 1, { kind: 'stretch' }, 4).saved).toEqual(kept.saved)
    expect(copyDay(kept, 0, [2], 4).saved).toEqual(kept.saved)
  })
})

describe('what a day and a week come to (A3)', () => {
  const curl = BY_ID['dumbbell-curl'], bench = BY_ID['barbell-bench-press']

  it('gives a day its minutes and muscles', () => {
    const info = dayInfo(base, day('Arms', [curl.id, 3, 10]))
    // five minutes of warm-up, three 35 s sets, two 75 s rests and 75 s to get there
    expect(info.minutes).toBe(11)
    expect(info.muscles).toEqual(['Biceps'])
    expect(info.helpers).toEqual(curl.secondary)
    expect(dayInfo(base, day('Empty'))).toMatchObject({ minutes: 0, muscles: [], missing: [] })
  })

  it('counts the week\'s sets per muscle and names the big muscles with none', () => {
    const week = copyDay(setDay(emptyWeek(1), 0, day('Push', [bench.id, 4, 8], [curl.id, 2, 10]), 2), 0, [3], 3)
    const { sets, none } = weekSets(week)
    expect(sets.Chest).toBe(8)
    expect(sets.Biceps).toBe(4)
    for (const m of bench.secondary) expect(sets[m]).toBeGreaterThanOrEqual(4)
    expect(none).toEqual(['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Back'])
  })

  it('marks what needs gear the person does not have today, each with a swap they can do', () => {
    const d = day('Push', [bench.id, 3, 8], [curl.id, 3, 10])
    expect(dayInfo(base, d).missing).toEqual([])
    const [only, ...rest] = dayInfo(base, d, 'bodyweight').missing.filter(m => m.exerciseId === bench.id)
    expect(rest).toEqual([])
    expect(only.swap).toMatchObject({ muscle: 'Chest', needs: [] })
    const w = customWorkout({ profile: base, history: [], day: d, setup: 'bodyweight', today: TODAY })
    expect(w.exercises.map(e => e.exerciseId)).toEqual([bench.id, curl.id])
    expect(w.feasibility).toMatchObject({ status: 'limited', reason: `Needs gear you don't have today: ${bench.name}, ${curl.name}.` })
  })
})

describe('custom days belong to weekdays (A4)', () => {
  // Mon Arms (missed), Wed Legs (today), Fri Back.
  const week: CustomWeek = setDay(setDay(setDay(setDay(emptyWeek(1),
    0, arms), 2, day('Legs', ['plank', 1, 30])), 4, day('Back', ['plank', 1, 30])), 5, { kind: 'stretch' })
  const profile: Profile = { ...base, follow: 'custom', custom: week }

  it('gives today the weekday\'s day, and does not push a missed one on', () => {
    expect(customDayOn(week, TODAY)).toMatchObject({ name: 'Legs' })
    const cells = weekStrip(profile, { history: [], cursor: 0 }, TODAY)
    expect(cells.map(c => [c.state, c.name])).toEqual([
      ['missed', undefined], ['rest', undefined], ['today', 'Legs'], ['rest', undefined], ['upcoming', 'Back'], ['rest', undefined], ['rest', undefined],
    ])
    expect(cells.map(c => !!c.stretch)).toEqual([false, false, false, false, false, true, false])
  })

  it('lets any day be started by hand', () => {
    expect(customWorkout({ profile, history: [], day: week.days[4] as WorkoutDay, today: TODAY }).day.name).toBe('Back')
  })

  it('leaves the week strip to the automatic plan when following Auto', () => {
    const history = { history: [], cursor: 0 }
    expect(weekStrip({ ...profile, follow: 'auto' }, history, TODAY)).toEqual(weekStrip(base, history, TODAY))
  })
})

describe('custom workouts and the automatic plan (A5)', () => {
  const plan = (profile: Profile, history: WorkoutRecord[], seq: number) => {
    const g = generateWorkout({ profile, history, seq, today: TODAY })
    return { day: g.day.name, exercises: g.exercises.map(e => [e.exerciseId, e.planned.length]), extras: g.extras.map(x => x.id) }
  }

  it('picks the same workouts after custom days, even ones named "Upper A"', () => {
    const d = day('Upper A', ['barbell-bench-press', 10, 8], ['dumbbell-lateral-raise', 10, 12], ['barbell-curl', 10, 10], ['barbell-row', 10, 8])
    const history = ['2026-01-20', '2026-01-19', '2026-01-17', '2026-01-16', '2026-01-15'].map(date => logged(date, d, 40))
    for (const seq of [0, 1, 2, 3]) expect(plan(base, history, seq)).toEqual(plan(base, [], seq))
  })

  it('does not climb a bodyweight ladder on custom sessions', () => {
    const profile: Profile = { ...base, equipment: ['Bodyweight'], support: [] }
    const auto = generateWorkout({ profile, history: [], seq: 0, today: TODAY })
    const history = ['2026-01-19', '2026-01-15'].map(date => logged(date, day(auto.day.name, ...auto.exercises.map(e => [e.exerciseId, 5, 60] as [string, number, number])), 0, profile))
    expect(plan(profile, history, 0)).toEqual(plan(profile, [], 0))
  })

  it('leaves the plan where it was when a custom workout is finished', async () => {
    const { actions, getState } = await import('./store')
    actions.saveProfile(base)
    actions.jumpTo(2)
    actions.start(customWorkout({ profile: base, history: [], day: day('Upper A', ['plank', 1, 30]) }), 'home', 10)
    actions.toggleDone(0, 0)
    actions.finish()
    expect(getState().history[0]).toMatchObject({ name: 'Upper A', custom: true })
    expect(getState().cursor).toBe(2)
  })
})
