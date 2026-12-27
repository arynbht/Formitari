import type { Capability, Exercise, Profile, WorkoutRecord } from '../types'
import { BY_ID, EXERCISES } from '../data/exercises'
import { canPerform, lightestDumbbell } from './kit'
import { targetLoad } from './progression'
import { paramsFor, roleOf } from './goals'
import { distinctRotation, type DayDef, type SlotSpec } from './plan'
import { ladderStep, type LadderPlan } from './ladder'
import { deficit } from './stats'
import { hash } from './units'

const TIER_SCORE = { staple: 30, variant: 18, niche: 6 }
export const famKey = (e: Exercise) => `${e.family}|${e.pattern}`

/** Lead bonus for free weights (was 10 / 6). Larger than the stable hash term (0 to 20), so a staple barbell or dumbbell compound
 *  always outranks a staple machine for the lead; the 4-point barbell edge over dumbbells is unchanged. */
const LEAD_BONUS = { Barbell: 25, Dumbbell: 21 } as const
/** Penalty for a movement family a sibling day of a distinct rotation already uses for its main lifts. */
const SIBLING_FAMILY = 12

interface Avoid { ids: ReadonlySet<string>; fams: ReadonlySet<string> }
const NO_AVOID: Avoid = { ids: new Set(), fams: new Set() }

/** Bonus for the equipment the user favors: more than the staple-to-variant tier gap. */
const FAVOR_BONUS = 20
/** More for a beginner favoring bodyweight: their bodyweight moves are mostly variants and niche drills, against staples. */
const BEGINNER_BONUS = 28
/** Whether an exercise uses the favored equipment. For bodyweight, T-0043's isolation drills (towel curls, walkouts,
 *  wall sits: rows with a `level`) don't count, so loaded work keeps the slots bodyweight does poorly (lateral raises, leg curls, curls).
 *  A beginner's drills do count, except for leg curls: with full pull-ups and dips held back, too little is bodyweight without them. */
const isFavored = (ex: Exercise, { favor, experience }: Profile): boolean =>
  favor === 'dumbbells' ? ex.equipment === 'Dumbbell'
    : favor === 'free-weights' ? ex.equipment === 'Barbell' || ex.equipment === 'Dumbbell' || ex.equipment === 'Kettlebell'
      : favor === 'bodyweight' ? ex.equipment === 'Bodyweight' && (ex.compound || ex.muscle === 'Core' || ex.level === undefined ||
          (experience === 'Beginner' && ex.pattern !== 'knee_flexion'))
        : false

/** The gym rule: with loaded gear, T-0043's bodyweight rows (a `level`; the Nordic curl predates it) stay out of sight unless
 *  favored or asked for. score() gives them -60; ladders never step onto one; an emphasis never adds one. */
const gymHides = (e: Exercise, p: Profile, loaded: boolean) => e.equipment === 'Bodyweight' && loaded && !isFavored(e, p) &&
  e.level !== undefined && e.id !== 'nordic-curl' && e.muscle !== 'Core' && p.prefs[e.id] !== 'more'

/** A beginner gets no level 3 move while a level 1 or 2 one works the same muscle with their gear. */
const tooHard = (e: Exercise, p: Profile, caps: Set<Capability>) => p.experience === 'Beginner' && e.level === 3 &&
  EXERCISES.some(o => o.muscle === e.muscle && (o.level === 1 || o.level === 2) && canPerform(o, caps))

/** The reps a first isolation session aims for, and how far above that load the lightest dumbbell may be. */
const ISOLATION_REPS = 12, HEAVIEST_START = 1.5

/** For a beginner, an isolation exercise whose lightest dumbbell is far above where they would start, unless they asked
 *  for it or have already lifted that much on it. */
function tooHeavy(e: Exercise, { profile: p, caps, done }: PickEnv): boolean {
  const lightest = lightestDumbbell(caps)
  if (p.experience !== 'Beginner' || e.equipment !== 'Dumbbell' || e.compound || lightest === undefined || p.prefs[e.id] === 'more') return false
  return targetLoad(e, p, ISOLATION_REPS) * HEAVIEST_START < lightest &&
    !done.some(r => r.exercises.some(x => x.exerciseId === e.id && x.performed.some(s => s.done && s.weight >= lightest - 0.01)))
}

function score(ex: Exercise, spec: SlotSpec, ctx: {
  p: Profile; usedPatterns: Set<string>; recent: string[]; occurrence: number; block: number
  vol: Record<string, number>; loaded: boolean; dayName: string; siblingFams: ReadonlySet<string>
}): number {
  const { p } = ctx
  const favored = isFavored(ex, p)
  let s = TIER_SCORE[ex.tier]
  if (p.prefs[ex.id] === 'more') s += 40
  if (p.prefs[ex.id] === 'less') s -= 40
  const seed = spec.stable ? `b${ctx.block}` : `o${ctx.occurrence}`
  s += hash(`${seed}|${ctx.dayName}|${spec.key}|${ex.id}`) * (spec.stable ? 20 : 14)
  if (!spec.stable) {
    const idx = ctx.recent.indexOf(ex.id)              // variety: avoid what this day just used
    if (idx >= 0) s -= [22, 14, 8][idx] ?? 0
  }
  if (ctx.usedPatterns.has(ex.pattern) && !spec.repeatPattern) s -= 16
  // A favored bodyweight move is asked for, so the loaded-kit penalties below leave it alone
  if (ex.equipment === 'Bodyweight' && ctx.loaded && !favored && ex.muscle !== 'Core' && ex.family !== 'pullup' && ex.family !== 'dip') s -= 10
  // T-0043's bodyweight library never displaces loaded work unless asked for
  if (gymHides(ex, p, ctx.loaded)) s -= 60
  if (p.experience === 'Beginner' && (ex.level === 3 || (ex.family === 'pullup' && ex.level === undefined) || ex.family === 'dip' || ex.id === 'deadlift')) s -= 28
  if (favored) s += p.experience === 'Beginner' && p.favor === 'bodyweight' ? BEGINNER_BONUS : FAVOR_BONUS
  // Favoring dumbbells or bodyweight hands the barbell's lead edge to that equipment; the barbell drops to the dumbbell's
  if (spec.lead) {
    if ((p.favor === 'dumbbells' || p.favor === 'bodyweight') && (favored || ex.equipment === 'Barbell' || ex.equipment === 'Dumbbell')) s += favored ? LEAD_BONUS.Barbell : LEAD_BONUS.Dumbbell
    else s += ex.equipment === 'Barbell' ? LEAD_BONUS.Barbell : ex.equipment === 'Dumbbell' ? LEAD_BONUS.Dumbbell : 0
  }
  if (ctx.siblingFams.has(famKey(ex))) s -= SIBLING_FAMILY
  if (!spec.stable) s += deficit(ex.muscle, ctx.vol, p.experience) * 8
  return s
}

interface PickEnv { profile: Profile; caps: Set<Capability>; done: WorkoutRecord[]; vol: Record<string, number>; loaded: boolean }
export interface Pick { spec: SlotSpec; ex: Exercise }
type SiblingMain = Pick & { day: DayDef }

/** Picks one day's slot specs. `block` is passed in so sibling days can be simulated at the generating day's block. */
export function picker(day: DayDef, env: PickEnv, block: number) {
  const { profile, caps, vol, loaded } = env
  const sameDay = env.done.filter(h => h.name === day.name)
  const occurrence = sameDay.length
  const recent = sameDay.slice(0, 3).map(h => h.exercises.map(e => e.exerciseId))

  const used = new Set<string>(), usedFam = new Set<string>(), usedPatterns = new Set<string>()
  const picks: Pick[] = []
  const unmet: SlotSpec[] = []

  const eligible = (e: Exercise, spec?: SlotSpec) =>
    canPerform(e, caps) && !tooHard(e, profile, caps) && !profile.exclusions.includes(e.id) && !used.has(e.id) && !usedFam.has(famKey(e)) &&
    (!spec?.lead || e.compound || !EXERCISES.some(o => spec.muscles.includes(o.muscle) && spec.patterns.includes(o.pattern) && o.compound && canPerform(o, caps)))

  const claim = (spec: SlotSpec, ex: Exercise) => {
    picks.push({ spec, ex }); used.add(ex.id); usedFam.add(famKey(ex)); usedPatterns.add(ex.pattern)
  }
  /** The pool without what the lightest dumbbell is too heavy for, unless that is all there is. */
  const liftable = (pool: Exercise[]) => {
    const fits = pool.filter(e => !tooHeavy(e, env))
    return fits.length ? fits : pool
  }
  const best = (pool: Exercise[], spec: SlotSpec, avoid: Avoid = NO_AVOID) => {
    let top: Exercise | null = null, topScore = -Infinity
    for (const e of liftable(pool)) {
      // recent[i] holds the exercise ids of the i-th most recent session of this day
      const seen = Array.from({ length: 3 }, (_, i) => (recent[i]?.includes(e.id) ? e.id : ''))
      const sc = score(e, spec, { p: profile, usedPatterns, recent: seen, occurrence, block, vol, loaded, dayName: day.name, siblingFams: avoid.fams })
        + (spec.only ? (spec.only.length - spec.only.indexOf(e.id)) * 6 : 0)   // a curated slot prefers its earlier choices
      if (sc > topScore) { topScore = sc; top = e }
    }
    return top
  }
  /** A hinge slot (hamstrings first, glutes allowed) takes work that reaches the hamstrings when the gear has any: the leg
   *  curl is the first thing a short session drops, so this slot may be the week's only hamstring work. */
  const reachingHamstrings = (pool: Exercise[], spec: SlotSpec) => {
    if (spec.muscles[0] !== 'Hamstrings') return pool
    const fits = pool.filter(e => e.muscle === 'Hamstrings' || e.secondary.includes('Hamstrings') || profile.prefs[e.id] === 'more')
    return fits.length ? fits : pool
  }
  /** Fill every slot spec in priority order, an emphasis's slots last so the day's own picks stay as they are.
   *  A sibling's exercise is skipped unless it is the only option left. */
  const fillSpecs = (avoidFor: (spec: SlotSpec) => Avoid = () => NO_AVOID) => {
    for (const spec of [...day.specs].sort((a, b) => Number(!!a.emphasis) - Number(!!b.emphasis) || a.priority - b.priority)) {
      const pool = reachingHamstrings(liftable(EXERCISES.filter(e => spec.muscles.includes(e.muscle) && spec.patterns.includes(e.pattern) && (!spec.only || spec.only.includes(e.id)) && eligible(e, spec) &&
        !(spec.emphasis && gymHides(e, profile, loaded)))), spec)
      const avoid = avoidFor(spec)
      const fresh = pool.filter(e => !avoid.ids.has(e.id))
      const pick = best(fresh.length ? fresh : pool, spec, avoid)
      if (pick) claim(spec, pick); else if (spec.required) unmet.push(spec)
    }
  }
  return { picks, unmet, usedPatterns, eligible, claim, best, fillSpecs }
}

const toAvoid = (ids: Iterable<string>): Avoid => {
  const set = new Set(ids)
  return { ids: set, fams: new Set([...set].map(id => famKey(BY_ID[id]))) }
}

/**
 * Days of a distinct rotation (full body A/B) must not repeat each other. Without needing history:
 * - main (stable) lifts: each day, in rotation order, picks around the main lifts of the days before it;
 * - other slots pick around the main lifts of every other day in the rotation.
 * Siblings are simulated at the generating day's block, so a day's main lifts never change inside its own block.
 * Returns what this day's stable and non-stable slots should avoid.
 */
export function siblingAvoidance(day: DayDef, env: PickEnv, block: number, mains?: SiblingMain[]): ((spec: SlotSpec) => Avoid) | undefined {
  const rotation = distinctRotation(day)
  if (!rotation) return undefined
  const earlier = new Set<string>(), others = new Set<string>()
  const prior = new Set<string>()
  for (const d of rotation) {
    const self = d.name === day.name
    if (self) prior.forEach(id => earlier.add(id))
    // This day is simulated too: its main lifts are what the later days must pick around.
    const sim = picker(self ? day : d, env, block)
    const before = toAvoid(prior)
    sim.fillSpecs(spec => (spec.stable ? before : NO_AVOID))
    for (const p of sim.picks) if (p.spec.stable) { prior.add(p.ex.id); if (!self) { others.add(p.ex.id); mains?.push({ day: d, ...p }) } }
  }
  const stableAvoid = toAvoid(earlier), otherAvoid = toAvoid(others)
  return spec => (spec.stable ? stableAvoid : otherAvoid)
}

/** Gear-limited days (e.g. bodyweight only): top up to `goal` with any performable work for the day's focus muscles
 *  (on a curated day, only from the exercises its slots allow). `count` is how many of the day's own picks there are. */
export function topUp(chosen: ReturnType<typeof picker>, day: DayDef, goal: number, count: () => number) {
  const { picks, usedPatterns, eligible, claim, best } = chosen
  const curated = day.specs.some(s => s.only) ? new Set(day.specs.flatMap(s => s.only ?? [])) : null
  const extraSpec = (m: string): SlotSpec => ({ key: `extra-${m}`, muscles: [m as never], patterns: [], priority: 9, repeatPattern: true })
  let guard = 0
  while (count() < goal && guard++ < 8) {
    let added = false
    for (const m of day.focus) {
      if (count() >= goal) break
      if (m === 'Core' && picks.some(p => p.ex.muscle === 'Core')) continue
      const spec = extraSpec(m)
      const pool = EXERCISES.filter(e => e.muscle === m && eligible(e) && !usedPatterns.has(e.pattern) && (!curated || curated.has(e.id)))
      const pick = best(pool, spec)
      if (pick) { claim(spec, pick); added = true }
    }
    if (!added) break
  }
}

/** Bodyweight ladders (T-0044), in main (stable) slots only: accessories keep rotating. A main-slot pick on a ladder goes to
 *  the user's step on it for this day, or one step up or down, and says why. A step never lands on a sibling day's main
 *  lift (as picked or as its own ladder places it) or on anything else in the day, and with loaded gear it never lands
 *  on a T-0043 row the picker hides (the -60 in score()). Gentle days keep their curated lists.
 *  Moves the picks in place and returns the plan for each exercise it placed. */
export function placeLadders(picks: Pick[], siblingMains: SiblingMain[], ctx: {
  day: DayDef; profile: Profile; kitProfile: Profile; caps: Set<Capability>; history: WorkoutRecord[]
  today: string; deload: boolean; minutes: number; loaded: boolean
}): Map<string, LadderPlan> {
  const { day, profile, kitProfile, caps, history, today, deload, minutes, loaded } = ctx
  const ladders = new Map<string, LadderPlan>()
  if (day.gentle) return ladders
  const ctxFor = (d: DayDef, spec: SlotSpec, taken?: ReadonlySet<string>) => ({
    profile: kitProfile, caps, history, today, deload, dayName: d.name, allow: (e: Exercise) => !gymHides(e, profile, loaded) && !tooHard(e, profile, caps), taken,
    range: (e: Exercise) => paramsFor(profile.goal, profile.experience, e, roleOf(e, !!spec.lead), minutes).range,
  })
  const taken = new Set<string>()
  for (const m of siblingMains) {
    taken.add(m.ex.id)
    const at = ladderStep(m.ex, ctxFor(m.day, m.spec))
    if (at) taken.add(at.ex.id)
  }
  for (const pk of picks) {
    if (!pk.spec.stable) continue
    const busy = new Set([...taken, ...picks.filter(o => o !== pk).map(o => o.ex.id)])
    const plan = ladderStep(pk.ex, ctxFor(day, pk.spec, busy))
    if (plan) { pk.ex = plan.ex; ladders.set(plan.ex.id, plan) }
  }
  return ladders
}
