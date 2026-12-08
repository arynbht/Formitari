import type { Exercise } from '../types'
import { TRANSITION_SEC, WORK_SEC, warmUpSec } from './time'

export const SWITCH_SEC = 30

export interface Timed { ex: Exercise; role: string; sets: number; rest: number }

const muscles = (e: Exercise) => new Set([e.muscle, ...e.secondary])
const share = (a: Exercise, b: Exercise) => [...muscles(a)].some(m => muscles(b).has(m))

/** Pair neighbouring isolation exercises that share no muscle. The lead and core never pair. */
export function assignPairs<T extends Timed>(list: T[], enabled: boolean): Map<T, number> {
  const out = new Map<T, number>()
  if (!enabled) return out
  let id = 0
  for (let i = 0; i < list.length - 1; i++) {
    const a = list[i], b = list[i + 1]
    if (out.has(a) || a.role !== 'isolation' || b.role !== 'isolation' || share(a.ex, b.ex)) continue
    id++; out.set(a, id); out.set(b, id); i++
  }
  return out
}

/** Pair time: one transition, then each round is A + switch + B with the longer rest between rounds. */
export function pairSeconds(a: Timed, b: Timed): number {
  const n = Math.min(a.sets, b.sets)
  const rounds = n * (WORK_SEC + SWITCH_SEC + WORK_SEC) + Math.max(0, n - 1) * Math.max(a.rest, b.rest)
  const extraA = Math.max(0, a.sets - n), extraB = Math.max(0, b.sets - n)
  return TRANSITION_SEC + rounds + (extraA + extraB) * (WORK_SEC + Math.max(a.rest, b.rest))
}

export function plannedSeconds<T extends Timed>(list: T[], pairs: Map<T, number>, minutes: number): number {
  let t = warmUpSec(minutes)
  const seen = new Set<number>()
  for (const it of list) {
    const p = pairs.get(it)
    if (p === undefined) { t += it.sets * WORK_SEC + Math.max(0, it.sets - 1) * it.rest + TRANSITION_SEC; continue }
    if (seen.has(p)) continue
    seen.add(p)
    const partner = list.find(o => o !== it && pairs.get(o) === p)!
    t += pairSeconds(it, partner)
  }
  return t
}
