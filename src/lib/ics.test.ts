import { describe, expect, it } from 'vitest'
import type { CustomDay, Profile } from '../types'
import { trainingCalendar } from './ics'

const profile: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 3, sessionMinutes: 45, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Bodyweight'], support: [], dumbbells: [], exclusions: [], prefs: {}, weekdays: [0, 2, 4], startedOn: '2026-01-05',
}
const rest: CustomDay = { kind: 'rest' }
const days: CustomDay[] = [
  rest,
  { kind: 'workout', name: 'Push day', exercises: [] },
  { kind: 'stretch' },
  rest, rest,
  { kind: 'workout', name: 'Legs, back; core\\more', exercises: [] },
  rest,
]
const events = (p: Profile) => trainingCalendar(p, '07:30', '2026-02-09').split('BEGIN:VEVENT').slice(1).map(e => ({
  days: /BYDAY=(\w+)/.exec(e)![1],
  summary: /SUMMARY:(.*)\r/.exec(e)![1],
  start: /DTSTART:(\w+)/.exec(e)![1],
}))

describe('trainingCalendar', () => {
  it('has Auto’s training days', () => {
    expect(events(profile).map(e => e.days)).toEqual(['MO', 'WE', 'FR'])
  })

  it('has the custom days with their names while the custom week is followed', () => {
    expect(events({ ...profile, follow: 'custom', custom: { days, editedAt: 1 } })).toEqual([
      { days: 'TU', summary: 'Formitari: Push day', start: '20260210T073000' },
      { days: 'SA', summary: 'Formitari: Legs\\, back\\; core\\\\more', start: '20260214T073000' },
      { days: 'WE', summary: 'Formitari stretch day', start: '20260211T073000' },
    ])
  })

  it('keeps the identity its events have always had, so importing again replaces them', () => {
    const uids = trainingCalendar({ ...profile, follow: 'custom', custom: { days, editedAt: 1 } }).match(/(?<=UID:).*(?=\r)/g)
    expect(uids).toEqual(['workstep-1@workstep.local', 'workstep-5@workstep.local', 'workstep-stretch-2@workstep.local'])
  })

  it('goes back to Auto’s days when Auto is followed', () => {
    expect(events({ ...profile, follow: 'auto', custom: { days, editedAt: 1 } }).map(e => e.days)).toEqual(['MO', 'WE', 'FR'])
  })
})
