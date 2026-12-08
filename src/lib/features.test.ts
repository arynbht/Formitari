import { describe, expect, it } from 'vitest'
import type { AppState, Profile, WorkoutRecord } from '../types'
import { BY_ID, EXERCISES } from '../data/exercises'
import { generateWorkout } from './generator'
import { mergeStates } from './merge'
import { importCsv } from './importCsv'
import { describePlates } from './plates'
import { freshnessOffer } from './recovery'
import { weeklyReview } from './review'
import { trainingCalendar } from './ics'
import { checkIn, planNumbers } from './weightloss'
import { rampSets } from './warmup'
import type { WeightPlan } from '../types'

const gym: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 4, sessionMinutes: 45, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'], support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'],
  dumbbells: [], exclusions: [], prefs: {}, weekdays: [0, 1, 3, 4], startedOn: '2026-01-05',
}
const rec = (id: string, date: string, ex: string[], over: Partial<WorkoutRecord> = {}): WorkoutRecord => ({
  id, date, slotSeq: 0, name: 'Upper A', status: 'completed', setup: 'home', minutes: 45, deload: false, startedAt: Date.parse(date + 'T10:00:00'), endedAt: Date.parse(date + 'T11:00:00'),
  exercises: ex.map(e => ({ exerciseId: e, name: e, role: 'compound' as const, restSec: 90, basis: 'repeat' as const, why: '', planned: [{ weight: 50, reps: 8 }], performed: [{ weight: 50, reps: 8, done: true }] })), ...over,
})

describe('catalog part 2 tag fixes', () => {
  it('has unique ids and no tag regressions', () => {
    expect(new Set(EXERCISES.map(e => e.id)).size).toBe(EXERCISES.length)
    expect(EXERCISES.length).toBeGreaterThan(150)
    for (const e of EXERCISES) {
      if (/fly|flye/i.test(e.name)) expect(['horizontal_push', 'incline_push', 'vertical_push']).not.toContain(e.pattern)
      if (/upright row/i.test(e.name)) expect(e.pattern).toBe('upright_row')
      if (/split squat/i.test(e.name)) expect(e.pattern).toBe('lunge')
    }
    for (const id of ['standing-barbell-calf-raise', 'rocking-standing-calf-raise']) expect(BY_ID[id].needs).toContain('rack')
  })
  it('upright rows never fill a pulling slot', () => {
    for (let seq = 0; seq < 4; seq++) for (const e of generateWorkout({ profile: gym, history: [], seq, today: '2026-01-20' }).exercises) expect(BY_ID[e.exerciseId].pattern).not.toBe('upright_row')
  })
})

describe('supersets', () => {
  it('pair only isolation exercises that share no muscle, never for beginners or past 45 min', () => {
    const g = generateWorkout({ profile: { ...gym, sessionMinutes: 30 }, history: [], seq: 0, today: '2026-01-20' })
    const pairs = g.exercises.filter(e => e.pair !== undefined)
    expect(pairs.length % 2).toBe(0)
    for (const e of pairs) expect(e.role).toBe('isolation')
    expect(generateWorkout({ profile: { ...gym, experience: 'Beginner', sessionMinutes: 30 }, history: [], seq: 0, today: '2026-01-20' }).exercises.some(e => e.pair)).toBe(false)
    expect(generateWorkout({ profile: gym, history: [], seq: 0, minutes: 60, today: '2026-01-20' }).exercises.some(e => e.pair)).toBe(false)
  })
  it('stay monotonic across lengths, including the 45 to 60 boundary', () => {
    for (let seq = 0; seq < 4; seq++) { let prev = 0; for (const m of [20, 30, 45, 60, 90]) { const n = generateWorkout({ profile: gym, history: [], seq, minutes: m, today: '2026-01-20' }).exercises.length; expect(n).toBeGreaterThanOrEqual(prev); prev = n } }
  })
})

describe('helpers', () => {
  it('plate maths', () => {
    expect(describePlates(100, 'kg')).toBe('Per side: 25 + 15')
    expect(describePlates(20, 'kg')).toMatch(/Bar only/)
    expect(describePlates(135 * 0.45359237, 'lb')).toBe('Per side: 45')
    expect(describePlates(10, 'kg')).toBeNull()
  })
  it('ramp sets are lighter than the working load and skipped when light', () => {
    const r = rampSets(BY_ID['back-squat'], 100, gym)
    expect(r.length).toBe(2); expect(r.every(x => x.weight < 100)).toBe(true)
    expect(rampSets(BY_ID['back-squat'], 20, gym)).toEqual([])
  })
  it('weekly review flags a PR and a high-volume week', () => {
    const base = [rec('a', '2026-01-05', ['barbell-bench-press']), rec('b', '2026-01-12', ['barbell-bench-press'])]
    const big = rec('c', '2026-01-19', ['barbell-bench-press'])
    big.exercises[0].performed = Array.from({ length: 30 }, () => ({ weight: 60, reps: 8, done: true }))
    const r = weeklyReview([big, ...base], '2026-01-20')
    expect(r.prs).toBe(1); expect(r.highVolume).toBe(true)
  })
  it('offers a fresher day when the next lead muscles are recovering', () => {
    const now = Date.parse('2026-01-20T12:00:00')
    const h = [rec('x', '2026-01-19', ['back-squat', 'romanian-deadlift'], { endedAt: now - 20 * 3_600_000 })]
    const offer = freshnessOffer(gym, 1, h, now)           // slot 1 = Lower A
    expect(offer?.because.length).toBeGreaterThan(0)
    expect(offer && offer.ahead).toBeGreaterThan(0)
    expect(freshnessOffer(gym, 1, [], now)).toBeNull()
  })
  it('builds a weekly calendar with one event per training day', () => {
    const ics = trainingCalendar(gym, '18:30', '2026-01-20')
    expect(ics.match(/BEGIN:VEVENT/g)?.length).toBe(4)
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO'); expect(ics).toContain('TRIGGER:-PT15M')
  })
})

describe('csv import', () => {
  it('groups sets by day, converts units, reports unknown exercises', () => {
    const csv = 'Date,Exercise Name,Weight (lb),Reps\n2026-01-05,Barbell Bench Press,135,8\n2026-01-05,Barbell Bench Press,135,7\n2026-01-05,Mystery Machine,50,10\n2026-01-07,Back Squat,"225",5\n'
    const r = importCsv(csv, 'kg')
    expect(r.records.length).toBe(2); expect(r.imported).toBe(3); expect(r.unmatched).toEqual(['Mystery Machine'])
    expect(r.records.find(x => x.date === '2026-01-05')!.exercises[0].performed[0].weight).toBeCloseTo(61.23, 1)
    expect(importCsv('foo,bar\n1,2', 'kg').error).toBeTruthy()
  })
})

describe('sync merge', () => {
  const a: AppState = { profile: gym, history: [rec('1', '2026-01-05', ['back-squat'])], current: null, cursor: 1, updatedAt: 100 }
  const b: AppState = { profile: { ...gym, goal: 'Get Stronger' }, history: [rec('2', '2026-01-06', ['deadlift'])], current: null, cursor: 1, updatedAt: 200, bodyLog: [{ date: '2026-01-06', kg: 80 }] }
  it('keeps work from both devices and settings from the newer one', () => {
    const m = mergeStates(a, b)
    expect(m.history.map(h => h.id).sort()).toEqual(['1', '2'])
    expect(m.profile?.goal).toBe('Get Stronger'); expect(m.bodyLog?.length).toBe(1)
    expect(mergeStates(b, a).history.length).toBe(2)
  })
  it('does not double-count the same workout and takes the larger cursor', () => {
    const m = mergeStates({ ...a, cursor: 3 }, { ...a, cursor: 2, updatedAt: 150 })
    expect(m.history.length).toBe(1); expect(m.cursor).toBe(3)
  })
})

describe('weight-loss plan safety', () => {
  const plan: WeightPlan = { sex: 'female', age: 35, heightCm: 165, activity: 'light', startKg: 80, targetKg: 68, weeklyPct: 0.75, startDate: '2026-01-05' }
  it('produces sane numbers', () => {
    const n = planNumbers(plan, 80, '2026-01-05')
    expect(n.ok).toBe(true); expect(n.calories).toBeLessThan(n.tdee); expect(n.calories).toBeGreaterThanOrEqual(1200)
    expect(n.weeklyKg).toBeLessThanOrEqual(0.8 * 1.01); expect(n.proteinG).toBeGreaterThan(100)
  })
  it('refuses minors, underweight targets and gains', () => {
    expect(planNumbers({ ...plan, age: 16 }, 80, '2026-01-05').ok).toBe(false)
    expect(planNumbers({ ...plan, targetKg: 45 }, 80, '2026-01-05').errors.join(' ')).toMatch(/underweight/)
    expect(planNumbers({ ...plan, targetKg: 85 }, 80, '2026-01-05').ok).toBe(false)
  })
  it('never goes below the calorie floor, and clamps the pace', () => {
    const small = planNumbers({ ...plan, activity: 'low', weeklyPct: 5, targetKg: 52 }, 55, '2026-01-05')
    expect(small.calories).toBeGreaterThanOrEqual(1200); expect(small.warnings.length).toBeGreaterThan(0)
  })
  it('check-in flags too slow and too fast, and waits for data', () => {
    const n = planNumbers(plan, 80, '2026-01-05')
    const log = (a: number, b: number) => [...[0, 1, 2].map(i => ({ date: `2026-01-${String(30 - i).padStart(2, '0')}`, kg: a })), ...[0, 1, 2].map(i => ({ date: `2026-01-${String(14 - i).padStart(2, '0')}`, kg: b }))]
    expect(checkIn(plan, n, [], '2026-01-30').title).toBe('Keep logging')
    expect(checkIn(plan, n, log(80, 80.2), '2026-01-30').title).toBe('Slower than planned')
    expect(checkIn(plan, n, log(76, 80), '2026-01-30').title).toBe('Losing faster than planned')
    expect(checkIn(plan, n, log(79.2, 80.4), '2026-01-30').tone).toBe('ok')
  })
  it('fat-loss plan adds a finisher and a cool-down to a 45 min workout', () => {
    const g = generateWorkout({ profile: gym, history: [], seq: 0, today: '2026-01-20', weightPlan: plan })
    expect(g.extras.some(x => x.kind === 'finisher')).toBe(true); expect(g.extras.some(x => x.kind === 'mobility')).toBe(true)
    expect(g.seconds).toBeLessThanOrEqual(45 * 60 + 90)
  })
})
