import type { AppState, WorkoutRecord } from '../types'
import { defaultProfile } from '../ui/ProfileFields'
import { generateWorkout } from './generator'
import { suggestStretchDays } from './schedule'
import { addDays, todayISO } from './units'

/** Dev-only: a few weeks of plausible history built by the real generator + progression. */
export function demoState(withSession = false): AppState {
  const today = todayISO()
  const profile = { ...defaultProfile(), name: 'Demo', experience: 'Intermediate' as const, daysPerWeek: 4 as const, sessionMinutes: 60, unit: 'lb' as const,
    bodyweightKg: 80, weekdays: [0, 1, 3, 4], stretchDays: suggestStretchDays([0, 1, 3, 4]), startedOn: addDays(today, -21) }
  const history: WorkoutRecord[] = []
  const dates = [-19, -18, -16, -15, -12, -11, -9, -8, -5, -4, -2].map(n => addDays(today, n))
  dates.forEach((date, i) => {
    const g = generateWorkout({ profile, history, seq: i, today: date })
    history.unshift({
      id: `demo${i}`, date, slotSeq: i, name: g.day.name, status: 'completed', setup: 'home', minutes: 60, deload: false, startedAt: Date.parse(date + 'T17:00:00'), endedAt: Date.parse(date + 'T17:55:00'),
      exercises: g.exercises.map(e => ({ ...e, performed: e.planned.map((s, k) => ({ ...s, reps: k === e.planned.length - 1 && i % 3 === 0 ? s.reps - 1 : s.reps, done: true })) })),
    })
  })
  let current: WorkoutRecord | null = null
  if (withSession) {
    const g = generateWorkout({ profile, history, seq: dates.length, today })
    current = { id: 'live', date: today, slotSeq: dates.length, name: g.day.name, status: 'active', setup: 'home', minutes: 60, deload: false, startedAt: Date.now() - 14 * 60000, exercises: g.exercises }
    current.exercises[0].performed[0].done = true; current.exercises[0].performed[1].done = true
  }
  return { profile, history, current, cursor: dates.length }
}
