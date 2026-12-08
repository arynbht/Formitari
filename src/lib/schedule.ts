import type { AppState, Profile } from '../types'
import { DEFAULT_WEEKDAYS, slotAt } from './plan'
import { addDays, dow } from './units'

export interface WeekCell {
  date: string
  dow: number
  state: 'done' | 'today' | 'upcoming' | 'rest' | 'missed'
  name?: string
}

export const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function trainingDays(p: Profile): number[] {
  const w = [...new Set(p.weekdays)].sort((a, b) => a - b)
  return w.length === p.daysPerWeek ? w : DEFAULT_WEEKDAYS[p.daysPerWeek]
}

/**
 * One scheduler: the slot cursor decides what comes next; weekdays only decide when.
 * The week strip, Today screen and (future) reminders all read this (spec F3).
 */
export function weekStrip(p: Profile, s: Pick<AppState, 'history' | 'cursor'>, today: string): WeekCell[] {
  const monday = addDays(today, -dow(today))
  const training = new Set(trainingDays(p))
  const doneBy = new Map(s.history.filter(h => h.status === 'completed').map(h => [h.date, h.name]))
  let ahead = 0
  const cells: WeekCell[] = []
  for (let i = 0; i < 7; i++) {
    const date = addDays(monday, i)
    const isTraining = training.has(i)
    const finished = doneBy.get(date)
    if (finished) { cells.push({ date, dow: i, state: 'done', name: finished }); continue }
    if (date < today) { cells.push({ date, dow: i, state: isTraining ? 'missed' : 'rest' }); continue }
    if (!isTraining) { cells.push({ date, dow: i, state: 'rest' }); continue }
    cells.push({ date, dow: i, state: date === today ? 'today' : 'upcoming', name: slotAt(p, s.cursor + ahead).name })
    ahead++
  }
  return cells
}
