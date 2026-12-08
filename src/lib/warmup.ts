import type { Exercise, Profile } from '../types'
import { roundLoad } from './kit'
import { displayWeight } from './units'

/** Ramp-up rows for a heavy barbell/machine lead: 50% x 8 and 75% x 3. Never stored in the record. */
export function rampSets(ex: Exercise, workKg: number, p: Profile): { weight: number; reps: number }[] {
  if (workKg < 30 || ex.equipment === 'Bodyweight' || ex.equipment === 'Cable' && workKg < 40) return []
  const rows = [{ weight: roundLoad(workKg * 0.5, ex, p), reps: 8 }, { weight: roundLoad(workKg * 0.75, ex, p), reps: 3 }]
  return rows.filter(r => r.weight < workKg - 0.01)
}
export const describeRamp = (rows: { weight: number; reps: number }[], p: Profile) =>
  rows.map(r => `${displayWeight(r.weight, p.unit)} × ${r.reps}`).join(', ')
