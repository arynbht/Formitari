import type { Capability, Exercise, Profile, Setup } from '../types'
import { EQUIPMENT_CAP, SUPPORT_CAP } from '../data/exercises'
import { BAR } from './plates'
import { toKg } from './units'

export const HOTEL_DUMBBELLS = [10, 15, 18, 22, 25]

/** The kit used for a given day: saved gear, or a today-only setup. 'dumbbells' is the saved gear without its barbell, machines, cables and kettlebells. */
export function effectiveProfile(p: Profile, setup: Setup): Profile {
  if (setup === 'dumbbells') return { ...p, equipment: p.equipment.filter(e => e === 'Dumbbell') }
  if (setup === 'hotel') return { ...p, equipment: ['Dumbbell'], support: ['Bench'], dumbbells: HOTEL_DUMBBELLS }
  if (setup === 'bodyweight') return { ...p, equipment: [], support: [], dumbbells: [] }
  return p
}

/** Setups that use the same weights share a lift's history: dumbbells-only days are done with the saved dumbbells. */
export const sameKit = (a: Setup, b: Setup) => (a === 'dumbbells' ? 'home' : a) === (b === 'dumbbells' ? 'home' : b)

/** The picker is handed a kit's capabilities, not its dumbbell list, so the lightest one is noted against them. */
const LIGHTEST = new WeakMap<Set<Capability>, number>()
export const lightestDumbbell = (caps: Set<Capability>): number | undefined => LIGHTEST.get(caps)

export function capabilities(p: Profile): Set<Capability> {
  const set = new Set<Capability>()
  for (const e of p.equipment) { const c = EQUIPMENT_CAP[e]; if (c) set.add(c) }
  for (const s of p.support) set.add(SUPPORT_CAP[s])
  if (p.dumbbells.length) LIGHTEST.set(set, Math.min(...p.dumbbells))
  return set
}

export const canPerform = (ex: Exercise, caps: Set<Capability>) => ex.needs.every(n => caps.has(n))
export const hasLoadedKit = (caps: Set<Capability>) =>
  caps.has('barbell') || caps.has('dumbbell') || caps.has('machine') || caps.has('cable') || caps.has('kettlebell')

/** Smallest practical jump for an exercise in the user's unit, in kg. */
export function increment(ex: Exercise, p: Profile): number {
  const lb = p.unit === 'lb'
  switch (ex.equipment) {
    case 'Barbell': return lb ? toKg(5, 'lb') : 2.5
    case 'Dumbbell': {
      if (p.dumbbells.length > 1) {
        const s = [...p.dumbbells].sort((a, b) => a - b)
        let gap = Infinity
        for (let i = 1; i < s.length; i++) gap = Math.min(gap, s[i] - s[i - 1])
        return gap
      }
      return lb ? toKg(5, 'lb') : 2
    }
    case 'Machine': return lb ? toKg(10, 'lb') : 5
    case 'Cable': return lb ? toKg(5, 'lb') : 2.5
    case 'Kettlebell': return lb ? toKg(10, 'lb') : 4
    default: return 2.5 // added load on bodyweight moves
  }
}

/** The lightest load an exercise can be prescribed at, in kg: the empty bar (20 kg / 45 lb) for barbell lifts, else 0.
 *  Every barbell load passes through this: first-time estimates and rounding (roundLoad), step-downs for
 *  stalls, deloads and comebacks (prevLoad), and the final prescription (progression's mk). */
export const minLoad = (ex: Exercise, p: Profile): number => (ex.equipment === 'Barbell' ? toKg(BAR[p.unit], p.unit) : 0)
export const atLeastMin = (kg: number, ex: Exercise, p: Profile): number => (ex.equipment === 'Barbell' ? Math.max(kg, minLoad(ex, p)) : kg)

/** Snap a load to something the user can actually put on the bar / pick up. */
export function roundLoad(kg: number, ex: Exercise, p: Profile): number {
  if (ex.equipment === 'Bodyweight') return Math.max(0, Math.round(kg / 2.5) * 2.5)
  if (ex.equipment === 'Dumbbell' && p.dumbbells.length > 0) {
    return p.dumbbells.reduce((best, d) => (Math.abs(d - kg) < Math.abs(best - kg) ? d : best), p.dumbbells[0])
  }
  const step = increment(ex, p)
  const r = Math.round(kg / step) * step
  return Math.max(ex.equipment === 'Barbell' ? minLoad(ex, p) : step, +r.toFixed(2))
}

/** The next load up (or null when the owned list tops out). */
export function nextLoad(kg: number, ex: Exercise, p: Profile): number | null {
  if (ex.equipment === 'Dumbbell' && p.dumbbells.length > 0) {
    const s = [...p.dumbbells].sort((a, b) => a - b).find(d => d > kg + 0.01)
    return s ?? null
  }
  return +(kg + increment(ex, p)).toFixed(2)
}
export function prevLoad(kg: number, ex: Exercise, p: Profile): number {
  if (ex.equipment === 'Dumbbell' && p.dumbbells.length > 0) {
    const s = [...p.dumbbells].sort((a, b) => a - b).filter(d => d < kg - 0.01)
    return s.length ? s[s.length - 1] : kg
  }
  return Math.max(minLoad(ex, p), +(kg - increment(ex, p)).toFixed(2))
}
