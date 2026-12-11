import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { generateWorkout, type Generated } from './generator'
import { slotsFor } from './plan'
import { addDays } from './units'
import type { Profile, Setup, SplitStyle, WorkoutRecord } from '../types'

const START = '2026-03-02'
const gym: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 4, sessionMinutes: 60, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'],
  support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'], dumbbells: [], exclusions: [], prefs: {},
  weekdays: [0, 1, 3, 4], startedOn: '2026-01-05',
}

/** Generates `weeks` weeks of sessions in a row, each one logged as done before the next is built. */
function run(p: Profile, weeks = 1, setup: Setup = 'home'): Generated[] {
  const history: WorkoutRecord[] = []
  const out: Generated[] = []
  const n = p.daysPerWeek * weeks
  for (let seq = 0; seq < n; seq++) {
    const today = addDays(START, Math.floor((seq * 7) / p.daysPerWeek))
    const g = generateWorkout({ profile: p, history, seq, setup, today })
    out.push(g)
    history.unshift({
      id: `r${seq}`, date: today, slotSeq: seq, name: g.day.name, status: 'completed', setup, minutes: p.sessionMinutes,
      deload: g.deload, exercises: g.exercises, extras: g.extras, startedAt: seq,
    })
  }
  return out
}

/** What a workout is made of: the day, each exercise and its role in run order, and the warm-up and cool-down picks. */
const shape = (g: Generated) => `${g.day.name}:${g.exercises.map(e => `${e.exerciseId}/${e.role}`).join(',')}|${g.extras.map(x => x.id).join(',')}`
const digest = (gs: Generated[]) => createHash('sha256').update(gs.map(shape).join('\n')).digest('hex').slice(0, 16)

const split = (s: SplitStyle, daysPerWeek: Profile['daysPerWeek']) => ({ split: s, daysPerWeek })
/** Fixed profiles for the A3 snapshot. The digests below were taken on develop before favor and tight spots existed. */
const A3_PROFILES: [string, Profile][] = [
  ['gym 4d 60 int', gym],
  ['gym 3d 45 beg fat', { ...gym, ...split('auto', 3), sessionMinutes: 45, experience: 'Beginner', goal: 'Lose Fat' }],
  ['gym ppl 75 adv strong', { ...gym, ...split('ppl', 6), sessionMinutes: 75, experience: 'Advanced', goal: 'Get Stronger' }],
  ['gym full-body 30 gen', { ...gym, ...split('full-body', 2), sessionMinutes: 30, goal: 'General Fitness' }],
  ['gym 5d 90 prefs', { ...gym, ...split('auto', 5), sessionMinutes: 90, prefs: { 'back-squat': 'less', 'push-up': 'more' }, exclusions: ['deadlift'] }],
  ['home dumbbells 3d 45', { ...gym, ...split('auto', 3), sessionMinutes: 45, equipment: ['Dumbbell', 'Bodyweight'], support: ['Bench'] }],
  ['bodyweight 3d 45', { ...gym, ...split('auto', 3), sessionMinutes: 45, equipment: ['Bodyweight'], support: [] }],
  ['special 3d 45 beg', { ...gym, ...split('special', 3), sessionMinutes: 45, experience: 'Beginner' }],
]
const A3_SETUPS: Setup[] = ['home', 'hotel', 'bodyweight']
const A3_DIGESTS: Record<string, string> = {
  'gym 4d 60 int home': '03f5c1dfe79ac515',
  'gym 4d 60 int hotel': '7fe0843bd0dfbbc9',
  'gym 4d 60 int bodyweight': '026ab588540cafa9',
  'gym 3d 45 beg fat home': '3911535615a20324',
  'gym 3d 45 beg fat hotel': 'e614920cf1b961df',
  'gym 3d 45 beg fat bodyweight': 'ca0841d8310b330c',
  'gym ppl 75 adv strong home': 'd2ba6ad2782c3d9c',
  'gym ppl 75 adv strong hotel': 'bdd36b9d26da4f0d',
  'gym ppl 75 adv strong bodyweight': 'f2bf3bfcce7df4a5',
  'gym full-body 30 gen home': '1dc5939c09ced1c7',
  'gym full-body 30 gen hotel': 'f27cfdb7f0e7db75',
  'gym full-body 30 gen bodyweight': '08ad4bf5ef698128',
  'gym 5d 90 prefs home': '4bb5128385ace2be',
  'gym 5d 90 prefs hotel': 'cda1001d46e22f66',
  'gym 5d 90 prefs bodyweight': '401c5bf06e85c095',
  'home dumbbells 3d 45 home': '88b3bab03dc501bd',
  'home dumbbells 3d 45 hotel': '88b3bab03dc501bd',
  'home dumbbells 3d 45 bodyweight': '73e2cf9bf3d6e830',
  'bodyweight 3d 45 home': '73e2cf9bf3d6e830',
  'bodyweight 3d 45 hotel': '88b3bab03dc501bd',
  'bodyweight 3d 45 bodyweight': '73e2cf9bf3d6e830',
  'special 3d 45 beg home': '064e419e7085bc13',
  'special 3d 45 beg hotel': '1939978ef762d845',
  'special 3d 45 beg bodyweight': '2df676bbdf1b618c',
}

describe('A3: without a preference, nothing changes', () => {
  it('generates the same workouts as before, for fixed profiles and seeds', () => {
    const got: Record<string, string> = {}
    for (const [label, p] of A3_PROFILES) for (const setup of A3_SETUPS) got[`${label} ${setup}`] = digest(run(p, 2, setup))
    expect(got).toEqual(A3_DIGESTS)
  })
})
