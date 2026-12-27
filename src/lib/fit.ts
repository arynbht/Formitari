import type { Exercise, Profile, WorkoutExercise } from '../types'
import { paramsFor, roleOf, type RoleParams } from './goals'
import type { SlotSpec } from './plan'
import type { EmphasisDef } from './emphasis'
import type { Pick } from './picker'
import { deficit } from './stats'
import { assignPairs, plannedSeconds } from './supersets'
import { exerciseSeconds } from './time'

/** bonus: the emphasis's extra set, already in `ideal` */
export interface Item extends Pick { rp: RoleParams; role: WorkoutExercise['role']; ideal: number; drop: number; bonus: number }

/** Run order: lead, compounds, isolation, core. */
export const ROLE_ORDER = { lead: 0, compound: 1, isolation: 2, core: 3 } as const

/** The picks with their sets and drop order, capped to `cap` by `capRank` and returned in run order. */
export function buildItems(picks: Pick[], ctx: {
  profile: Profile; minutes: number; deload: boolean; vol: Record<string, number>; emph: EmphasisDef | null; cap: number
  rank: (spec: SlotSpec) => number; capRank: (spec: SlotSpec) => number
}): Item[] {
  const { profile, minutes, deload, vol, emph, cap, rank, capRank } = ctx
  return picks.map(({ spec, ex }) => {
    const role = roleOf(ex, !!spec.lead)
    const rp = paramsFor(profile.goal, profile.experience, ex, role, minutes)
    let ideal = rp.sets
    if (deload) ideal = Math.max(2, ideal - 1)
    // The emphasis's extra set, on the day's own slots for its muscles; a deload week keeps its lighter volume.
    const bonus = emph && !deload && !spec.emphasis && emph.muscles.includes(ex.muscle) ? 1 : 0
    ideal += bonus
    const drop = spec.required || spec.lead ? spec.priority - 100 : rank(spec) - deficit(ex.muscle, vol, profile.experience) * 2
    return { spec, ex, rp, role, ideal, drop, bonus }
  }).sort((a, b) => capRank(a.spec) - capRank(b.spec)).slice(0, cap)
    .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || rank(a.spec) - rank(b.spec))
}

/** The items as the superset and timing rules read them, with the sets each has now. */
const timed = (live: Item[], sets: ReadonlyMap<Item, number>) => live.map(i => Object.assign(i, { sets: sets.get(i)!, rest: i.rp.rest }))

function secondsOf(live: Item[], sets: ReadonlyMap<Item, number>, superOn: boolean, minutes: number): number {
  const rows = timed(live, sets)
  return plannedSeconds(rows, assignPairs(rows, superOn), minutes)
}

// Accessories top out at 3 sets, plus the emphasis's extra one.
const most = (i: Item) => 3 + i.bonus

/** Fits the session to the budget: accessories go to 2 sets, then they are dropped, lowest priority first, down to three
 *  exercises. Only then does the lead go down to 3 sets, and if that is still too long (a gentle day's cardio in half an
 *  hour) a third exercise goes too. Sets are handed back while it fits. An exercise in `keep` stays, with at least that
 *  many sets. */
function fitOnce(items: Item[], keep: ReadonlyMap<Item, number>, budget: number, time: (live: Item[], sets: Map<Item, number>) => number) {
  const sets = new Map<Item, number>(items.map(i => [i, i.ideal]))
  const live = [...items]
  const over = () => time(live, sets) > budget
  const byDrop = [...items].sort((a, b) => b.drop - a.drop)
  const least = (i: Item) => Math.max(i.role === 'lead' ? 3 : 2, keep.get(i) ?? 0)
  let trimmed = false
  for (const i of items) if (i.role !== 'lead' && sets.get(i)! > most(i)) sets.set(i, most(i))
  if (over()) trimmed = true
  for (const i of byDrop) { if (!over()) break; if (i.role !== 'lead' && sets.get(i)! > least(i)) sets.set(i, least(i)) }
  const dropDownTo = (count: number) => {
    for (const i of byDrop) {
      if (!over() || live.length <= count) break
      if (i.role === 'lead' || keep.has(i) || !sets.has(i)) continue
      live.splice(live.indexOf(i), 1); sets.delete(i)
    }
  }
  dropDownTo(3)
  for (const i of items.filter(x => x.role === 'lead')) while (over() && sets.get(i)! > least(i)) sets.set(i, sets.get(i)! - 1)
  dropDownTo(2)
  // Hand sets back (never above ideal) while it still fits.
  for (let pass = 0; pass < 3; pass++) {
    for (const i of [...live].sort((a, b) => a.drop - b.drop)) {
      const s = sets.get(i)!
      if (s < i.ideal && s < (i.role === 'lead' ? i.ideal : most(i))) {
        sets.set(i, s + 1)
        if (over()) sets.set(i, s)
      }
    }
  }
  return { sets, live, trimmed, fits: !over() }
}

/** An emphasis never costs a main lift its place or a set it gets on the plain day, nor a required slot its place. It asks,
 *  most wanted first, for its added exercises and for one more set on the day's own work for its muscles. */
function emphasisClaims(items: Item[], plain: ReadonlyMap<string, number> | null, isAdded: (spec: SlotSpec, ex: Exercise) => boolean) {
  const keep = new Map<Item, number>()
  const asks: [Item, number][] = []
  if (plain) {
    for (const i of items) if ((i.spec.stable || i.spec.required) && plain.has(i.ex.id)) keep.set(i, i.spec.stable ? plain.get(i.ex.id)! : 2)
    const byNeed = [...items].sort((a, b) => a.drop - b.drop)
    for (const i of byNeed) if (isAdded(i.spec, i.ex)) asks.push([i, 2])
    for (const i of byNeed) if (i.bonus && plain.has(i.ex.id)) asks.push([i, plain.get(i.ex.id)! + 1])
  }
  return { keep, asks }
}

/** The session that fits `budget` seconds, with each exercise's sets and superset. `plain` is the sets per exercise of the
 *  day without its emphasis (null without one): the lowest-priority accessories make room for what the emphasis asks,
 *  and when even that can't fit the least wanted ask goes first. */
export function fitSession(items: Item[], ctx: {
  budget: number; minutes: number; superOn: boolean
  plain: ReadonlyMap<string, number> | null; isAdded: (spec: SlotSpec, ex: Exercise) => boolean
}) {
  const { budget, minutes, superOn } = ctx
  const time = (live: Item[], sets: Map<Item, number>) => secondsOf(live, sets, superOn, minutes)
  const { keep, asks } = emphasisClaims(items, ctx.plain, ctx.isAdded)
  let n = asks.length
  let fitted = fitOnce(items, new Map([...keep, ...asks.slice(0, n)]), budget, time)
  while (!fitted.fits && n > 0) fitted = fitOnce(items, new Map([...keep, ...asks.slice(0, --n)]), budget, time)
  const { live, sets, trimmed } = fitted
  const final = timed(live, sets)
  const pairs = assignPairs(final, superOn)
  return {
    rows: final.map(item => ({ item, sets: item.sets, pair: pairs.get(item) })),
    seconds: time(live, sets),
    trimmed: trimmed && live.length < items.length,
  }
}

/** The fill-in exercise for one slot if it fits in `left` seconds at its full sets. */
export function fitFillIn(ex: Exercise, ctx: { profile: Profile; minutes: number; deload: boolean; left: number }) {
  const { profile, minutes, deload, left } = ctx
  const role = roleOf(ex, false)
  const rp = paramsFor(profile.goal, profile.experience, ex, role, minutes)
  const sets = Math.min(3, deload ? Math.max(2, rp.sets - 1) : rp.sets)
  const seconds = exerciseSeconds(sets, rp.rest)
  return seconds > left ? null : { role, rp, sets, seconds }
}
