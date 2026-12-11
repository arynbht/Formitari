import type { Capability, Extra, Muscle, Profile, Region, Stretch } from '../types'
import { STRETCHES, STRETCH_BY_ID } from '../data/stretches'
import { warmUpSec } from './time'

export interface MobilityCtx {
  level: 1 | 2 | 3                 // the hardest stretch allowed
  gentle: boolean                  // gentle day: no floor work, and the gentle-only stretches join in
  caps: ReadonlySet<Capability>
  previous: Extra[]                // the extras of the last session of this day
  tight?: Region[]                 // the user's tight spots, first ones first
}

export const maxLevel = (p: Profile, gentle: boolean): MobilityCtx['level'] => (gentle ? 1 : p.experience === 'Beginner' ? 2 : 3)

const usable = (s: Stretch, ctx: MobilityCtx) =>
  s.level <= ctx.level && (ctx.gentle ? s.position !== 'floor' : !s.gentle) &&
  s.needs.every(n => n === 'wall' || n === 'towel' || ctx.caps.has(n))

/** A stretch done on each side takes its time twice. */
export const stretchSeconds = (s: Stretch) => s.seconds * (s.perSide ? 2 : 1)

/**
 * Greedy pick: each step takes the stretch that reaches the most targets not yet covered, earlier targets weighing more,
 * and loses a little for each area it works that isn't a target.
 * A stretch the last session of this day didn't use gets a small edge, and the same set is never repeated when another option fits.
 * Each `must` area (a tight spot) is reached first, one at a time, before the rest of the targets; it weighs above them all.
 */
function pick(pool: Stretch[], targets: Region[], count: number, previous: Set<string>, budget = Infinity, must: Region[] = []): Stretch[] {
  const ranked = must.length ? [...must, ...targets.filter(r => !must.includes(r))] : targets
  const weight = (r: Region) => { const i = ranked.indexOf(r); return i < 0 ? 0 : ranked.length - i }
  const out: Stretch[] = [], covered = new Set<Region>()
  let left = budget
  while (out.length < count) {
    const need = must.find(r => !covered.has(r) && pool.some(s => !out.includes(s) && s.regions.includes(r) && stretchSeconds(s) <= left))
    let top: Stretch | null = null, topScore = -Infinity
    for (const s of pool) {
      if (out.includes(s) || stretchSeconds(s) > left || (need && !s.regions.includes(need))) continue
      const sc = s.regions.reduce((t, r) => t + (covered.has(r) ? 0 : weight(r) * 4) + (weight(r) > 0 ? 1 : -2), 0) + (previous.has(s.name) ? 0 : 2)
      if (sc > topScore) { topScore = sc; top = s }
    }
    if (!top) break
    out.push(top); top.regions.forEach(r => covered.add(r)); left -= stretchSeconds(top)
  }
  if (out.length > 0 && out.length === previous.size && out.every(s => previous.has(s.name))) {
    const last = out.pop()!
    const shared = (s: Stretch) => s.regions.filter(r => last.regions.includes(r)).length
    // a tight spot only the dropped stretch reached must stay reached
    const lost = must.filter(r => last.regions.includes(r) && !out.some(s => s.regions.includes(r)))
    const alt = pool.filter(s => !out.includes(s) && !previous.has(s.name) && stretchSeconds(s) <= left + stretchSeconds(last) && lost.every(r => s.regions.includes(r)))
      .sort((a, b) => shared(b) - shared(a))[0]
    out.push(alt ?? last)
  }
  return out
}

const names = (extras: Extra[], kind: Extra['kind']) => new Set(extras.filter(x => x.kind === kind).map(x => x.name))
const toExtra = (s: Stretch, kind: 'warmup' | 'mobility', prefix: string): Extra =>
  ({ id: `${prefix}-${s.id}`, name: s.name, kind, seconds: stretchSeconds(s), cue: s.cue, done: false })
/** Warm-ups start low and finish standing; cool-downs start standing and finish low. */
const inOrder = (list: Stretch[], order: Stretch['position'][]) => [...list].sort((a, b) => order.indexOf(a.position) - order.indexOf(b.position))

/** 3 to 5 dynamic drills for the day's focus muscles, inside the warm-up time the session already allows.
 *  With tight spots, one of them works the first spot. */
export function warmUp(focus: Muscle[], minutes: number, ctx: MobilityCtx): Extra[] {
  if (minutes < 30) return []
  const targets: Region[] = focus
  const must = ctx.tight?.slice(0, 1) ?? []
  const pool = STRETCHES.filter(s => s.style === 'dynamic' && usable(s, ctx) && s.regions.some(r => targets.includes(r) || must.includes(r)))
  const picks = pick(pool, targets, minutes >= 60 ? 5 : minutes > 30 ? 4 : 3, names(ctx.previous, 'warmup'), warmUpSec(minutes), must)
  return inOrder(picks, ['floor', 'seated', 'wall', 'standing']).map(s => toExtra(s, 'warmup', 'warm'))
}

/** Static stretches for the muscles trained, the first ones first. Each tight spot gets one of them first, while the count allows. */
export function coolDown(trained: Muscle[], count: number, ctx: MobilityCtx): Extra[] {
  const targets: Region[] = trained
  const must = ctx.tight ?? []
  const pool = STRETCHES.filter(s => s.style === 'static' && usable(s, ctx) && s.regions.some(r => targets.includes(r) || must.includes(r)))
  return inOrder(pick(pool, targets, count, names(ctx.previous, 'mobility'), Infinity, must), ['standing', 'wall', 'seated', 'floor']).map(s => toExtra(s, 'mobility', 'cool'))
}

/** The time shown for an extra: per side for a stretch done on each side. */
export function extraTime(x: Extra): string {
  if (STRETCH_BY_ID[x.id.replace(/^(warm|cool)-/, '')]?.perSide) return `${Math.round(x.seconds / 2)}s each side`
  return x.seconds >= 120 ? `${Math.round(x.seconds / 60)} min` : `${x.seconds}s`
}
