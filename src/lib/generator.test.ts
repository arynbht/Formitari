import { describe, expect, it } from 'vitest'
import type { Profile, WorkoutRecord } from '../types'
import { BY_ID, EXERCISES } from '../data/exercises'
import { generateWorkout } from './generator'
import { prescribe } from './progression'
import { paramsFor } from './goals'

const gym: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 4, sessionMinutes: 60, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'],
  support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'], dumbbells: [], exclusions: [], prefs: {},
  weekdays: [0, 1, 3, 4], startedOn: '2026-01-05',
}
const home: Profile = { ...gym, equipment: ['Dumbbell', 'Bodyweight'], support: ['Bench'], experience: 'Beginner', daysPerWeek: 3 }
const TODAY = '2026-02-10'
const gen = (p: Profile, seq: number, minutes?: number, history: WorkoutRecord[] = []) =>
  generateWorkout({ profile: p, history, seq, minutes, today: TODAY })

function record(_day: string, name: string, ids: string[], date: string): WorkoutRecord {
  return {
    id: date + name, date, slotSeq: 0, name, status: 'completed', setup: 'home', minutes: 60, deload: false, startedAt: 0,
    exercises: ids.map(id => ({
      exerciseId: id, name: id, role: 'compound', restSec: 90, basis: 'repeat', why: '',
      planned: [{ weight: 50, reps: 8 }], performed: [{ weight: 50, reps: 8, done: true }],
    })),
  }
}

describe('catalog', () => {
  it('has unique ids and sane tags', () => {
    expect(new Set(EXERCISES.map(e => e.id)).size).toBe(EXERCISES.length)
    for (const e of EXERCISES) if (e.pattern === 'chest_fly') expect(['horizontal_push', 'incline_push']).not.toContain(e.pattern)
  })
})

describe('coverage (F6): primary movements only', () => {
  it('every Push/Upper day has direct triceps work at 60 min', () => {
    for (const [p, seq] of [[{ ...gym, daysPerWeek: 3 } as Profile, 0], [gym, 0], [gym, 2]] as const) {
      const g = gen(p, seq)
      expect(g.feasibility.status).toBe('ok')
      expect(g.exercises.some(e => BY_ID[e.exerciseId].muscle === 'Triceps')).toBe(true)
    }
  })
})

describe('monotonic fit (F5)', () => {
  it('more minutes never means fewer exercises', () => {
    for (const p of [gym, home]) for (let seq = 0; seq < p.daysPerWeek; seq++) {
      let prev = 0
      for (const m of [20, 30, 45, 60, 90]) {
        const n = gen(p, seq, m).exercises.length
        expect(n, `${p.experience} slot ${seq} @${m}`).toBeGreaterThanOrEqual(prev)
        prev = n
      }
    }
  })
  it('stays within the time budget (or at the 3-exercise floor)', () => {
    for (const m of [30, 45, 60]) {
      const g = gen(gym, 0, m)
      expect(g.seconds <= m * 60 + 60 || g.exercises.length <= 3).toBe(true)
    }
  })
})

describe('variety (F1)', () => {
  it('accessories rotate session to session while the lead holds within a block', () => {
    const hist: WorkoutRecord[] = []
    const leads = new Set<string>(), accessories = new Set<string>()
    for (let i = 0; i < 4; i++) {
      const g = gen(gym, 0, 60, hist)
      leads.add(g.exercises[0].exerciseId)
      g.exercises.slice(3).forEach(e => accessories.add(e.exerciseId))
      hist.unshift(record('', g.day.name, g.exercises.map(e => e.exerciseId), `2026-01-${10 + i * 7}`))
    }
    expect(leads.size).toBe(1)
    expect(accessories.size).toBeGreaterThan(4)
  })
  it('rotates the lead after a block', () => {
    const hist: WorkoutRecord[] = []
    const leads: string[] = []
    for (let i = 0; i < 12; i++) {
      const g = gen(gym, 0, 60, hist)
      leads.push(g.exercises[0].exerciseId)
      hist.unshift(record('', g.day.name, g.exercises.map(e => e.exerciseId), `2026-01-${String(10 + i).padStart(2, '0')}`))
    }
    expect(new Set(leads).size).toBeGreaterThan(1)
  })
})

describe('goals (F4)', () => {
  it('each goal produces different rep ranges and rest', () => {
    const ex = BY_ID['back-squat']
    const r = (goal: Profile['goal']) => paramsFor(goal, 'Intermediate', ex, 'lead', 60)
    const all = (['Build Muscle', 'Lose Fat', 'Get Stronger', 'General Fitness'] as const).map(r)
    expect(new Set(all.map(a => a.range.join('-'))).size).toBe(4)
    expect(r('Lose Fat').range[0]).toBeGreaterThan(r('Build Muscle').range[1])
  })
})

describe('honest feasibility', () => {
  it('bodyweight-only pull day is limited, not empty', () => {
    const bw: Profile = { ...gym, equipment: ['Bodyweight'], support: [], daysPerWeek: 3 }
    const g = gen(bw, 1, 30)
    expect(g.exercises.length).toBeGreaterThan(0)
    expect(g.feasibility.status).toBe('limited')
    expect(g.feasibility.alternatives.length).toBeGreaterThan(0)
  })
  it('respects exclusions', () => {
    const g = gen({ ...gym, exclusions: ['barbell-bench-press', 'dumbbell-bench-press', 'machine-chest-press', 'smith-bench-press', 'dumbbell-floor-press', 'push-up', 'incline-push-up'] }, 0)
    expect(g.exercises.map(e => e.exerciseId)).not.toContain('barbell-bench-press')
  })
})

describe('progression', () => {
  const ex = BY_ID['dumbbell-curl']
  const rp = paramsFor('Build Muscle', 'Intermediate', ex, 'isolation', 60)
  const ctx = (history: WorkoutRecord[], deload = false) => ({ profile: gym, history, setup: 'home' as const, today: TODAY, deload })
  const hist = (reps: number[], w = 12, date = '2026-02-08', rir?: number) => [{
    ...record('', 'x', [ex.id], date),
    exercises: [{ exerciseId: ex.id, name: ex.name, role: 'isolation' as const, restSec: 60, basis: 'repeat' as const, why: '',
      planned: reps.map(() => ({ weight: w, reps: 12 })), performed: reps.map(r => ({ weight: w, reps: r, done: true, rir })) }],
  }]
  it('estimates a first-time weight instead of 0', () => {
    const rx = prescribe(ex, 3, rp, ctx([]))
    expect(rx.basis).toBe('estimate'); expect(rx.planned[0].weight).toBeGreaterThan(0)
  })
  it('adds a rep, then a load at the top of the range', () => {
    expect(prescribe(ex, 3, rp, ctx(hist([12, 11, 12]))).basis).toBe('rep-increase')
    const up = prescribe(ex, 3, rp, ctx(hist([15, 15, 15])))
    expect(up.basis).toBe('load-increase'); expect(up.planned[0].weight).toBeGreaterThan(12)
  })
  it('jumps early when the last set was easy', () => {
    expect(prescribe(ex, 3, rp, ctx(hist([13, 13, 13], 12, '2026-02-08', 4))).basis).toBe('easy-jump')
  })
  it('scales comeback by the length of the break', () => {
    const a = prescribe(ex, 3, rp, ctx(hist([12, 12, 12], 20, '2026-01-20')))
    const b = prescribe(ex, 3, rp, ctx(hist([12, 12, 12], 20, '2025-10-01')))
    expect(a.basis).toBe('comeback'); expect(b.basis).toBe('comeback')
    expect(b.planned[0].weight).toBeLessThan(a.planned[0].weight)
  })
  it('transfers strength between variants in a family', () => {
    const bench = BY_ID['dumbbell-bench-press']
    const h = [{ ...record('', 'x', ['barbell-bench-press'], '2026-02-08'),
      exercises: [{ exerciseId: 'barbell-bench-press', name: 'b', role: 'lead' as const, restSec: 150, basis: 'repeat' as const, why: '',
        planned: [{ weight: 100, reps: 5 }], performed: [{ weight: 100, reps: 5, done: true }] }] }]
    const rx = prescribe(bench, 3, paramsFor('Build Muscle', 'Intermediate', bench, 'compound', 60), ctx(h))
    expect(rx.basis).toBe('transfer'); expect(rx.planned[0].weight).toBeGreaterThan(20)
  })
  it('adds load to bodyweight moves at the top of the range', () => {
    const pu = BY_ID['pull-up']; const r = paramsFor('Build Muscle', 'Intermediate', pu, 'compound', 60)
    const h = [{ ...record('', 'x', [pu.id], '2026-02-08'),
      exercises: [{ exerciseId: pu.id, name: 'p', role: 'compound' as const, restSec: 90, basis: 'repeat' as const, why: '',
        planned: [{ weight: 0, reps: 10 }], performed: [{ weight: 0, reps: r.range[1], done: true }] }] }]
    expect(prescribe(pu, 1, r, ctx(h)).basis).toBe('added-load')
  })
})
