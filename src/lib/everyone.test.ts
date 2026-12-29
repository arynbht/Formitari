import { describe, expect, it } from 'vitest'
import { BY_ID, EXERCISES } from '../data/exercises'
import { STRETCH_BY_ID } from '../data/stretches'
import type { Exercise, Experience, Goal, Muscle, Profile, Setup, WorkoutExercise, WorkoutRecord } from '../types'
import { generateWorkout, type Generated } from './generator'
import { canPerform, capabilities, effectiveProfile, nextLoad } from './kit'
import { maxLevel } from './mobility'
import { slotsFor } from './plan'
import { addDays } from './units'

type Gear = { name: string; setup: Setup } & Pick<Profile, 'equipment' | 'support' | 'dumbbells'>
const FULL: Gear = {
  name: 'full gym', setup: 'home', dumbbells: [], equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'],
  support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'],
}
const own = (name: string, equipment: Gear['equipment'], support: Gear['support'] = [], dumbbells: number[] = []): Gear =>
  ({ name, setup: 'home', equipment, support, dumbbells })
const GEAR: Gear[] = [
  FULL,
  { ...FULL, name: 'dumbbells only', setup: 'dumbbells' },
  { ...FULL, name: 'hotel', setup: 'hotel' },
  { ...FULL, name: 'bodyweight only', setup: 'bodyweight' },
  own('listed dumbbells and a bench', ['Dumbbell', 'Bodyweight'], ['Bench'], [5, 10, 15, 20]),
  own('bars and a box', ['Bodyweight'], ['Pull-up bar', 'Dip bars', 'Box']),
  own('no gear', ['Bodyweight']),
  own('machines and cables', ['Machine', 'Cable']),
  own('kettlebells', ['Kettlebell']),
  own('barbell, rack and bench', ['Barbell'], ['Rack', 'Bench']),
]
const GOALS: Goal[] = ['Build Muscle', 'Lose Fat', 'Get Stronger', 'General Fitness']
const LEVELS: Experience[] = ['Beginner', 'Intermediate', 'Advanced']
const DAYS: Profile['daysPerWeek'][] = [2, 3, 4, 5, 6]
const LENGTHS = [20, 30, 45, 60, 75, 90]
const WEEKS = 4
const START = '2026-03-02'

/** The six big ones. Arms, calves and core are left out: on two days or in 20 minutes it is time, not gear, that drops them. */
const MAIN: Muscle[] = ['Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings', 'Glutes']
/** Secondary work counts, as it does for the app's weekly volume. */
const worked = (e: Exercise): Muscle[] => [e.muscle, ...e.secondary]

interface Person { label: string; profile: Profile; setup: Setup }

function* everyone(): Generator<Person> {
  for (const [g, gear] of GEAR.entries()) for (const goal of GOALS) for (const experience of LEVELS) for (const daysPerWeek of DAYS) {
    for (const sessionMinutes of LENGTHS) {
      const profile: Profile = {
        name: 'T', goal, experience, daysPerWeek, sessionMinutes, unit: g % 2 ? 'lb' : 'kg', bodyweightKg: 75,
        equipment: gear.equipment, support: gear.support, dumbbells: gear.dumbbells, exclusions: [], prefs: {},
        weekdays: [0, 1, 2, 3, 4, 5].slice(0, daysPerWeek), startedOn: START,
      }
      yield { label: `${gear.name} | ${goal} | ${experience} | ${daysPerWeek}d | ${sessionMinutes}min`, profile, setup: gear.setup }
    }
  }
}

/** The person does every set as planned with plenty left, which is the fastest the weights can climb. */
const logged = (g: Generated, { profile, setup }: Person, seq: number, date: string): WorkoutRecord => ({
  id: `${seq}`, date, slotSeq: seq, name: g.day.name, status: 'completed', setup, minutes: profile.sessionMinutes, deload: g.deload,
  startedAt: seq, extras: g.extras, exercises: g.exercises.map(e => ({ ...e, performed: e.planned.map(s => ({ ...s, done: true, rir: 3 })) })),
})

/**
 * From one session of a lift to the next, the load goes up by at most one step of the kit. The one other way up is a changed
 * rep range, where the load is worked out again and may not ask more of the person than their last best set did.
 */
function jumpTooBig(now: WorkoutExercise, before: WorkoutExercise, p: Profile): boolean {
  const ex = BY_ID[now.exerciseId]
  const { weight, reps } = now.planned[0]
  const last = Math.max(...before.performed.map(s => s.weight))
  const step = ex.equipment === 'Bodyweight' ? last + 2.5 : nextLoad(last, ex, p) ?? last
  if (weight <= step + 0.01) return false
  if (now.basis !== 'transfer') return true
  const best = Math.max(...before.performed.map(s => s.weight * (1 + s.reps / 30)))
  const fair = best / (1 + reps / 30)
  return weight > (nextLoad(fair, ex, p) ?? fair) + 0.01
}

interface Problems { time: string[]; gear: string[]; level: string[]; jump: string[]; muscle: string[] }

function check(person: Person, out: Problems): void {
  const { label, profile, setup } = person
  const kit = effectiveProfile(profile, setup)
  const caps = capabilities(kit)
  const doable = EXERCISES.filter(e => canPerform(e, caps))
  const allowed = MAIN.filter(m => doable.some(e => worked(e).includes(m)))
  const stretchLevel = maxLevel(profile, slotsFor(profile)[0].gentle ?? false)
  const history: WorkoutRecord[] = []
  // A lift's last session anywhere and, under its day's name, on that day: a bodyweight ladder keeps a track per day.
  const previous = new Map<string, WorkoutExercise>()
  for (let week = 0; week < WEEKS; week++) {
    const trained = new Set<Muscle>()
    for (let n = 0; n < profile.daysPerWeek; n++) {
      const seq = week * profile.daysPerWeek + n
      const today = addDays(START, week * 7 + n)
      const g = generateWorkout({ profile, history, seq, setup, today })
      const at = `${label} | week ${week + 1} ${g.day.name}`
      if (g.seconds > profile.sessionMinutes * 60) out.time.push(`${at}: ${g.seconds}s`)
      for (const e of g.exercises) {
        const ex = BY_ID[e.exerciseId]
        worked(ex).forEach(m => trained.add(m))
        if (!canPerform(ex, caps)) out.gear.push(`${at}: ${ex.id}`)
        const load = e.planned[0].weight
        if (ex.equipment === 'Dumbbell' && kit.dumbbells.length && load > 0 && !kit.dumbbells.some(d => Math.abs(d - load) < 0.01)) {
          out.gear.push(`${at}: ${ex.id} at ${load} kg`)
        }
        if (profile.experience === 'Beginner' && ex.level === 3 && doable.some(o => o.muscle === ex.muscle && (o.level === 1 || o.level === 2))) {
          out.level.push(`${at}: ${ex.id}`)
        }
        const tracks = [ex.id, `${g.day.name} ${ex.id}`]
        const before = tracks.flatMap(key => previous.get(key) ?? [])
        if (before.length && before.every(b => jumpTooBig(e, b, kit))) {
          out.jump.push(`${at}: ${ex.id} ${before[0].planned[0].weight} -> ${load} kg (${e.basis})`)
        }
        tracks.forEach(key => previous.set(key, e))
      }
      for (const x of g.extras.filter(x => x.kind === 'mobility' || x.kind === 'warmup')) {
        const s = STRETCH_BY_ID[x.id.replace(/^(warm|cool)-/, '')]
        if (!s.needs.every(need => need === 'wall' || need === 'towel' || caps.has(need))) out.gear.push(`${at}: ${s.id}`)
        if (s.level > stretchLevel) out.level.push(`${at}: ${s.id}`)
      }
      history.unshift(logged(g, person, seq, today))
    }
    for (const m of allowed) if (!trained.has(m)) out.muscle.push(`${label} | week ${week + 1}: no ${m}`)
  }
}

// One pass at load answers every test below, so no single test carries the whole sweep against Vitest's timeout.
const problems: Problems ={ time: [], gear: [], level: [], jump: [], muscle: [] }
let people = 0
for (const person of everyone()) { check(person, problems); people++ }

/** The count, then enough examples to find the cause. */
const none = (list: string[]) => expect(list.length, list.slice(0, 15).join('\n')).toBe(0)

describe('every kind of person, four weeks each', () => {
  it('covers every goal, level, days a week, session length and gear set', () => {
    expect(people).toBe(GEAR.length * GOALS.length * LEVELS.length * DAYS.length * LENGTHS.length)
  })
  it('fits the time', () => none(problems.time))
  it('uses only gear the person has', () => none(problems.gear))
  it('suits their level', () => none(problems.level))
  it('never makes a weight jump by more than the rules allow', () => none(problems.jump))
  it('trains every main muscle each week when the gear allows it', () => none(problems.muscle))
})
