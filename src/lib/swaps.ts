import type { Exercise, Profile, Setup, WorkoutExercise } from '../types'
import { BY_ID, EXERCISES } from '../data/exercises'
import { canPerform, capabilities, effectiveProfile } from './kit'
import { stepAllowed, stepFrom } from './ladder'
import { famKey } from './picker'

/** Swap candidates: same primary muscle, performable, not already in the day (spec §9). */
export function rankedReplacements(current: WorkoutExercise, dayExercises: WorkoutExercise[], p: Profile, setup: Setup): Exercise[] {
  const caps = capabilities(effectiveProfile(p, setup))
  const ex = BY_ID[current.exerciseId]
  if (!ex) return []
  const inDay = new Set(dayExercises.map(e => e.exerciseId))
  const fams = new Set(dayExercises.filter(e => e.exerciseId !== ex.id).map(e => BY_ID[e.exerciseId]).filter(Boolean).map(famKey))
  const ranked = EXERCISES
    .filter(e => e.muscle === ex.muscle && e.id !== ex.id && !inDay.has(e.id) && canPerform(e, caps) && !p.exclusions.includes(e.id) && !fams.has(famKey(e)))
    .map(e => ({ e, s: (e.pattern === ex.pattern ? 4 : 0) + e.secondary.filter(m => ex.secondary.includes(m)).length + (e.equipment === ex.equipment ? 1 : 0) + (e.tier === 'staple' ? 1 : 0) }))
    .sort((a, b) => b.s - a.s).map(x => x.e)
  // After a ladder step (T-0044), the step the user came from heads the list: going back is one tap.
  const back = current.basis === 'ladder-up' || current.basis === 'ladder-down'
    ? stepFrom(ex, current.basis === 'ladder-up' ? -1 : 1, e => stepAllowed(p, caps)(e) && !inDay.has(e.id)) : null
  return (back ? [back, ...ranked.filter(e => e.id !== back.id)] : ranked).slice(0, 5)
}
