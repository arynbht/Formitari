import type { Capability, Extra, Muscle, Profile, Region, Stretch, WorkoutRecord } from '../types'
import { STRETCHES, STRETCH_BY_ID } from '../data/stretches'
import { recovering } from './recovery'
import { completed } from './stats'
import { warmUpSec } from './time'
import { addDays, hash } from './units'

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
 * A stretch the last session of this day didn't use gets an edge of `fresh` points, and the same set is never repeated when another option fits.
 * Each `must` area (a tight spot) is reached first, one at a time, before the rest of the targets; it weighs above them all.
 * At least one stretch reaches a `oneOf` area: the last place, and the time for it, are held until one does.
 */
function pick(pool: Stretch[], targets: Region[], count: number, previous: Set<string>,
  { budget = Infinity, must = [] as Region[], oneOf = [] as Region[], fresh = 2 } = {}): Stretch[] {
  const ranked = must.length ? [...must, ...targets.filter(r => !must.includes(r))] : targets
  const weight = (r: Region) => { const i = ranked.indexOf(r); return i < 0 ? 0 : ranked.length - i }
  const out: Stretch[] = [], covered = new Set<Region>()
  let left = budget
  const reaches = (s: Stretch) => s.regions.some(r => oneOf.includes(r))
  const oneOfSeconds = Math.min(...pool.filter(reaches).map(stretchSeconds))
  const owed = () => oneOf.length > 0 && !out.some(reaches)
  while (out.length < count) {
    const open = pool.filter(s => !out.includes(s) && stretchSeconds(s) <= left &&
      (!owed() || reaches(s) || (out.length < count - 1 && left - stretchSeconds(s) >= oneOfSeconds)))
    const need = must.find(r => !covered.has(r) && open.some(s => s.regions.includes(r)))
    let top: Stretch | null = null, topScore = -Infinity
    for (const s of open) {
      if (need && !s.regions.includes(need)) continue
      const sc = s.regions.reduce((t, r) => t + (covered.has(r) ? 0 : weight(r) * 4) + (weight(r) > 0 ? 1 : -2), 0) + (previous.has(s.name) ? 0 : fresh)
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
    const alt = pool.filter(s => !out.includes(s) && !previous.has(s.name) && stretchSeconds(s) <= left + stretchSeconds(last) && lost.every(r => s.regions.includes(r)) && (!owed() || reaches(s)))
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
 *  With tight spots, one of them works the first spot. A drill from the last session of this day comes back only when no
 *  other fits. */
export function warmUp(focus: Muscle[], minutes: number, ctx: MobilityCtx): Extra[] {
  if (minutes < 30) return []
  const targets: Region[] = focus
  const must = ctx.tight?.slice(0, 1) ?? []
  const pool = STRETCHES.filter(s => s.style === 'dynamic' && usable(s, ctx) && s.regions.some(r => targets.includes(r) || must.includes(r)))
  // `fresh` outweighs any coverage score, so every unused drill ranks above every used one.
  const picks = pick(pool, targets, minutes >= 60 ? 5 : minutes > 30 ? 4 : 3, names(ctx.previous, 'warmup'), { budget: warmUpSec(minutes), must, fresh: 1000 })
  return inOrder(picks, ['floor', 'seated', 'wall', 'standing']).map(s => toExtra(s, 'warmup', 'warm'))
}

/** Static stretches for the muscles trained, the first ones first, holding for at most `budget` seconds in all. Each tight
 *  spot gets one of them first, while the count allows; one stretch is always for a trained muscle. */
export function coolDown(trained: Muscle[], count: number, ctx: MobilityCtx, budget = Infinity): Extra[] {
  const targets: Region[] = trained
  const must = ctx.tight ?? []
  const pool = STRETCHES.filter(s => s.style === 'static' && usable(s, ctx) && s.regions.some(r => targets.includes(r) || must.includes(r)))
  return inOrder(pick(pool, targets, count, names(ctx.previous, 'mobility'), { budget, must, oneOf: targets }), ['standing', 'wall', 'seated', 'floor']).map(s => toExtra(s, 'mobility', 'cool'))
}

/** The time shown for an extra: per side for a stretch done on each side. */
export function extraTime(x: Extra): string {
  if (STRETCH_BY_ID[x.id.replace(/^(warm|cool)-/, '')]?.perSide) return `${Math.round(x.seconds / 2)}s each side`
  return x.seconds >= 120 ? `${Math.round(x.seconds / 60)} min` : `${x.seconds}s`
}

/** The areas someone can pick for a stretch session, and the regions each one covers. */
export type Area = 'Neck' | 'Shoulders' | 'Chest and arms' | 'Upper back' | 'Lower back' | 'Hips' | 'Hamstrings' | 'Quads' | 'Calves and ankles'
export const AREAS: Record<Area, Region[]> = {
  Neck: ['Neck', 'Traps'],
  Shoulders: ['Shoulders', 'Rear Delts', 'Side Delts'],
  'Chest and arms': ['Chest', 'Biceps', 'Triceps', 'Forearms', 'Wrists'],
  'Upper back': ['Back', 'Thoracic spine', 'Traps'],
  'Lower back': ['Lower back', 'Core'],
  Hips: ['Hip flexors', 'Glutes', 'Adductors', 'Abductors'],
  Hamstrings: ['Hamstrings'],
  Quads: ['Quads'],
  'Calves and ankles': ['Calves', 'Ankles'],
}
export const STRETCH_MINUTES = [10, 15, 20, 30, 45] as const
/** Seconds to get into position before each item of a stretch session. */
export const PREP_SEC = 5

const ALL_REGIONS = [...new Set(STRETCHES.flatMap(s => s.regions))]
const regionsOf = (x: Extra) => STRETCH_BY_ID[x.id.replace(/^(warm|cool)-/, '')]?.regions ?? []
const round5 = (n: number) => Math.round(n / 5) * 5

/** How long a stretch session takes: every item, plus the time to get into position for it. */
export const stretchTotal = (extras: Extra[]) => extras.reduce((t, x) => t + x.seconds + PREP_SEC, 0)

export interface StretchInput {
  minutes: number
  areas: Area[]
  history: WorkoutRecord[]
  today: string
  now: number                      // the end of the 48-hour window for recent training
  ctx: Omit<MobilityCtx, 'previous'>
}

/**
 * A stretch session of about `minutes`: 2 to 4 minutes of dynamic moves, static holds grouped standing, seated, then floor,
 * and slow breathing to finish. Regions weigh in this order: areas picked today, muscles trained in the last 48 hours,
 * regions not stretched in the last 14 days. The date settles close calls, so the next day's session differs.
 */
export function generateMobility(input: StretchInput): Extra[] {
  const { minutes, today, ctx } = input
  const target = minutes * 60
  const done = completed(input.history)
  const previous = new Set(done.find(r => r.kind === 'mobility')?.extras?.map(x => x.name) ?? [])
  const stretched = new Set(done.filter(r => r.date >= addDays(today, -14)).flatMap(r => (r.extras ?? []).filter(x => x.done).flatMap(regionsOf)))
  const weight = new Map<Region, number>()
  const raise = (r: Region, w: number) => weight.set(r, Math.max(weight.get(r) ?? 0, w))
  for (const r of ALL_REGIONS) if (!stretched.has(r)) raise(r, 1)
  for (const m of recovering(input.history, input.now)) raise(m, 4)
  for (const a of input.areas) for (const r of AREAS[a]) raise(r, 8)
  if (!weight.size) for (const r of ALL_REGIONS) raise(r, 1)

  // Each pick covers its regions; a region counts less every time it's covered again, so the session spreads.
  const covered = new Map<Region, number>()
  const score = (s: Stretch) => s.regions.reduce((t, r) => t + (weight.get(r) ?? 0) * 0.75 ** (covered.get(r) ?? 0), 0)
    + (previous.has(s.name) ? 0 : 0.5) + hash(`${today}|${s.id}`) * 1.5
  const take = (pool: Stretch[], budget: number, secs: (s: Stretch) => number) => {
    const out: Stretch[] = []
    let left = budget
    for (;;) {
      let top: Stretch | null = null, best = -Infinity
      for (const s of pool) {
        if (out.includes(s) || secs(s) + PREP_SEC > left) continue
        const sc = score(s)
        if (sc > best) { best = sc; top = s }
      }
      if (!top) return out
      out.push(top); left -= secs(top) + PREP_SEC
      for (const r of top.regions) covered.set(r, (covered.get(r) ?? 0) + 1)
    }
  }

  const ok = (s: Stretch) => usable(s, { ...ctx, previous: [] })
  const moves = take(STRETCHES.filter(s => s.style === 'dynamic' && ok(s)), minutes <= 10 ? 120 : minutes <= 20 ? 180 : 240, stretchSeconds)
  const warm = inOrder(moves, ['floor', 'seated', 'wall', 'standing']).map(s => toExtra(s, 'warmup', 'warm'))
  const breathe: Extra = {
    id: 'breathe', name: 'Slow breathing', kind: 'mobility', seconds: minutes >= 30 ? 120 : 60, done: false,
    cue: `${ctx.gentle ? 'Sit comfortably' : 'Lie on your back or sit'} and let your shoulders drop. Breathe in through the nose for four counts and out for six.`,
  }
  // A dedicated session holds longer than a cool-down: up to twice as long, at most a minute a side.
  const stretchBy = minutes >= 30 ? 2 : minutes >= 20 ? 1.5 : 1
  const hold = (s: Stretch) => Math.min(60, round5(s.seconds * stretchBy)) * (s.perSide ? 2 : 1)
  const seconds = new Map<Stretch, number>()
  const total = (list: Stretch[]) => list.reduce((t, s) => t + (seconds.get(s) ?? hold(s)) + PREP_SEC, 0)
  /** Lengthens the holds in `list` by about `extra` seconds in all, in proportion, up to 90 seconds a side. */
  const grow = (list: Stretch[], extra: number) => {
    const held = list.reduce((t, s) => t + (seconds.get(s) ?? hold(s)), 0)
    if (extra <= 0 || !held) return
    for (const s of list) {
      const cur = seconds.get(s) ?? hold(s), sides = s.perSide ? 2 : 1
      seconds.set(s, Math.min(90 * sides, cur + round5((extra * cur) / held / sides) * sides))
    }
  }

  // At least half the hold time goes to what matters most today: the areas picked, or else the muscles just trained.
  // The rest spreads over everything else, and when the library runs short (a long gentle session), the holds grow.
  const budget = target - stretchTotal([...warm, breathe])
  const top = Math.max(...weight.values())
  const focus = (s: Stretch) => top > 1 && s.regions.some(r => weight.get(r) === top)
  const statics = STRETCHES.filter(s => s.style === 'static' && ok(s))
  const first = take(statics.filter(focus), budget * 0.55, hold)
  grow(first, budget * 0.5 - total(first))
  const rest = take(statics.filter(s => !first.includes(s)), budget - total(first), hold)
  const picked = [...first, ...rest]
  grow(first, budget - total(picked))
  grow(picked, budget - total(picked))
  const holds = inOrder(picked, ['standing', 'wall', 'seated', 'floor'])
    .map(s => ({ ...toExtra(s, 'mobility', 'cool'), seconds: seconds.get(s) ?? hold(s) }))
  return [...warm, ...holds, breathe]
}
