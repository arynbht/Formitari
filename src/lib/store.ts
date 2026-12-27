import { useSyncExternalStore } from 'react'
import type { AppState, BodyEntry, CircuitPlan, Emphasis, Exercise, Extra, WeightPlan, PerformedSet, Profile, Setup, WorkoutExercise, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { circuitItems } from './circuit'
import { customWorkout } from './custom'
import type { Generated } from './generator'
import { paramsFor, roleOf } from './goals'
import { GENTLE_DAYS } from './plan'
import { effectiveProfile } from './kit'
import { prescribe } from './progression'
import { readSaved } from './saved'
import { doneSets } from './stats'
import { todayISO } from './units'

const KEY = 'workstep-v1'
const empty: AppState = { profile: null, history: [], current: null, cursor: 0 }

/** Saved data that can't be read is moved here, not thrown away, so it can still be downloaded. */
const DAMAGED_KEY = 'workstep-damaged'

function load(): AppState {
  let raw: string | null = null
  try { raw = localStorage.getItem(KEY) } catch { return empty }
  if (!raw) return empty
  const read = readSaved(raw)
  if (read.ok) return { ...empty, ...read.state }
  // A copy that is already there came first and is the one nobody has looked at yet.
  try { if (!localStorage.getItem(DAMAGED_KEY)) localStorage.setItem(DAMAGED_KEY, raw) } catch { /* no room: the original stays until something is saved */ }
  return empty
}
/** The unreadable data set aside on this phone, or null. */
export const damagedData = (): string | null => { try { return localStorage.getItem(DAMAGED_KEY) } catch { return null } }
export const dropDamagedData = () => { try { localStorage.removeItem(DAMAGED_KEY) } catch { /* blocked: nothing to remove */ } }

let state: AppState = load()
if (import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo')) {
  import('./demo').then(m => { set(m.demoState(new URLSearchParams(location.search).get('demo') === 'session')) })
}
const listeners = new Set<() => void>()
function set(next: AppState, stamp = true) {
  state = stamp ? { ...next, updatedAt: Date.now() } : next
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* storage full or blocked: keep in memory */ }
  listeners.forEach(l => l())
}
export const getState = () => state
export const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb) } }
/** Replace local data with a newer cloud copy without re-stamping it. An open workout stays local. */
export function applyRemote(remote: AppState) { set({ ...empty, ...remote, current: state.current }, false) }
export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getState)
}

const uid = () => Math.random().toString(36).slice(2, 10)

/** Stretch sessions and circuits: timed items in extras, no exercises, and the plan's cursor never moves for them. */
const isTimed = (r: WorkoutRecord) => r.kind === 'mobility' || r.kind === 'circuit'
function finishTimed(kind: 'mobility' | 'circuit') {
  const cur = state.current; if (cur?.kind !== kind) return false
  const saved = !!cur.extras?.some(x => x.done)
  set({ ...state, current: null, history: saved ? [{ ...cur, status: 'completed', endedAt: Date.now() }, ...state.history] : state.history })
  return saved
}

export const actions = {
  saveProfile(p: Profile) {
    const slotsChanged = state.profile && (state.profile.daysPerWeek !== p.daysPerWeek || (state.profile.split ?? 'auto') !== (p.split ?? 'auto'))
    set({ ...state, profile: p, cursor: slotsChanged || !state.profile ? 0 : state.cursor })
  },
  patchProfile(patch: Partial<Profile>) {
    if (!state.profile) return
    actions.saveProfile({ ...state.profile, ...patch })
  },
  setPref(id: string, v: 'more' | 'less' | null) {
    if (!state.profile) return
    const prefs = { ...state.profile.prefs }
    if (v) prefs[id] = v; else delete prefs[id]
    set({ ...state, profile: { ...state.profile, prefs } })
  },
  toggleExclusion(id: string) {
    if (!state.profile) return
    const ex = state.profile.exclusions
    set({ ...state, profile: { ...state.profile, exclusions: ex.includes(id) ? ex.filter(x => x !== id) : [...ex, id] } })
  },
  /** Today-only choices; the saved profile never changes. Today's emphasis stays unless one is passed ('none' clears it). */
  setToday(minutes: number, setup: Setup, kind?: WorkoutRecord['kind'], emphasis?: Emphasis) {
    const date = todayISO()
    const e = emphasis ?? (state.todayMinutes?.date === date ? state.todayMinutes.emphasis : undefined)
    set({ ...state, todayMinutes: { date, minutes, setup, kind, ...(e && e !== 'none' ? { emphasis: e } : {}) } })
  },
  skipDay() { set({ ...state, cursor: state.cursor + 1 }) },
  /** Adds programs unlocked on the account; never removes any. */
  addUnlocks(ids: string[]) {
    const have = new Set(state.unlocks ?? [])
    const fresh = ids.filter(id => !have.has(id))
    if (fresh.length) set({ ...state, unlocks: [...have, ...fresh] })
  },

  start(g: Generated, setup: Setup, minutes: number) {
    if (!state.profile || state.current) return
    const rec: WorkoutRecord = {
      id: uid(), date: todayISO(), slotSeq: state.cursor, name: g.day.name, status: 'active', setup, minutes, deload: g.deload, ...(g.custom ? { custom: true } : {}),
      exercises: g.exercises.map(e => structuredClone(e)), extras: g.extras.map(x => ({ ...x })), startedAt: Date.now(), lastActiveAt: Date.now(),
    }
    set({ ...state, current: rec })
  },
  patchCurrent(fn: (r: WorkoutRecord) => void) {
    if (!state.current) return
    const next = structuredClone(state.current); fn(next); next.lastActiveAt = Date.now(); set({ ...state, current: next })
  },
  logSet(ei: number, si: number, patch: Partial<PerformedSet>) {
    actions.patchCurrent(r => {
      const ex = r.exercises[ei]; const prev = ex.performed[si]
      const next: PerformedSet = { ...prev, ...patch }
      if ('weight' in patch || 'reps' in patch) next.edited = true
      ex.performed[si] = next
      // Carry a changed load (or rep count) forward to later sets the user hasn't touched.
      if ('weight' in patch && patch.weight !== prev.weight)
        for (let j = si + 1; j < ex.performed.length; j++) if (!ex.performed[j].edited && !ex.performed[j].done) ex.performed[j].weight = patch.weight!
      if ('reps' in patch && patch.reps !== prev.reps && patch.done === undefined)
        for (let j = si + 1; j < ex.performed.length; j++) if (!ex.performed[j].edited && !ex.performed[j].done) ex.performed[j].reps = patch.reps!
    })
  },
  toggleDone(ei: number, si: number) {
    const s = state.current?.exercises[ei].performed[si]; if (!s) return
    actions.logSet(ei, si, { done: !s.done })
  },
  addSet(ei: number) {
    actions.patchCurrent(r => {
      const ex = r.exercises[ei]; const last = ex.performed[ex.performed.length - 1]
      ex.performed.push({ weight: last?.weight ?? 0, reps: last?.reps ?? 8, done: false })
    })
  },
  removeSet(ei: number, si: number) {
    actions.patchCurrent(r => { const ex = r.exercises[ei]; if (ex.performed.length > 1) ex.performed.splice(si, 1) })
  },
  skipExercise(ei: number, skipped: boolean) {
    actions.patchCurrent(r => { r.exercises[ei].skipped = skipped })
  },
  setNote(ei: number, note: string) { actions.patchCurrent(r => { r.exercises[ei].note = note.slice(0, 120) }) },
  swap(ei: number, newEx: Exercise) {
    const p = state.profile; if (!p || !state.current) return
    const cur = state.current
    const old = cur.exercises[ei]
    const owed = old.performed.filter(s => !s.done).length || old.planned.length
    const role = roleOf(newEx, old.role === 'lead')
    const rp = paramsFor(p.goal, p.experience, newEx, role, cur.minutes)
    const auto = (): WorkoutExercise => {
      const rx = prescribe(newEx, owed, rp, { profile: effectiveProfile(p, cur.setup), history: state.history, setup: cur.setup, today: todayISO(), deload: cur.deload, gentle: GENTLE_DAYS.has(cur.name) })
      return {
        exerciseId: newEx.id, name: newEx.name, role, planned: rx.planned, performed: rx.planned.map(s => ({ ...s, done: false })),
        restSec: rp.rest, basis: rx.basis, why: rx.why,
      }
    }
    // On the user's own day the reps stay theirs. A hold counts seconds, so its number can't pass to or from a lift.
    const own = (): WorkoutExercise => {
      const same = !!BY_ID[old.exerciseId]?.hold === !!newEx.hold
      const reps = same ? old.planned[0].reps : rp.range[0]
      const day = { kind: 'workout' as const, name: cur.name, exercises: [{ exerciseId: newEx.id, sets: owed, reps }] }
      return customWorkout({ profile: p, history: state.history, day, setup: cur.setup }).exercises[0]
    }
    const swapped: WorkoutExercise = { ...(cur.custom ? own() : auto()), swappedFrom: old.exerciseId }
    actions.patchCurrent(r => {
      const doneKept = old.performed.filter(s => s.done)
      r.exercises[ei] = { ...old, performed: doneKept, planned: old.planned.slice(0, doneKept.length) }
      if (doneKept.length) r.exercises.splice(ei + 1, 0, swapped); else r.exercises[ei] = swapped
    })
  },
  /** Saves a lifting workout. An automatic one moves the plan on; a custom one leaves it where it was. */
  finish(feedback?: WorkoutRecord['feedback']) {
    const cur = state.current; if (!cur) return
    const rec: WorkoutRecord = { ...cur, status: 'completed', endedAt: Date.now(), feedback }
    const anyDone = rec.exercises.some(e => doneSets(e).length > 0)
    if (!anyDone) { set({ ...state, current: null }); return }
    set({ ...state, current: null, history: [rec, ...state.history], cursor: state.cursor + (cur.custom ? 0 : 1) })
  },
  /** A stretch session runs as the current record, with its stretches in extras and no exercises. */
  startStretch(extras: Extra[], minutes: number, setup: Setup) {
    if (!state.profile || state.current) return
    const rec: WorkoutRecord = {
      id: uid(), kind: 'mobility', date: todayISO(), slotSeq: state.cursor, name: 'Stretch', status: 'active', setup, minutes, deload: false,
      exercises: [], extras: extras.map(x => ({ ...x })), startedAt: Date.now(), lastActiveAt: Date.now(),
    }
    set({ ...state, current: rec })
  },
  /** Saves a stretch session if anything in it was done. The plan's cursor stays where it is. */
  finishStretch() { return finishTimed('mobility') },
  /** A circuit runs as the current record: no exercises, one 'station' extra per station per round, the plan in `circuit`. */
  startCircuit(plan: CircuitPlan, minutes: number, setup: Setup) {
    if (!state.profile || state.current || !plan.stations.length) return
    const { stations, rounds, work, rest, roundRest } = plan
    const rec: WorkoutRecord = {
      id: uid(), kind: 'circuit', date: todayISO(), slotSeq: state.cursor, name: 'Circuit', status: 'active', setup, minutes, deload: false,
      exercises: [], extras: circuitItems(plan), circuit: { stations: stations.map(s => ({ ...s })), rounds, work, rest, roundRest },
      startedAt: Date.now(), lastActiveAt: Date.now(),
    }
    set({ ...state, current: rec })
  },
  /** Saves a circuit if any station was worked to the end. Like a stretch session, it never moves the plan's cursor. */
  finishCircuit() { return finishTimed('circuit') },
  cancel() { set({ ...state, current: null }) },
  toggleExtra(i: number) { actions.patchCurrent(r => { if (r.extras?.[i]) r.extras[i].done = !r.extras[i].done }) },
  jumpTo(n: number) { set({ ...state, cursor: state.cursor + n }) },
  /** Saves an abandoned workout (6h idle, or past local midnight) as an early finish. It never advances the plan. */
  expireStale(now = Date.now()) {
    const c = state.current; if (!c) return
    const last = c.lastActiveAt ?? c.startedAt
    const crossedMidnight = c.date !== todayISO(new Date(now))
    if (now - last < 6 * 3_600_000 && !crossedMidnight) return
    // A stretch session or a circuit keeps its work in extras: it's worth saving once one item was done to the end.
    const any = isTimed(c) ? !!c.extras?.some(x => x.done) : c.exercises.some(e => doneSets(e).length > 0)
    set({ ...state, current: null, history: any ? [{ ...c, status: 'completed', endedAt: last }, ...state.history] : state.history })
  },
  logBody(kg: number, date = todayISO(), waistCm?: number) {
    const log = (state.bodyLog ?? []).filter(e => e.date !== date)
    // Logging the weight again the same day keeps a waist already logged that day.
    const waist = waistCm ?? (state.bodyLog ?? []).find(e => e.date === date)?.waistCm
    const entry: BodyEntry = { date, kg, ...(waist ? { waistCm: waist } : {}) }
    const bodyLog = [entry, ...log].sort((a, b) => (a.date < b.date ? 1 : -1))
    set({ ...state, bodyLog, profile: state.profile && bodyLog[0].date === date ? { ...state.profile, bodyweightKg: kg } : state.profile })
  },
  /** Cardio done outside a workout, in minutes. */
  logMove(minutes: number, date = todayISO()) {
    if (!(minutes > 0 && minutes <= 600)) return
    set({ ...state, moves: [{ id: uid(), date, minutes: Math.round(minutes) }, ...(state.moves ?? [])] })
  },
  removeMove(id: string) { set({ ...state, moves: (state.moves ?? []).filter(m => m.id !== id) }) },
  removeBody(date: string) { set({ ...state, bodyLog: (state.bodyLog ?? []).filter(e => e.date !== date) }) },
  saveWeightPlan(plan: WeightPlan | null) {
    const goalSwitch = plan && state.profile && state.profile.goal !== 'Lose Fat' ? { ...state.profile, goal: 'Lose Fat' as const } : state.profile
    set({ ...state, weightPlan: plan, profile: goalSwitch })
  },
  importHistory(records: WorkoutRecord[]) {
    const have = new Set(state.history.map(h => h.id))
    const fresh = records.filter(r => !have.has(r.id))
    set({ ...state, history: [...state.history, ...fresh].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)) })
    return fresh.length
  },
  exportJSON: () => JSON.stringify(state, null, 2),
  /** Restores a backup file. Anything that can't be read changes nothing. */
  importJSON(text: string): boolean {
    const read = readSaved(text)
    if (read.ok) set({ ...empty, ...read.state })
    return read.ok
  },
  reset() { set(empty) },
}
export { BY_ID }
