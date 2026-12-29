import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Profile, WorkoutRecord } from '../types'
import { trainingCalendar } from './ics'
import { isStretchDay, movedStretchDays, stretchDays, suggestStretchDays, weekStrip, type WeekCell } from './schedule'

const mem = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) })

// Lifts Mon, Tue, Thu, Fri; the week of 2026-01-19 starts on a Monday.
const base: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 4, sessionMinutes: 45, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'], support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'],
  dumbbells: [], exclusions: [], prefs: {}, weekdays: [0, 1, 3, 4], startedOn: '2026-01-05',
}
const withStretch: Profile = { ...base, stretchDays: [2, 5] }   // Wed, Sat
const rec = (date: string, over: Partial<WorkoutRecord> = {}): WorkoutRecord => ({
  id: date + (over.kind ?? ''), date, slotSeq: 0, name: 'Upper A', status: 'completed', setup: 'home', minutes: 45, deload: false,
  startedAt: Date.parse(date + 'T10:00:00'), exercises: [], ...over,
})
const stretch = (date: string) => rec(date, { kind: 'mobility', name: 'Stretch', extras: [{ id: 'breathe', name: 'Slow breathing', kind: 'mobility', seconds: 60, cue: '', done: true }] })
const events = (ics: string) => (ics.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) ?? []).map(e => e.replace(/DTSTAMP:\S+/, ''))

describe('stretch days', () => {
  it('a missing list means no stretch days, so existing profiles are unchanged', () => {
    expect(stretchDays(base)).toEqual([])
    expect(isStretchDay(base, '2026-01-21')).toBe(false)
  })
  it('only off-days count, at most 3, in weekday order', () => {
    expect(stretchDays(withStretch)).toEqual([2, 5])
    expect(stretchDays({ ...base, stretchDays: [6, 0, 2, 5, 2] })).toEqual([2, 5, 6])   // Mon lifts; the 4th day is dropped
    // when lifting moves onto a stretch day, that stretch day drops out
    expect(stretchDays({ ...withStretch, weekdays: [0, 2, 3, 4] })).toEqual([5])
    // fewer weekdays than days per week fall back to the default spread (Mon, Tue, Thu, Fri)
    expect(stretchDays({ ...withStretch, weekdays: [2] })).toEqual([2, 5])
  })
  it('tells which dates are stretch days', () => {
    const week = ['2026-01-19', '2026-01-20', '2026-01-21', '2026-01-22', '2026-01-23', '2026-01-24', '2026-01-25']
    expect(week.filter(d => isStretchDay(withStretch, d))).toEqual(['2026-01-21', '2026-01-24'])
  })
  it('suggests two off-days spread through the week', () => {
    expect(suggestStretchDays([0, 2, 4])).toEqual([1, 5])        // Tue, Sat
    expect(suggestStretchDays([0, 1, 3, 4])).toEqual([2, 5])     // Wed, Sat
    expect(suggestStretchDays([0, 3])).toEqual([1, 4])           // Tue, Fri
    expect(suggestStretchDays([0, 1, 2, 4, 5])).toEqual([3, 6])  // Thu, Sun
    expect(suggestStretchDays([0, 1, 2, 3, 4, 5])).toEqual([6])  // only Sunday is off
  })
  it('a suggestion left as it was moves with the lifting days; picked days stay', () => {
    const fresh = { ...base, daysPerWeek: 3 as const, weekdays: [0, 2, 4], stretchDays: [1, 5] }
    expect(movedStretchDays(fresh, [0, 1, 3, 4])).toEqual({ stretchDays: [2, 5] })
    expect(movedStretchDays({ ...fresh, stretchDays: [6] }, [0, 1, 3, 4])).toEqual({})
    expect(movedStretchDays(base, [0, 2, 4])).toEqual({})
  })
})

describe('week strip', () => {
  it('marks stretch days on rest days and leaves the lifting days exactly as they were', () => {
    const s = { history: [rec('2026-01-19')], cursor: 1 }
    const plain = weekStrip(base, s, '2026-01-20')
    const marked = weekStrip(withStretch, s, '2026-01-20')
    const lift = (c: WeekCell) => ({ date: c.date, dow: c.dow, state: c.state, name: c.name })
    expect(marked.map(lift)).toEqual(plain.map(lift))
    expect(marked.filter(c => c.stretch).map(c => [c.dow, c.state])).toEqual([[2, 'rest'], [5, 'rest']])
    expect(plain.some(c => c.stretch)).toBe(false)
  })
  it('a missed stretch day just passes', () => {
    const week = weekStrip(withStretch, { history: [], cursor: 0 }, '2026-01-23')
    expect(week[2]).toMatchObject({ state: 'rest', stretch: true })
    expect(week[2].stretched).toBeUndefined()
  })
  it('a stretch on a training day does not count as the lift, and the pending lift stays on that day', () => {
    // Tuesday: stretched in the morning, the lift still to do. Before the fix the day read "done: Stretch"
    // and Lower A slid to Thursday while Today still offered it.
    const s = { history: [stretch('2026-01-20'), rec('2026-01-19')], cursor: 1 }
    const week = weekStrip(base, s, '2026-01-20')
    expect(week[1]).toMatchObject({ state: 'today', name: 'Lower A', stretched: true })
    expect(week[3]).toMatchObject({ state: 'upcoming', name: 'Upper B' })
    expect(week.filter(c => c.state === 'done').map(c => c.name)).toEqual(['Upper A'])
  })
  it('a day can show both a lift and a stretch, whichever was saved first', () => {
    const lifted = rec('2026-01-19')
    for (const history of [[stretch('2026-01-19'), lifted], [lifted, stretch('2026-01-19')]]) {
      expect(weekStrip(base, { history, cursor: 1 }, '2026-01-20')[0]).toMatchObject({ state: 'done', name: 'Upper A', stretched: true })
    }
  })
  it('a stretch on a past training day leaves it missed, and on a rest day marks it stretched', () => {
    const week = weekStrip(base, { history: [stretch('2026-01-19'), stretch('2026-01-21')], cursor: 0 }, '2026-01-22')
    expect(week[0]).toMatchObject({ state: 'missed', stretched: true })
    expect(week[2]).toMatchObject({ state: 'rest', stretched: true })
    expect(week[3]).toMatchObject({ state: 'today', name: 'Upper A' })
  })
})

describe('calendar export', () => {
  it('adds each stretch day as its own shorter event', () => {
    const ics = trainingCalendar(withStretch, '18:30', '2026-01-20')
    const ev = events(ics)
    expect(ev.length).toBe(6)
    const str = ev.filter(e => e.includes('SUMMARY:Formitari stretch day'))
    expect(str.length).toBe(2)
    expect(str[0]).toContain('UID:workstep-stretch-2@workstep.local')
    expect(str[0]).toContain('RRULE:FREQ=WEEKLY;BYDAY=WE')
    expect(str[0]).toContain('DTSTART:20260121T183000'); expect(str[0]).toContain('DTEND:20260121T184500')
    expect(str[1]).toContain('RRULE:FREQ=WEEKLY;BYDAY=SA'); expect(str[1]).toContain('DTSTART:20260124T183000')
    expect(str[0]).toContain('DESCRIPTION:Time to stretch')
  })
  it('lifting reminders are the same with or without stretch days', () => {
    const lifts = (p: Profile) => events(trainingCalendar(p, '18:30', '2026-01-20')).filter(e => e.includes('SUMMARY:Formitari training day'))
    expect(lifts(withStretch)).toEqual(lifts(base))
    expect(events(trainingCalendar(base, '18:30', '2026-01-20')).length).toBe(4)
  })
  it('an event ending after midnight ends on the next day', () => {
    const ev = events(trainingCalendar({ ...withStretch, stretchDays: [6] }, '23:50', '2026-01-20'))
    expect(ev.find(e => e.includes('BYDAY=SU'))).toContain('DTEND:20260126T000500')
    expect(ev.find(e => e.includes('BYDAY=MO'))).toContain('DTEND:20260127T005000')
  })
})

describe('the cursor with stretch days', () => {
  beforeEach(() => { mem.clear() })
  it('setting stretch days and stretching on them never moves the cursor', async () => {
    vi.resetModules()
    const { actions, getState } = await import('./store')
    actions.saveProfile(base)
    actions.jumpTo(2)
    actions.patchProfile({ stretchDays: [2, 5] })
    expect(getState().cursor).toBe(2)
    actions.startStretch(stretch('2026-01-21').extras!, 15, 'home'); actions.finishStretch()
    expect(getState().cursor).toBe(2)
    expect(getState().history[0].kind).toBe('mobility')
    actions.patchProfile({ stretchDays: [] })
    expect(getState().cursor).toBe(2)
  })
})
