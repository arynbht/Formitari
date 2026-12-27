import { describe, expect, it } from 'vitest'
import { BY_ID, EXERCISES } from '../data/exercises'
import { generateWorkout, type Generated } from './generator'
import { canPerform, capabilities, effectiveProfile } from './kit'
import { addDays, toKg } from './units'
import type { Exercise, Profile, Setup, SplitStyle, WorkoutRecord } from '../types'

const START = '2026-03-02'
const gym: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Beginner', daysPerWeek: 3, sessionMinutes: 60, unit: 'kg', bodyweightKg: 70,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'],
  support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'], dumbbells: [], exclusions: [], prefs: {},
  weekdays: [0, 2, 4], startedOn: '2026-01-05',
}
const bare = (equipment: Profile['equipment'], support: Profile['support'] = []): Profile => ({ ...gym, equipment, support })
const GEAR: [string, Profile, Setup][] = [
  ['full gym', gym, 'home'],
  ['hotel', gym, 'hotel'],
  ['one kettlebell', bare(['Kettlebell']), 'home'],
  ['kettlebell, bench, bar', bare(['Kettlebell'], ['Bench', 'Pull-up bar', 'Box']), 'home'],
  ['no gear', bare([]), 'home'],
  ['bar and dip bars', bare(['Bodyweight'], ['Pull-up bar', 'Dip bars', 'Box', 'Bench']), 'home'],
]
const SPLITS: [SplitStyle, Profile['daysPerWeek']][] = [['auto', 2], ['auto', 3], ['auto', 4], ['auto', 5], ['auto', 6], ['full-body', 3], ['upper-lower', 4], ['ppl', 6]]

/** Weeks of sessions in a row, each logged at the top of its reps before the next is built, so ladders move up. */
function run(p: Profile, setup: Setup = 'home', weeks = 4): Generated[] {
  const history: WorkoutRecord[] = []
  return Array.from({ length: p.daysPerWeek * weeks }, (_, seq) => {
    const today = addDays(START, Math.floor((seq * 7) / p.daysPerWeek))
    const g = generateWorkout({ profile: p, history, seq, setup, today })
    history.unshift({
      id: `r${seq}`, date: today, slotSeq: seq, name: g.day.name, status: 'completed', setup, minutes: p.sessionMinutes,
      deload: g.deload, extras: g.extras, startedAt: seq,
      exercises: g.exercises.map(e => ({ ...e, performed: e.planned.map(s => ({ weight: s.weight, reps: 60, done: true })) })),
    })
    return g
  })
}

function* beginners(gear = GEAR, favor?: Profile['favor']) {
  for (const [name, base, setup] of gear) for (const [split, daysPerWeek] of SPLITS) for (const sessionMinutes of [30, 60, 90]) {
    const p: Profile = { ...base, split, daysPerWeek, sessionMinutes, favor }
    yield { p, setup, sessions: run(p, setup), label: `${name} ${split} ${daysPerWeek}d ${sessionMinutes}min` }
  }
}
const picked = (sessions: Generated[]): Exercise[] => sessions.flatMap(g => g.exercises.map(e => BY_ID[e.exerciseId]))

describe('A1: no level 3 for a beginner while an easier exercise works the muscle', () => {
  it('holds on every kit and split, also after sessions that earn a ladder step', () => {
    for (const { p, setup, sessions, label } of beginners()) {
      const caps = capabilities(effectiveProfile(p, setup))
      for (const ex of picked(sessions).filter(e => e.level === 3)) {
        const easier = EXERCISES.filter(o => o.muscle === ex.muscle && (o.level === 1 || o.level === 2) && canPerform(o, caps))
        expect(easier.map(e => e.id), `${label}: ${ex.id}`).toEqual([])
      }
    }
  })
})

describe('A2: the easier steps come first with light gear', () => {
  it('gives a beginner with one kettlebell walkouts and sliding curls, never Nordic curls', () => {
    const ids = picked(run(bare(['Kettlebell']))).map(e => e.id)
    expect(ids).not.toContain('nordic-curl')
    expect(ids.filter(id => id === 'hamstring-walkout' || id.endsWith('sliding-leg-curl')).length).toBeGreaterThan(0)
  })

  it('does not hold the scapular pull-up back as if it were a pull-up', () => {
    const p: Profile = { ...bare(['Bodyweight'], ['Pull-up bar']), split: 'ppl', daysPerWeek: 6, sessionMinutes: 90 }
    expect(picked(run(p)).map(e => e.id)).toContain('scapular-pull-up')
  })
})

describe('A3: an isolation exercise the lightest dumbbell is too heavy for', () => {
  /** Dumbbell isolation work whose lightest dumbbell is far above what this beginner would start at, with something else to do instead */
  const tooHeavy = (ids: string[]) => ids.filter(id => ['dumbbell-lying-leg-curl', 'dumbbell-curl', 'hammer-curl', 'dumbbell-overhead-extension'].includes(id))

  it('is not picked in a hotel gym', () => {
    for (const { sessions, label } of beginners([['hotel', gym, 'hotel']])) expect(tooHeavy(picked(sessions).map(e => e.id)), label).toEqual([])
  })

  it('is picked when the gym has a light enough dumbbell', () => {
    const light: Profile = { ...bare(['Dumbbell'], ['Bench']), dumbbells: [2, 4, 6, 8, 10] }
    expect(tooHeavy(picked(run(light)).map(e => e.id)).length).toBeGreaterThan(0)
  })
})

describe('A4: a beginner who favours bodyweight', () => {
  it('gets at least 60% bodyweight exercises on every split', () => {
    for (const { sessions, label } of beginners([...GEAR, ['dumbbells and bench', bare(['Dumbbell'], ['Bench']), 'home']], 'bodyweight')) {
      const all = picked(sessions)
      expect(all.filter(e => e.equipment === 'Bodyweight').length / all.length, label).toBeGreaterThanOrEqual(0.6)
    }
  })
})

describe('A5: only owned dumbbells are asked for', () => {
  const lb = (...n: number[]) => n.map(v => toKg(v, 'lb'))
  const home = (dumbbells: number[]): Profile => ({ ...bare(['Dumbbell'], ['Bench']), unit: 'lb', experience: 'Intermediate', dumbbells })

  it('also when the load comes from sessions done with other dumbbells', () => {
    const before = home(lb(10, 15, 20, 25, 30, 35, 40))
    const after = home(lb(12, 27, 41))
    const history: WorkoutRecord[] = []
    for (let seq = 0; seq < 9; seq++) {
      const today = addDays(START, seq * 2)
      const g = generateWorkout({ profile: before, history, seq, today })
      history.unshift({
        id: `r${seq}`, date: today, slotSeq: seq, name: g.day.name, status: 'completed', setup: 'home', minutes: 60, deload: false, extras: [],
        exercises: g.exercises.map(e => ({ ...e, performed: e.planned.map(s => ({ ...s, done: true })) })), startedAt: seq,
      })
    }
    let asked = 0
    for (let seq = 9; seq < 12; seq++) {
      for (const e of generateWorkout({ profile: after, history, seq, today: addDays(START, 20) }).exercises) {
        if (BY_ID[e.exerciseId].equipment !== 'Dumbbell') continue
        for (const s of e.planned.filter(s => s.weight > 0)) {
          asked++
          expect(after.dumbbells, `${e.name}: ${e.why}`).toContain(s.weight)
        }
      }
    }
    expect(asked).toBeGreaterThan(10)
  })
})
