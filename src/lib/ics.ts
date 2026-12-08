import type { Profile } from '../types'
import { trainingDays } from './schedule'
import { addDays, dow, todayISO } from './units'

const BYDAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']

/** A weekly-repeating calendar file with a reminder, so reminders work without a server. */
export function trainingCalendar(p: Profile, time = '18:00', today = todayISO()): string {
  const [hh, mm] = time.split(':')
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//WorkStep//EN', 'CALSCALE:GREGORIAN']
  for (const d of trainingDays(p)) {
    let date = today
    for (let i = 0; i < 7 && dow(date) !== d; i++) date = addDays(date, 1)
    const day = date.replace(/-/g, '')
    lines.push('BEGIN:VEVENT', `UID:workstep-${d}@workstep.local`, `DTSTAMP:${stamp}`,
      `DTSTART:${day}T${hh}${mm}00`, `DTEND:${day}T${String((Number(hh) + 1) % 24).padStart(2, '0')}${mm}00`,
      `RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[d]}`, 'SUMMARY:WorkStep training day', 'DESCRIPTION:Open WorkStep for today\'s workout.',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Time to train', 'TRIGGER:-PT15M', 'END:VALARM', 'END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.join('\r\n')
}
