// Ten example people and their first two weeks, written out in plain words for docs/engine-changes.md.
// Used by ten-people.test.ts only.
import type { Extra, Profile, Setup, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { generateWorkout, type Generated } from './generator'
import { DOW } from './schedule'
import { addDays, fmtWeight } from './units'

interface Person {
  name: string
  gear: 'full gym' | 'hotel gym' | 'one kettlebell' | 'no gear'
  setup: Setup
  profile: Profile
}

/** What is compared. Weights are in kg, so the wording can change without the saved weeks changing. */
export interface Session {
  week: number
  day: string
  name: string
  minutes: number
  exercises: { name: string; sets: number; reps: number; weight: number; hold: boolean; rest: number; superset: boolean }[]
  warmUp: string[]
  coolDown: string[]
  finisher: { name: string; minutes: number } | null
  note: string | null
}

const START = '2026-01-05' // a Monday

const GEAR: Record<Person['gear'], { setup: Setup } & Pick<Profile, 'equipment' | 'support'>> = {
  'full gym': {
    setup: 'home', equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'],
    support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'],
  },
  // The hotel setup brings its own dumbbells and bench (kit.ts).
  'hotel gym': { setup: 'hotel', equipment: ['Dumbbell', 'Bodyweight'], support: ['Bench'] },
  'one kettlebell': { setup: 'home', equipment: ['Kettlebell', 'Bodyweight'], support: [] },
  'no gear': { setup: 'home', equipment: ['Bodyweight'], support: [] },
}

function person(name: string, gear: Person['gear'], who: Pick<Profile, 'experience' | 'goal' | 'daysPerWeek' | 'sessionMinutes' | 'bodyweightKg'> & Partial<Profile>): Person {
  const { setup, equipment, support } = GEAR[gear]
  const weekdays = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] }[who.daysPerWeek]
  return { name, gear, setup, profile: { name, unit: 'kg', equipment, support, dumbbells: [], exclusions: [], prefs: {}, weekdays, startedOn: START, ...who } }
}

export const PEOPLE: Person[] = [
  person('Asha', 'full gym', { experience: 'Beginner', goal: 'Build Muscle', daysPerWeek: 3, sessionMinutes: 45, bodyweightKg: 62 }),
  person('Ben', 'no gear', { experience: 'Beginner', goal: 'Lose Fat', daysPerWeek: 3, sessionMinutes: 30, bodyweightKg: 95 }),
  person('Carla', 'one kettlebell', { experience: 'Beginner', goal: 'General Fitness', daysPerWeek: 2, sessionMinutes: 30, bodyweightKg: 70 }),
  person('Dev', 'hotel gym', { experience: 'Beginner', goal: 'Get Stronger', daysPerWeek: 3, sessionMinutes: 60, bodyweightKg: 78 }),
  person('Elena', 'full gym', { experience: 'Intermediate', goal: 'Build Muscle', daysPerWeek: 4, sessionMinutes: 60, bodyweightKg: 66 }),
  person('Femi', 'hotel gym', { experience: 'Intermediate', goal: 'Lose Fat', daysPerWeek: 4, sessionMinutes: 45, bodyweightKg: 88 }),
  person('Grace', 'full gym', { experience: 'Intermediate', goal: 'General Fitness', daysPerWeek: 3, sessionMinutes: 30, bodyweightKg: 100, unit: 'lb', split: 'special' }),
  person('Hiro', 'one kettlebell', { experience: 'Intermediate', goal: 'Get Stronger', daysPerWeek: 3, sessionMinutes: 45, bodyweightKg: 74 }),
  person('Ines', 'full gym', { experience: 'Advanced', goal: 'Get Stronger', daysPerWeek: 5, sessionMinutes: 90, bodyweightKg: 72 }),
  person('Jon', 'no gear', { experience: 'Advanced', goal: 'Build Muscle', daysPerWeek: 6, sessionMinutes: 75, bodyweightKg: 82 }),
]

const namesOf = (extras: Extra[], kind: Extra['kind']) => extras.filter(x => x.kind === kind).map(x => x.name)

function sessionFrom(made: Generated, week: number, day: string): Session {
  const finisher = made.extras.find(x => x.kind === 'finisher')
  return {
    week, day, name: made.day.name, minutes: Math.round(made.seconds / 60),
    exercises: made.exercises.map(e => ({
      name: e.name, sets: e.planned.length, reps: e.planned[0].reps, weight: e.planned[0].weight,
      hold: !!BY_ID[e.exerciseId].hold, rest: e.restSec, superset: e.pair !== undefined,
    })),
    warmUp: namesOf(made.extras, 'warmup'),
    coolDown: namesOf(made.extras, 'mobility'),
    finisher: finisher ? { name: finisher.name, minutes: Math.round(finisher.seconds / 60) } : null,
    note: made.feasibility.status === 'ok' ? null : made.feasibility.reason,
  }
}

/** Two weeks of workouts, each one done exactly as planned before the next is made. */
export function firstTwoWeeks({ profile, setup }: Person): Session[] {
  const history: WorkoutRecord[] = []
  return Array.from({ length: 2 * profile.daysPerWeek }, (_, seq) => {
    const week = Math.floor(seq / profile.daysPerWeek)
    const weekday = profile.weekdays[seq % profile.daysPerWeek]
    const today = addDays(START, week * 7 + weekday)
    const made = generateWorkout({ profile, history, seq, setup, today })
    history.unshift({
      id: `${seq}`, date: today, slotSeq: seq, name: made.day.name, status: 'completed', setup, minutes: profile.sessionMinutes,
      deload: made.deload, startedAt: seq, extras: made.extras,
      exercises: made.exercises.map(e => ({ ...e, performed: e.planned.map(s => ({ ...s, done: true })) })),
    })
    return sessionFrom(made, week + 1, DOW[weekday])
  })
}

interface Line { key: string; text: string }

function linesOf(s: Session, { unit }: Profile): Line[] {
  const named = (key: string, text: string): Line => ({ key, text: `${key}: ${text}` })
  return [
    named('Workout', `${s.name}, about ${s.minutes} min`),
    ...(s.note ? [named('Warning', s.note)] : []),
    ...(s.warmUp.length ? [named('Warm-up', s.warmUp.join(', '))] : []),
    ...s.exercises.map(e => {
      const load = e.weight > 0 ? `at ${fmtWeight(e.weight, unit)}` : 'with bodyweight'
      const work = e.hold ? `${e.sets} holds of ${e.reps} s` : `${e.sets} sets of ${e.reps}`
      return named(e.name, `${work} ${load}, rest ${e.rest} s${e.superset ? ', in a superset' : ''}`)
    }),
    ...(s.coolDown.length ? [named('Cool-down', s.coolDown.join(', '))] : []),
    ...(s.finisher ? [named('Finisher', `${s.finisher.name}, ${s.finisher.minutes} min`)] : []),
  ]
}

interface Row { mark: '' | 'Changed' | 'New' | 'Gone'; before: string; after: string }

/** Lines with the same key are matched in order (longest common run), so an added line doesn't mark the ones after it. */
function compare(before: Line[], after: Line[]): Row[] {
  const common = Array.from({ length: before.length + 1 }, () => Array<number>(after.length + 1).fill(0))
  for (let i = before.length - 1; i >= 0; i--)
    for (let j = after.length - 1; j >= 0; j--)
      common[i][j] = before[i].key === after[j].key ? common[i + 1][j + 1] + 1 : Math.max(common[i + 1][j], common[i][j + 1])
  const rows: Row[] = []
  let i = 0, j = 0
  while (i < before.length || j < after.length) {
    if (before[i] && after[j] && before[i].key === after[j].key) {
      const [was, is] = [before[i++].text, after[j++].text]
      rows.push({ mark: was === is ? '' : 'Changed', before: was, after: is })
    } else if (i < before.length && (j >= after.length || common[i + 1][j] >= common[i][j + 1])) {
      rows.push({ mark: 'Gone', before: before[i++].text, after: '' })
    } else {
      rows.push({ mark: 'New', before: '', after: after[j++].text })
    }
  }
  return rows
}

const cells = (values: string[]) => `|${values.map(v => (v ? ` ${v} ` : ' ')).join('|')}|`
const table = (head: string[], rows: string[][]) => [cells(head), cells(head.map(() => '---')), ...rows.map(cells), '']
const counted = (n: number) => (n ? `${n} ${n === 1 ? 'line' : 'lines'} changed.` : 'No lines changed.')

function about({ profile: p, gear }: Person): string {
  const program = p.split === 'special' ? ', on the gentle program' : ''
  return `${p.experience}, ${p.goal}, ${p.daysPerWeek} days a week, ${p.sessionMinutes} min, ${gear}${program}`
}

function personPage(who: Person, before: Session[], after: Session[]) {
  let changed = 0
  const body = after.flatMap((now, n) => {
    const rows = compare(linesOf(before[n], who.profile), linesOf(now, who.profile))
    changed += rows.filter(r => r.mark).length
    return [
      `### Week ${now.week}, ${now.day}`, '',
      ...table(['', 'Before', 'After'], rows.map(r => [r.mark && `**${r.mark}**`, r.before, r.after])),
    ]
  })
  return { changed, lines: [`## ${who.name}`, '', `${about(who)}. ${counted(changed)}`, '', ...body] }
}

/** The whole page. `before` and `after` hold each person's sessions under their name. */
export function changesPage(people: Person[], before: Record<string, Session[]>, after: Record<string, Session[]>): string {
  const pages = people.map(who => ({ who, ...personPage(who, before[who.name], after[who.name]) }))
  return [
    '# What the engine changes do to ten people',
    '',
    'Each person’s first two weeks: **Before** is the engine as it was before the fixes, **After** is the engine now.',
    'A line that differs is marked **Changed**, **New** or **Gone** in the first column. Every workout is done exactly as planned.',
    '',
    'This page is written by a test, so don’t edit it by hand. To write it again: `npx vitest run src/lib/ten-people.test.ts -u`',
    '',
    ...table(['Person', 'Who', 'Lines changed'], pages.map(p => [p.who.name, about(p.who), `${p.changed}`])),
    ...pages.flatMap(p => p.lines),
  ].join('\n')
}
