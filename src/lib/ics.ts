import type { Profile } from '../types'
import { STRETCH_DAY_MINUTES, stretchDays, trainingDays } from './schedule'
import { addDays, dow, todayISO } from './units'

const BYDAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']

/** A local date-time `minutes` after `date` at hh:mm, as an iCalendar floating time. */
function at(date: string, hh: string, mm: string, minutes = 0): string {
  const t = new Date(`${date}T${hh}:${mm}:00`)
  t.setMinutes(t.getMinutes() + minutes)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${t.getFullYear()}${p(t.getMonth() + 1)}${p(t.getDate())}T${p(t.getHours())}${p(t.getMinutes())}00`
}

/** A name the user typed, as iCalendar text. */
const text = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r\n|\r|\n/g, '\\n')

/** A weekly-repeating calendar file with a reminder, so reminders work without a server. Stretch days get their own, shorter events.
 *  Following Custom, the days are the user's own and each workout carries its name. */
export function trainingCalendar(p: Profile, time = '18:00', today = todayISO()): string {
  const [hh, mm] = time.split(':')
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Formitari//EN', 'CALSCALE:GREGORIAN']
  const event = (d: number, uid: string, minutes: number, summary: string, description: string, alarm: string) => {
    let date = today
    for (let i = 0; i < 7 && dow(date) !== d; i++) date = addDays(date, 1)
    lines.push('BEGIN:VEVENT', `UID:${uid}@workstep.local`, `DTSTAMP:${stamp}`,
      `DTSTART:${at(date, hh, mm)}`, `DTEND:${at(date, hh, mm, minutes)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[d]}`, `SUMMARY:${summary}`, `DESCRIPTION:${description}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${alarm}`, 'TRIGGER:-PT15M', 'END:VALARM', 'END:VEVENT')
  }
  const own = p.follow === 'custom' ? p.custom?.days : undefined
  const training: [number, string][] = own
    ? own.flatMap((d, i) => (d.kind === 'workout' ? [[i, `Formitari: ${text(d.name)}`]] : []))
    : trainingDays(p).map(d => [d, 'Formitari training day'])
  const stretch = own ? own.flatMap((d, i) => (d.kind === 'stretch' ? [i] : [])) : stretchDays(p)
  for (const [d, summary] of training) event(d, `workstep-${d}`, 60, summary, 'Open Formitari for today\'s workout.', 'Time to train')
  for (const d of stretch) event(d, `workstep-stretch-${d}`, STRETCH_DAY_MINUTES, 'Formitari stretch day', 'Open Formitari for today\'s stretch session.', 'Time to stretch')
  lines.push('END:VCALENDAR')
  return lines.join('\r\n')
}
