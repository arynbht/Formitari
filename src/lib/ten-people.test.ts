import { describe, expect, it } from 'vitest'
// Recorded once from the engine as it was before the overhaul's fixes. It is the "before" of the page: never record it again.
import saved from '../../docs/engine-before.json'
import { changesPage, firstTwoWeeks, PEOPLE, type Session } from './ten-people'

const before: Record<string, Session[]> = saved
const after = () => Object.fromEntries(PEOPLE.map(p => [p.name, firstTwoWeeks(p)]))

describe('ten people', () => {
  it('cover every level, every goal, 30 to 90 minutes and four kinds of gear', () => {
    expect(new Set(PEOPLE.map(p => p.name)).size).toBe(10)
    expect(new Set(PEOPLE.map(p => p.profile.experience))).toEqual(new Set(['Beginner', 'Intermediate', 'Advanced']))
    expect(new Set(PEOPLE.map(p => p.profile.goal))).toEqual(new Set(['Build Muscle', 'Lose Fat', 'Get Stronger', 'General Fitness']))
    const minutes = PEOPLE.map(p => p.profile.sessionMinutes)
    expect([Math.min(...minutes), Math.max(...minutes)]).toEqual([30, 90])
    expect(new Set(PEOPLE.map(p => p.gear))).toEqual(new Set(['full gym', 'hotel gym', 'one kettlebell', 'no gear']))
  })

  it('have their first two weeks saved from before', () => {
    expect(Object.keys(before)).toEqual(PEOPLE.map(p => p.name))
    for (const p of PEOPLE) expect(before[p.name], p.name).toHaveLength(2 * p.profile.daysPerWeek)
  })
})

describe('the page of engine changes', () => {
  const person = PEOPLE[0]
  const session: Session = {
    week: 1, day: 'Monday', name: 'Full Body A', minutes: 30,
    exercises: [
      { name: 'Squat', sets: 3, reps: 8, weight: 40, hold: false, rest: 120, superset: false },
      { name: 'Row', sets: 3, reps: 10, weight: 20, hold: false, rest: 90, superset: false },
      { name: 'Plank', sets: 2, reps: 30, weight: 0, hold: true, rest: 60, superset: false },
    ],
    warmUp: [], coolDown: ['Couch stretch'], finisher: null, note: null,
  }
  const page = (now: Session) => changesPage([person], { [person.name]: [session] }, { [person.name]: [now] })
  const [squat, row, plank] = session.exercises

  it('marks nothing when nothing changed', () => {
    expect(page(session)).not.toMatch(/\| \*\*/)
    expect(page(session)).toContain('No lines changed.')
  })

  it('marks a changed line, and only that one', () => {
    const text = page({ ...session, exercises: [{ ...squat, weight: 45 }, row, plank] })
    expect(text).toContain('| **Changed** | Squat: 3 sets of 8 at 40 kg, rest 120 s | Squat: 3 sets of 8 at 45 kg, rest 120 s |')
    expect(text.match(/\| \*\*/g)).toHaveLength(1)
    expect(text).toContain('1 line changed.')
  })

  it('marks an added and a dropped exercise without marking the ones that only moved', () => {
    const curl = { ...row, name: 'Curl' }
    const text = page({ ...session, exercises: [curl, squat, plank] })
    expect(text).toContain('| **New** | | Curl: 3 sets of 10 at 20 kg, rest 90 s |')
    expect(text).toContain('| **Gone** | Row: 3 sets of 10 at 20 kg, rest 90 s | |')
    expect(text.match(/\| \*\*/g)).toHaveLength(2)
  })

  // A failure here means the engine now gives these people something else.
  it('is up to date (to write it again: npx vitest run src/lib/ten-people.test.ts -u)', async () => {
    await expect(changesPage(PEOPLE, before, after())).toMatchFileSnapshot('../../docs/engine-changes.md')
  })
})
