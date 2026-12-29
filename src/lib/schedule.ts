import type { AppState, Profile } from '../types'
import { DEFAULT_WEEKDAYS, slotAt } from './plan'
import { addDays, dow } from './units'

export interface WeekCell {
  date: string
  dow: number
  state: 'done' | 'today' | 'upcoming' | 'rest' | 'missed'
  name?: string
  stretch?: boolean      // a stretch day in the plan
  stretched?: boolean    // a stretch session was saved that day
  circuit?: boolean      // a circuit was saved that day
}

export const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const MAX_STRETCH_DAYS = 3
/** A stretch day's session length until Today's time control says otherwise. */
export const STRETCH_DAY_MINUTES = 15

export function trainingDays(p: Profile): number[] {
  const w = [...new Set(p.weekdays)].sort((a, b) => a - b)
  return w.length === p.daysPerWeek ? w : DEFAULT_WEEKDAYS[p.daysPerWeek]
}

/** The stretch days in effect: off-days only, at most 3. A day that has since become a lifting day drops out. */
export function stretchDays(p: Profile): number[] {
  const lifting = new Set(trainingDays(p))
  return [...new Set(p.stretchDays ?? [])].filter(d => Number.isInteger(d) && d >= 0 && d < 7 && !lifting.has(d))
    .sort((a, b) => a - b).slice(0, MAX_STRETCH_DAYS)
}

export const isStretchDay = (p: Profile, date: string) => stretchDays(p).includes(dow(date))

/** Two off-days as far apart in the week as they can be (one when only one day is off), for setup to suggest. */
export function suggestStretchDays(weekdays: number[]): number[] {
  const off = DOW.map((_, d) => d).filter(d => !weekdays.includes(d))
  const gap = (a: number, b: number) => Math.min(b - a, 7 - (b - a))
  let best: number[] = off.slice(0, 1)
  for (let i = 0; i < off.length; i++)
    for (let j = i + 1; j < off.length; j++)
      if (best.length < 2 || gap(off[i], off[j]) > gap(best[0], best[1])) best = [off[i], off[j]]
  return best
}

/** When the lifting days change, stretch days still set to the suggestion move with them; days the user picked stay put. */
export function movedStretchDays(p: Profile, weekdays: number[]): Pick<Profile, 'stretchDays'> {
  return p.stretchDays?.join() === suggestStretchDays(trainingDays(p)).join() ? { stretchDays: suggestStretchDays(weekdays) } : {}
}

/**
 * One scheduler: the slot cursor decides what comes next; weekdays only decide when.
 * The week strip, Today screen and reminders all read this (spec F3).
 * Only lifting sessions fill a day; a stretch session or a circuit marks the day and never moves the lifts.
 */
export function weekStrip(p: Profile, s: Pick<AppState, 'history' | 'cursor'>, today: string): WeekCell[] {
  const monday = addDays(today, -dow(today))
  // Following Custom, each weekday has its own day, so the slot cursor plays no part.
  const own = p.follow === 'custom' ? p.custom?.days : undefined
  const training = new Set(own ? own.flatMap((d, i) => (d.kind === 'workout' ? [i] : [])) : trainingDays(p))
  const stretch = new Set(own ? own.flatMap((d, i) => (d.kind === 'stretch' ? [i] : [])) : stretchDays(p))
  const lifted = new Map<string, string>(), stretched = new Set<string>(), circuits = new Set<string>()
  for (const h of s.history) {
    if (h.status !== 'completed') continue
    if (h.kind === 'mobility') stretched.add(h.date); else if (h.kind === 'circuit') circuits.add(h.date); else lifted.set(h.date, h.name)
  }
  let ahead = 0
  const cells: WeekCell[] = []
  for (let i = 0; i < 7; i++) {
    const date = addDays(monday, i)
    const isTraining = training.has(i)
    const marks = { ...(stretch.has(i) && { stretch: true }), ...(stretched.has(date) && { stretched: true }), ...(circuits.has(date) && { circuit: true }) }
    const finished = lifted.get(date)
    if (finished) { cells.push({ date, dow: i, state: 'done', name: finished, ...marks }); continue }
    if (date < today) { cells.push({ date, dow: i, state: isTraining ? 'missed' : 'rest', ...marks }); continue }
    if (!isTraining) { cells.push({ date, dow: i, state: 'rest', ...marks }); continue }
    const day = own?.[i]
    const name = day?.kind === 'workout' ? day.name : slotAt(p, s.cursor + ahead++).name
    cells.push({ date, dow: i, state: date === today ? 'today' : 'upcoming', name, ...marks })
  }
  return cells
}
