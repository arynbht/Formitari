import { cropFor, spot, viewOf } from '../lib/figure'
import type { Muscle } from '../types'
import { BodyFigure } from './BodyFigure'
import './musclemap.css'

/** One exercise's muscles: the primary lit, secondaries as helpers, on the view and part of the body where the primary sits. */
export function MuscleThumb({ muscle, secondary = [], className = '' }: { muscle: Muscle; secondary?: Muscle[]; className?: string }) {
  const load: Partial<Record<Muscle, number>> = {}
  for (const s of secondary) load[s] = 0.5
  load[muscle] = 1
  const part = cropFor([muscle])
  // The big legs are cut again for a square: calves sit below the thighs.
  const crop = part !== 'legs' ? part : spot(muscle, 'thighs') ? 'thighs' : 'shins'
  return (
    <span className={`mm-thumb ${className}`} aria-hidden="true">
      <BodyFigure load={load} view={viewOf(muscle)} crop={crop} />
    </span>
  )
}

/** One body, front on the left and back on the right, each muscle shaded by its share of the work (0 to 1). The caller gives the muscles in words too. */
export function MuscleMap({ load }: { load: Partial<Record<Muscle, number>> }) {
  return (
    <figure className="mm">
      <BodyFigure load={load} crop="full" />
      <figcaption><span>Front</span><span>Back</span></figcaption>
    </figure>
  )
}

/** Work per muscle for a list of exercises: primary counts 1 per set, secondary half, scaled so the busiest muscle is 1. */
export function muscleLoad(items: { muscle: Muscle; secondary: Muscle[]; sets: number }[]): Partial<Record<Muscle, number>> {
  const raw: Partial<Record<Muscle, number>> = {}
  for (const it of items) {
    raw[it.muscle] = (raw[it.muscle] ?? 0) + it.sets
    for (const s of it.secondary) raw[s] = (raw[s] ?? 0) + it.sets / 2
  }
  const top = Math.max(1, ...Object.values(raw).map(v => v ?? 0))
  const out: Partial<Record<Muscle, number>> = {}
  for (const [k, v] of Object.entries(raw)) out[k as Muscle] = (v ?? 0) / top
  return out
}
