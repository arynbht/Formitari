import type { Exercise, Profile, Setup, WorkoutExercise } from '../types'
import { BY_ID, EXERCISES } from '../data/exercises'
import { canPerform, capabilities, effectiveProfile, increment, roundLoad } from './kit'
import { famKey } from './generator'
import { startingEstimate } from './progression'

export interface FreeWeightOption {
  exercise: Exercise
  /** Starting load in kg (per hand for dumbbells), snapped to what the person owns. */
  load: number
  /** The unsnapped conversion from the machine load, in kg. */
  converted: number
  /** True when the conversion is above the heaviest owned dumbbell. */
  capped: boolean
  /** True when the conversion is below the lightest owned dumbbell, so the load was rounded up. */
  floored: boolean
}
export type FreeWeightResult =
  | { kind: 'options'; options: FreeWeightOption[] }
  | { kind: 'no-match' }
  | { kind: 'not-machine' }

const MAX_OPTIONS = 3
const START_LIGHT = 0.95   // same margin prescribe uses for family transfers
const EQUIP_RANK: Record<string, number> = { Dumbbell: 0, Kettlebell: 1, Bodyweight: 2 }
const TIER_RANK = { staple: 0, variant: 1, niche: 2 }

export const isMachineLike = (ex: Exercise | undefined | null): boolean =>
  !!ex && (ex.equipment === 'Machine' || ex.equipment === 'Cable')

/** Convert a load on `from` to the equivalent on `to`: family ratio when shared, else the bodyweight ratio. */
function convert(kg: number, from: Exercise, to: Exercise): number {
  if (to.equipment === 'Bodyweight') return 0
  if (from.family === to.family && from.famRatio > 0 && to.famRatio > 0) return kg * (to.famRatio / from.famRatio)
  return from.bw > 0 ? kg * (to.bw / from.bw) : 0
}

/** Snap down, never up: the largest owned dumbbell or increment step at or below `kg`, else the lightest available. */
function floorLoad(kg: number, e: Exercise, p: Profile): number {
  if (e.equipment === 'Dumbbell' && p.dumbbells.length > 0) {
    const owned = [...p.dumbbells].sort((a, b) => a - b)
    return owned.filter(d => d <= kg + 1e-9).pop() ?? owned[0]
  }
  const step = increment(e, p)
  return +(Math.max(1, Math.floor(kg / step + 1e-9)) * step).toFixed(2)
}

export function freeWeightOptions(current: WorkoutExercise, dayExercises: WorkoutExercise[], profile: Profile, setup: Setup): FreeWeightResult {
  const ex = BY_ID[current.exerciseId]
  if (!isMachineLike(ex)) return { kind: 'not-machine' }
  const prof = effectiveProfile(profile, setup)
  const caps = capabilities(prof)
  const inDay = new Set(dayExercises.map(e => e.exerciseId))
  const fams = new Set(dayExercises.filter(e => e.exerciseId !== ex.id).map(e => BY_ID[e.exerciseId]).filter(Boolean).map(famKey))
  const base = EXERCISES.filter(e => e.muscle === ex.muscle && e.pattern === ex.pattern && e.equipment in EQUIP_RANK)
  if (!base.length) return { kind: 'no-match' }
  const raw = current.planned[0]?.weight ?? current.performed[0]?.weight
  const kg = raw !== undefined && raw > 0 ? raw : 0   // 0, NaN or no sets: fall back to an estimate
  const reps = current.planned[0]?.reps ?? 8
  const maxOwned = prof.dumbbells.length ? Math.max(...prof.dumbbells) : Infinity
  const minOwned = prof.dumbbells.length ? Math.min(...prof.dumbbells) : 0
  const overlap = (e: Exercise) => e.secondary.filter(m => ex.secondary.includes(m)).length
  const options = base
    .filter(e => !inDay.has(e.id) && !profile.exclusions.includes(e.id) && canPerform(e, caps) && !fams.has(famKey(e)))
    .sort((a, b) => EQUIP_RANK[a.equipment] - EQUIP_RANK[b.equipment] || overlap(b) - overlap(a) || TIER_RANK[a.tier] - TIER_RANK[b.tier])
    .slice(0, MAX_OPTIONS)
    .map((e): FreeWeightOption => {
      const converted = kg > 0 ? convert(kg, ex, e) : startingEstimate(e, prof, Math.max(1, reps))
      // The ratio can say heavier (a cable ratio of 0.7 against a dumbbell 1.0 gives 1.43x). A stack or sled
      // load overstates what a hand can hold, so cap at the source load, take 5% off and round down.
      const safe = kg > 0 ? Math.min(converted, kg) * START_LIGHT : converted
      const load = e.equipment === 'Bodyweight' || converted <= 0 ? 0 : kg > 0 ? floorLoad(safe, e, prof) : roundLoad(converted, e, prof)
      const db = e.equipment === 'Dumbbell'
      return { exercise: e, load, converted, capped: db && converted > maxOwned, floored: db && converted > 0 && converted < minOwned }
    })
  return options.length ? { kind: 'options', options } : { kind: 'no-match' }
}

/** A copy with the weight replaced on every set not yet done (planned and performed). */
export function withLoad(we: WorkoutExercise, kg: number): WorkoutExercise {
  return {
    ...we,
    planned: we.planned.map((s, i) => (we.performed[i]?.done ? s : { ...s, weight: kg })),
    performed: we.performed.map(s => (s.done ? s : { ...s, weight: kg })),
  }
}
