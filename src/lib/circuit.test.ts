import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Experience, Profile, Setup, SplitStyle, StationGroup, WorkoutExercise, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import {
  CIRCUIT_MINUTES, FLOOR, JUMPS, LOAD_SHARE, READY_SEC, ROUND_REST, STATION_TIME,
  circuitDoneSeconds, circuitItems, circuitSeconds, generateCircuit, restAfter, type CircuitInput, type GeneratedCircuit,
} from './circuit'
import { weekMovement } from './foundation'
import { generateWorkout } from './generator'
import { paramsFor, roleOf } from './goals'
import { canPerform, capabilities, effectiveProfile, increment } from './kit'
import { ladderStep } from './ladder'
import { slotsFor } from './plan'
import { bestSet } from './pr'
import { prescribe } from './progression'
import { recovering } from './recovery'
import { weeklyReview } from './review'
import { weekStrip } from './schedule'
import { e1rmSeries, lastSessionOf, weeklyVolume, weekStreak } from './stats'
import { muscleStrength } from './strength'
import { addDays } from './units'

const TODAY = '2026-03-11'
const gym: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 4, sessionMinutes: 60, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'],
  support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'], dumbbells: [], exclusions: [], prefs: {},
  weekdays: [0, 1, 3, 4], startedOn: '2026-01-05',
}
const gentle: Profile = { ...gym, split: 'special', daysPerWeek: 3, weekdays: [0, 2, 4] }
const EXPERIENCES: Experience[] = ['Beginner', 'Intermediate', 'Advanced']
/** Full gym, dumbbells only and bodyweight only (the hotel kit rides along). */
const KITS: Setup[] = ['home', 'dumbbells', 'hotel', 'bodyweight']
const DAYS = [0, 1, 2, 3, 4, 5, 6].map(d => addDays(TODAY, d))

const circuit = (o: Partial<CircuitInput> & { p?: Partial<Profile> } = {}): GeneratedCircuit =>
  generateCircuit({ profile: { ...gym, ...o.p }, setup: o.setup ?? 'home', minutes: o.minutes ?? 20, history: o.history ?? [], today: o.today ?? TODAY })

/** Every circuit for a profile across kits, experience, lengths and a week of dates, with a label. */
function* every(base: Profile): Generator<{ c: GeneratedCircuit; input: CircuitInput; label: string }> {
  for (const setup of KITS) for (const experience of EXPERIENCES) for (const minutes of CIRCUIT_MINUTES) for (const today of DAYS) {
    const input: CircuitInput = { profile: { ...base, experience }, setup, minutes, history: [], today }
    yield { c: generateCircuit(input), input, label: `${base.split ?? 'auto'} ${setup} ${experience} ${minutes} ${today}` }
  }
}
const groups = (c: GeneratedCircuit) => c.stations.map(s => s.group)
const count = (c: GeneratedCircuit, g: StationGroup) => groups(c).filter(x => x === g).length

describe('A1: generateCircuit', () => {
  it('covers lower body, push, pull or hinge, core and conditioning on every kit, with a sixth of lower body or conditioning', () => {
    let sixes = 0
    for (const { c, label } of every(gym)) {
      expect(c.missing, label).toEqual([])
      expect(c.stations.length, label).toBeGreaterThanOrEqual(5); expect(c.stations.length, label).toBeLessThanOrEqual(6)
      for (const g of ['push', 'pull', 'core'] as StationGroup[]) expect(count(c, g), `${label} ${g}`).toBe(1)
      expect(count(c, 'lower'), label).toBeGreaterThanOrEqual(1); expect(count(c, 'conditioning'), label).toBeGreaterThanOrEqual(1)
      expect(count(c, 'lower') + count(c, 'conditioning'), label).toBe(c.stations.length - 3)
      if (c.stations.length === 6) sixes++
    }
    expect(sixes).toBeGreaterThan(0)
  })

  it('takes each station from the group’s patterns and from what the day’s kit allows, never two of a family', () => {
    const PATTERNS: Record<StationGroup, string[]> = {
      lower: ['squat', 'lunge', 'knee_extension'], push: ['horizontal_push', 'incline_push', 'vertical_push'],
      pull: ['horizontal_pull', 'vertical_pull', 'hinge'], core: ['core_flexion', 'core_stability'], conditioning: ['conditioning'],
    }
    for (const { c, input, label } of every(gym)) {
      const caps = capabilities(effectiveProfile(input.profile, input.setup))
      const exs = c.stations.map(s => BY_ID[s.exerciseId])
      for (const [i, ex] of exs.entries()) {
        expect(PATTERNS[c.stations[i].group], `${label} ${ex.id}`).toContain(ex.pattern)
        expect(canPerform(ex, caps), `${label} ${ex.id}`).toBe(true)
        expect(['Dumbbell', 'Kettlebell', 'Bodyweight'], `${label} ${ex.id}`).toContain(ex.equipment)
        expect(ex.level ?? 1, `${label} ${ex.id}`).toBeLessThanOrEqual(2)
      }
      expect(new Set(exs.map(e => e.family)).size, label).toBe(exs.length)
      if (input.setup === 'bodyweight') for (const ex of exs) expect(ex.equipment, `${label} ${ex.id}`).toBe('Bodyweight')
    }
  })

  it('works and rests by experience, 60 s between rounds, and fills the time asked for within 10%', () => {
    for (const { c, input, label } of every(gym)) {
      expect({ work: c.work, rest: c.rest }, label).toEqual(STATION_TIME[input.profile.experience])
      expect(c.roundRest, label).toBe(ROUND_REST)
      expect(c.rounds, label).toBeGreaterThanOrEqual(2)
      const n = c.stations.length
      expect(c.seconds, label).toBe(READY_SEC + c.rounds * (n * c.work + (n - 1) * c.rest) + (c.rounds - 1) * ROUND_REST)
      expect(Math.abs(c.seconds - input.minutes * 60) / (input.minutes * 60), `${label}: ${c.seconds}s`).toBeLessThanOrEqual(0.1)
    }
    expect(STATION_TIME).toEqual({ Beginner: { work: 30, rest: 30 }, Intermediate: { work: 40, rest: 20 }, Advanced: { work: 45, rest: 15 } })
    // 10 minutes for a beginner: 10 s to get going, then 2 rounds of 5 × (30 on, 30 off) less the last rest, and a minute between.
    const c = circuit({ p: { experience: 'Beginner' }, minutes: 10 })
    expect([c.stations.length, c.rounds, c.seconds]).toEqual([5, 2, 610])
  })

  it('stays within 10% for gentle profiles too, with at least 4 stations', () => {
    for (const { c, input, label } of every(gentle)) {
      expect(c.stations.length, label).toBeGreaterThanOrEqual(4); expect(c.stations.length, label).toBeLessThanOrEqual(6)
      expect(Math.abs(c.seconds - input.minutes * 60) / (input.minutes * 60), `${label}: ${c.seconds}s`).toBeLessThanOrEqual(0.1)
    }
  })

  it('loads each move at about half its working estimate, bodyweight moves at 0', () => {
    for (const setup of KITS) for (const experience of EXPERIENCES) {
      const profile = { ...gym, experience }, prof = effectiveProfile(profile, setup)
      const c = circuit({ p: { experience }, setup })
      for (const s of c.stations) {
        const ex = BY_ID[s.exerciseId], label = `${setup} ${experience} ${ex.id}`
        if (ex.equipment === 'Bodyweight') { expect(s.weight, label).toBe(0); continue }
        const rp = paramsFor(profile.goal, profile.experience, ex, roleOf(ex, false), 20)
        const working = prescribe(ex, 1, rp, { profile: prof, history: [], setup, today: TODAY, deload: false }).planned[0].weight
        const half = working * LOAD_SHARE
        expect(s.weight, label).toBeGreaterThan(0)
        if (setup === 'hotel') {
          // Fixed hotel dumbbells: the heaviest pair at or under half, or the lightest pair there is.
          expect(prof.dumbbells, label).toContain(s.weight)
          expect(s.weight <= half + 0.01 || s.weight === Math.min(...prof.dumbbells), label).toBe(true)
        } else {
          const step = increment(ex, prof)
          expect(Math.abs(s.weight - half), `${label}: ${s.weight} for ${working}`).toBeLessThanOrEqual(Math.max(step / 2, step - half) + 0.01)
        }
      }
    }
  })

  it('reads the working estimate from lift history and rounds to the dumbbells owned', () => {
    const owned = [4, 6, 8, 10, 12, 14, 16, 20, 24]
    const p = { ...gym, dumbbells: owned, exclusions: [] as string[] }
    // Find the circuit's lower-body dumbbell move, then log a lift session of it at 20 kg.
    const first = generateCircuit({ profile: p, setup: 'dumbbells', minutes: 20, history: [], today: TODAY })
    const lower = first.stations.find(s => BY_ID[s.exerciseId].equipment === 'Dumbbell')!
    const lift: WorkoutRecord = {
      id: 'l1', date: addDays(TODAY, -3), slotSeq: 0, name: 'Lower A', status: 'completed', setup: 'home', minutes: 60, deload: false, startedAt: 0,
      exercises: [we(lower.exerciseId, 20, 8, 3)],
    }
    const after = generateCircuit({ profile: p, setup: 'dumbbells', minutes: 20, history: [lift], today: TODAY })
    const s = after.stations.find(x => x.exerciseId === lower.exerciseId)!
    expect(s.weight).toBe(10)
    for (const x of after.stations) if (x.weight > 0) expect(owned).toContain(x.weight)
  })
})

describe('A2: gentle (Special Circumstance) circuits', () => {
  it('never use a jump, burpee or floor move, or hang or press up on bars, on any kit', () => {
    expect([...JUMPS]).toEqual(expect.arrayContaining(['burpee', 'squat-jump', 'jumping-jack']))
    for (const { c, label } of every(gentle)) for (const s of c.stations) {
      const ex = BY_ID[s.exerciseId]
      expect(JUMPS.has(ex.id), `${label} ${ex.id}`).toBe(false)
      expect(FLOOR.has(ex.id), `${label} ${ex.id}`).toBe(false)
      expect(ex.needs.includes('pull-up bar') || ex.needs.includes('dip bars'), `${label} ${ex.id}`).toBe(false)
      expect(ex.level ?? 1, `${label} ${ex.id}`).toBe(1)
    }
  })

  it('the same kit without the gentle rules does use them, so the rule is what keeps them out', () => {
    const used = new Set<string>()
    for (const { c } of every(gym)) for (const s of c.stations) used.add(s.exerciseId)
    expect([...used].some(id => JUMPS.has(id))).toBe(true)
    expect([...used].some(id => FLOOR.has(id))).toBe(true)
  })

  it('says which groups bodyweight alone can’t fill without floor work or jumps, and fills the rest with lower body', () => {
    const c = generateCircuit({ profile: gentle, setup: 'bodyweight', minutes: 15, history: [], today: TODAY })
    expect(c.missing).toEqual(['core', 'conditioning'])
    expect(groups(c).filter(g => g !== 'lower').sort()).toEqual(['pull', 'push'])
    // Gentle with dumbbells covers every group.
    for (const setup of ['home', 'dumbbells', 'hotel'] as Setup[]) expect(generateCircuit({ profile: gentle, setup, minutes: 15, history: [], today: TODAY }).missing, setup).toEqual([])
  })
})

describe('A3: variety', () => {
  const ids = (c: GeneratedCircuit) => c.stations.map(s => s.exerciseId)
  it('two circuits on consecutive days with the same inputs differ in at least 2 stations', () => {
    for (const base of [gym, gentle]) for (const setup of KITS) for (const experience of EXPERIENCES) for (const minutes of CIRCUIT_MINUTES)
      for (let d = 0; d < 14; d++) {
        const day = (n: number) => ids(generateCircuit({ profile: { ...base, experience }, setup, minutes, history: [], today: addDays(TODAY, d + n) }))
        const a = day(0), b = day(1)
        const changed = b.filter(id => !a.includes(id)).length
        expect(changed, `${base.split ?? 'auto'} ${setup} ${experience} ${minutes} day ${d}: ${a.join(',')} -> ${b.join(',')}`).toBeGreaterThanOrEqual(2)
      }
  })

  it('gives the same circuit for the same inputs on the same day', () => {
    expect(circuit({ setup: 'dumbbells' })).toEqual(circuit({ setup: 'dumbbells' }))
  })
})

/** A done lift exercise: `sets` sets of `weight` × `reps`. */
function we(id: string, weight: number, reps: number, sets: number): WorkoutExercise {
  const s = Array.from({ length: sets }, () => ({ weight, reps }))
  return { exerciseId: id, name: BY_ID[id].name, role: 'compound', planned: s, performed: s.map(x => ({ ...x, done: true })), restSec: 90, basis: 'repeat', why: '' }
}
/** A saved circuit with every item of its first `done` items worked to the end. */
function savedCircuit(c: GeneratedCircuit, date: string, done = Infinity, id = 'c1'): WorkoutRecord {
  const { stations, rounds, work, rest, roundRest } = c
  return {
    id, kind: 'circuit', date, slotSeq: 0, name: 'Circuit', status: 'completed', setup: 'home', minutes: 20, deload: false, startedAt: 0, endedAt: 1,
    exercises: [], extras: circuitItems(c).map((x, i) => ({ ...x, done: i < done })), circuit: { stations, rounds, work, rest, roundRest },
  }
}

describe('A4: a finished circuit in history', () => {
  it('keeps one item per station per round, round by round, with the rest after each', () => {
    const c = circuit({ p: { experience: 'Intermediate' }, minutes: 15 })
    const items = circuitItems(c)
    expect(items).toHaveLength(c.stations.length * c.rounds)
    expect(items.slice(0, c.stations.length).map(x => x.name)).toEqual(c.stations.map(s => s.name))
    expect(new Set(items.map(x => x.id)).size).toBe(items.length)
    for (const x of items) expect(x).toMatchObject({ kind: 'station', seconds: 40, done: false })
    const n = c.stations.length
    expect(restAfter(c, 0)).toBe(20); expect(restAfter(c, n - 1)).toBe(60); expect(restAfter(c, items.length - 1)).toBe(0)
  })

  it('counts its done stations, with the rest after each, toward weekly movement minutes', () => {
    // Intermediate, 5 stations: round one done (4 × 60 s + 40 s + the 60 s round rest = 340 s), then one station of round two (60 s).
    const c = circuit({ p: { experience: 'Intermediate' }, minutes: 15 })
    expect(c.stations).toHaveLength(5)
    const rec = savedCircuit(c, TODAY, 6)
    expect(circuitDoneSeconds(rec)).toBe(400)
    expect(weekMovement({ history: [rec], moves: [{ id: 'w', date: TODAY, minutes: 20 }] }, TODAY)).toEqual({ minutes: 27, logged: 20, workouts: 7 })
    expect(circuitDoneSeconds(savedCircuit(c, TODAY, 0))).toBe(0)
    // the whole circuit counts its full length less the lead-in
    expect(circuitDoneSeconds(savedCircuit(c, TODAY))).toBe(circuitSeconds(c) - READY_SEC)
  })

  it('changes no generated lift session, on any day, kit or split', () => {
    const splits: [SplitStyle, Profile['daysPerWeek']][] = [['auto', 3], ['auto', 4], ['ppl', 6], ['full-body', 3], ['special', 3]]
    for (const [split, daysPerWeek] of splits) for (const setup of ['home', 'dumbbells', 'bodyweight'] as Setup[]) {
      const p = { ...gym, split, daysPerWeek, weekdays: [0, 1, 2, 3, 4, 5].slice(0, daysPerWeek) }
      // A week of lifting, then circuits on the same lifts' moves, all of them newer.
      const lifts = slotsFor(p).map((_, seq): WorkoutRecord => {
        const g = generateWorkout({ profile: p, history: [], seq, setup, today: addDays(TODAY, -10) })
        return {
          id: `l${seq}`, date: addDays(TODAY, -10 + seq), slotSeq: seq, name: g.day.name, status: 'completed', setup, minutes: 60, deload: false, startedAt: 0,
          exercises: g.exercises.map(e => ({ ...e, performed: e.planned.map(s => ({ ...s, reps: s.reps + 2, done: true })) })),
        }
      }).reverse()
      const circuits = [0, 1, 2].map(d => savedCircuit(generateCircuit({ profile: p, setup, minutes: 30, history: lifts, today: addDays(TODAY, -2 + d) }), addDays(TODAY, -2 + d), Infinity, `c${d}`))
      const withCircuits = [...circuits.reverse(), ...lifts]
      for (let seq = 0; seq < slotsFor(p).length; seq++) {
        const a = generateWorkout({ profile: p, history: lifts, seq, setup, today: TODAY })
        const b = generateWorkout({ profile: p, history: withCircuits, seq, setup, today: TODAY })
        expect(b.exercises, `${split} ${setup} ${a.day.name}`).toEqual(a.exercises)
        expect(b.extras, `${split} ${setup} ${a.day.name}`).toEqual(a.extras)
      }
    }
  })

  it('is never a ladder session: a step up earned on lift days stays earned, and a circuit alone places no one', () => {
    const bw: Profile = { ...gym, equipment: [], support: [], experience: 'Intermediate' }
    const push = BY_ID['incline-push-up']
    const ctx = (history: WorkoutRecord[], dayName: string) => ({
      profile: bw, caps: capabilities(bw), history, today: TODAY, deload: false, dayName, range: (): [number, number] => [8, 12],
    })
    const lift = (id: string, date: string): WorkoutRecord => ({
      id, date, slotSeq: 0, name: 'Upper A', status: 'completed', setup: 'bodyweight', minutes: 45, deload: false, startedAt: 0, exercises: [we(push.id, 0, 12, 3)],
    })
    const lifts = [lift('b', addDays(TODAY, -4)), lift('a', addDays(TODAY, -7))]
    // circuits newer than both lift sessions, with a push-up station worked to the end every round
    const c = generateCircuit({ profile: bw, setup: 'bodyweight', minutes: 20, history: [], today: TODAY })
    const circuits = [1, 2].map(d => savedCircuit(c, addDays(TODAY, -d), Infinity, `c${d}`))
    const before = ladderStep(push, ctx(lifts, 'Upper A'))
    expect(before?.move?.dir).toBe('up')
    expect(ladderStep(push, ctx([...circuits, ...lifts], 'Upper A'))).toEqual(before)
    expect(ladderStep(push, ctx(circuits, 'Circuit'))).toEqual(ladderStep(push, ctx([], 'Circuit')))
    expect(ladderStep(push, ctx([...circuits, ...lifts], 'Circuit'))).toEqual(ladderStep(push, ctx([], 'Circuit')))
  })

  it('is left out of records, strength estimates, volume, recovery, the streak and the lift day on the week strip', () => {
    const c = circuit({ setup: 'dumbbells' })
    const recs = [0, 1, 2, 3].map(d => savedCircuit(c, addDays(TODAY, -d), Infinity, `c${d}`))
    for (const s of c.stations) {
      expect(bestSet(recs, s.exerciseId), s.exerciseId).toBeNull()
      expect(e1rmSeries(recs, s.exerciseId), s.exerciseId).toEqual([])
      expect(lastSessionOf(recs, s.exerciseId), s.exerciseId).toBeNull()
    }
    expect(muscleStrength(recs, gym)).toEqual([])
    expect(weeklyVolume(recs, TODAY)).toEqual({})
    expect(recovering(recs, Date.parse(`${TODAY}T12:00:00`)).size).toBe(0)
    expect(weekStreak(recs, 2, TODAY)).toBe(0)
    const review = weeklyReview(recs, TODAY)
    expect(review.sets).toBe(0); expect(review.prs).toBe(0)
    const cell = weekStrip(gym, { history: [savedCircuit(c, TODAY)], cursor: 0 }, TODAY).find(x => x.date === TODAY)!
    expect(cell.state).not.toBe('done'); expect(cell.circuit).toBe(true)
  })
})

describe('A4: the store', () => {
  const mem = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) })
  beforeEach(() => { mem.clear() })
  async function fresh() {
    vi.resetModules(); mem.clear()
    const store = await import('./store')
    store.actions.saveProfile(gym)
    return { ...store, c: circuit({ minutes: 10 }) }
  }

  it('saves a finished circuit as kind circuit without moving the lift cursor', async () => {
    const { actions, getState, c } = await fresh()
    actions.jumpTo(2)
    actions.startCircuit(c, 10, 'dumbbells')
    const cur = getState().current!
    expect(cur).toMatchObject({ kind: 'circuit', name: 'Circuit', status: 'active', setup: 'dumbbells', minutes: 10, exercises: [] })
    expect(cur.circuit).toEqual({ stations: c.stations, rounds: c.rounds, work: c.work, rest: c.rest, roundRest: c.roundRest })
    expect(cur.extras).toEqual(circuitItems(c))
    actions.toggleExtra(0); actions.toggleExtra(1)
    expect(actions.finishCircuit()).toBe(true)
    const s = getState()
    expect(s.current).toBeNull(); expect(s.cursor).toBe(2)
    expect(s.history).toHaveLength(1)
    expect(s.history[0]).toMatchObject({ kind: 'circuit', status: 'completed', exercises: [] })
    expect(s.history[0].extras!.filter(x => x.done)).toHaveLength(2)
  })

  it('drops a circuit where nothing was done, and leaves a lift workout or a stretch alone', async () => {
    const { actions, getState, c } = await fresh()
    actions.startCircuit(c, 10, 'home')
    expect(actions.finishCircuit()).toBe(false)
    expect(getState().history).toHaveLength(0); expect(getState().current).toBeNull(); expect(getState().cursor).toBe(0)
    const { generateWorkout: gen } = await import('./generator')
    actions.start(gen({ profile: gym, history: [], seq: 0, today: TODAY }), 'home', 45)
    actions.startCircuit(c, 10, 'home')
    expect(getState().current?.kind).toBeUndefined()
    expect(actions.finishCircuit()).toBe(false); expect(getState().current).not.toBeNull()
    actions.cancel()
    actions.startStretch([{ id: 'breathe', name: 'Slow breathing', kind: 'mobility', seconds: 60, cue: '', done: false }], 10, 'home')
    expect(actions.finishCircuit()).toBe(false); expect(getState().current?.kind).toBe('mobility')
  })

  it('expires a stale circuit with a station done as a saved circuit, plan not advanced', async () => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 0, 14, 12, 0, 0))
    try {
      const { actions, getState, c } = await fresh()
      actions.jumpTo(1)
      actions.startCircuit(c, 10, 'home'); actions.toggleExtra(0)
      const last = getState().current!.lastActiveAt!
      actions.expireStale(last + 3_600_000); expect(getState().current).not.toBeNull()
      actions.expireStale(last + 7 * 3_600_000)
      const s = getState()
      expect(s.current).toBeNull(); expect(s.cursor).toBe(1)
      expect(s.history).toHaveLength(1); expect(s.history[0]).toMatchObject({ kind: 'circuit', status: 'completed', endedAt: last })
      actions.startCircuit(c, 10, 'home')
      actions.expireStale(Date.now() + 8 * 3_600_000)
      expect(getState().current).toBeNull(); expect(getState().history).toHaveLength(1)
    } finally { vi.useRealTimers() }
  })
})
