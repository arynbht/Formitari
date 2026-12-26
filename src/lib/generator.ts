import type { Capability, Emphasis, Exercise, Extra, Profile, Setup, WeightPlan, WorkoutExercise, WorkoutRecord } from '../types'
import { BY_ID, EXERCISES } from '../data/exercises'
import { canPerform, capabilities, effectiveProfile, hasLoadedKit } from './kit'
import { paramsFor, roleOf, type RoleParams } from './goals'
import { distinctRotation, isFillIn, slotAt, type DayDef, type SlotSpec } from './plan'
import { prescribe, prescribeHold, prescribeStep } from './progression'
import { ladderStep, stepAllowed, stepFrom, type LadderPlan } from './ladder'
import { completed, deficit, doneSets, weeklyVolume } from './stats'
import { buildExtras, extrasSeconds } from './extras'
import { programSessions } from './foundation'
import { assignPairs, plannedSeconds } from './supersets'
import { exerciseSeconds, maxExercises } from './time'
import { daysBetween, hash, todayISO } from './units'
import { emphasisDef, planEmphasis } from './emphasis'

export const BLOCK_LENGTH = 4 // sessions a main lift stays put before it rotates
/** Fill-in slots (see plan.ts) are only tried in sessions at least this long. */
export const FILL_IN_MINUTES = 60

export interface Feasibility {
  status: 'ok' | 'limited' | 'infeasible'
  reason: string
  alternatives: string[]
}
export interface Generated {
  day: DayDef
  exercises: WorkoutExercise[]
  extras: Extra[]
  feasibility: Feasibility
  deload: boolean
  seconds: number
  targetCount: number
  trimmed: boolean
  /** Built from the user's own week (Profile.custom), not picked here */
  custom?: true
  /** Only with an emphasis that changed nothing: why (no room, a deload week, or nothing in the gear to add) */
  emphasisNote?: string
}
export interface GenInput {
  profile: Profile
  history: WorkoutRecord[]
  seq: number
  setup?: Setup
  minutes?: number
  today?: string
  day?: DayDef
  weightPlan?: WeightPlan | null
  /** today-only extra work for some muscles (T-0051); missing or 'none' changes nothing */
  emphasis?: Emphasis
}

export function isDeloadWeek(p: Profile, today: string): boolean {
  const week = Math.floor(daysBetween(p.startedOn, today) / 7)
  return week >= 5 && (week + 1) % 6 === 0
}

/** bonus: the emphasis's extra set, already in `ideal` */
interface Item { spec: SlotSpec; ex: Exercise; rp: RoleParams; role: WorkoutExercise['role']; ideal: number; drop: number; bonus: number }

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
/** Whether an exercise uses the favored equipment. For bodyweight, T-0043's isolation drills (towel curls, walkouts,
 *  wall sits: rows with a `level`) don't count, so loaded work keeps the slots bodyweight does poorly (lateral raises, leg curls, curls). */
const isFavored = (ex: Exercise, favor: Profile['favor']): boolean =>
  favor === 'dumbbells' ? ex.equipment === 'Dumbbell'
    : favor === 'free-weights' ? ex.equipment === 'Barbell' || ex.equipment === 'Dumbbell' || ex.equipment === 'Kettlebell'
      : favor === 'bodyweight' ? ex.equipment === 'Bodyweight' && (ex.compound || ex.muscle === 'Core' || ex.level === undefined)
        : false

/** The gym rule: with loaded gear, T-0043's bodyweight rows (a `level`; the Nordic curl predates it) stay out of sight unless
 *  favored or asked for. score() gives them -60; ladders never step onto one; an emphasis never adds one. */
const gymHides = (e: Exercise, p: Profile, loaded: boolean) => e.equipment === 'Bodyweight' && loaded && !isFavored(e, p.favor) &&
  e.level !== undefined && e.id !== 'nordic-curl' && e.muscle !== 'Core' && p.prefs[e.id] !== 'more'

function score(ex: Exercise, spec: SlotSpec, ctx: {
  p: Profile; usedPatterns: Set<string>; recent: string[]; occurrence: number; block: number
  vol: Record<string, number>; loaded: boolean; dayName: string; siblingFams: ReadonlySet<string>
}): number {
  const { p } = ctx
  const favored = isFavored(ex, p.favor)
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
  if (p.experience === 'Beginner' && (ex.level === 3 || ex.family === 'pullup' || ex.family === 'dip' || ex.id === 'deadlift')) s -= 28
  if (favored) s += FAVOR_BONUS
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

/** Picks one day's slot specs. `block` is passed in so sibling days can be simulated at the generating day's block. */
function picker(day: DayDef, env: PickEnv, block: number) {
  const { profile, caps, vol, loaded } = env
  const sameDay = env.done.filter(h => h.name === day.name)
  const occurrence = sameDay.length
  const recent = sameDay.slice(0, 3).map(h => h.exercises.map(e => e.exerciseId))

  const used = new Set<string>(), usedFam = new Set<string>(), usedPatterns = new Set<string>()
  const picks: { spec: SlotSpec; ex: Exercise }[] = []
  const unmet: SlotSpec[] = []

  const eligible = (e: Exercise, spec?: SlotSpec) =>
    canPerform(e, caps) && !profile.exclusions.includes(e.id) && !used.has(e.id) && !usedFam.has(famKey(e)) &&
    (!spec?.lead || e.compound || !EXERCISES.some(o => spec.muscles.includes(o.muscle) && spec.patterns.includes(o.pattern) && o.compound && canPerform(o, caps)))

  const claim = (spec: SlotSpec, ex: Exercise) => {
    picks.push({ spec, ex }); used.add(ex.id); usedFam.add(famKey(ex)); usedPatterns.add(ex.pattern)
  }
  const best = (pool: Exercise[], spec: SlotSpec, avoid: Avoid = NO_AVOID) => {
    let top: Exercise | null = null, topScore = -Infinity
    for (const e of pool) {
      // recent[i] holds the exercise ids of the i-th most recent session of this day
      const seen = Array.from({ length: 3 }, (_, i) => (recent[i]?.includes(e.id) ? e.id : ''))
      const sc = score(e, spec, { p: profile, usedPatterns, recent: seen, occurrence, block, vol, loaded, dayName: day.name, siblingFams: avoid.fams })
        + (spec.only ? (spec.only.length - spec.only.indexOf(e.id)) * 6 : 0)   // a curated slot prefers its earlier choices
      if (sc > topScore) { topScore = sc; top = e }
    }
    return top
  }
  /** Fill every slot spec in priority order, an emphasis's slots last so the day's own picks stay as they are.
   *  A sibling's exercise is skipped unless it is the only option left. */
  const fillSpecs = (avoidFor: (spec: SlotSpec) => Avoid = () => NO_AVOID) => {
    for (const spec of [...day.specs].sort((a, b) => Number(!!a.emphasis) - Number(!!b.emphasis) || a.priority - b.priority)) {
      const pool = EXERCISES.filter(e => spec.muscles.includes(e.muscle) && spec.patterns.includes(e.pattern) && (!spec.only || spec.only.includes(e.id)) && eligible(e, spec) &&
        !(spec.emphasis && gymHides(e, profile, loaded)))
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
function siblingAvoidance(day: DayDef, env: PickEnv, block: number, mains?: { day: DayDef; spec: SlotSpec; ex: Exercise }[]): ((spec: SlotSpec) => Avoid) | undefined {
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

export function generateWorkout(input: GenInput): Generated {
  const { profile, history, seq } = input
  const setup = input.setup ?? 'home'
  const minutes = input.minutes ?? profile.sessionMinutes
  const today = input.today ?? todayISO()
  const prof = effectiveProfile(profile, setup)
  const caps = capabilities(prof)
  const fullDay = input.day ?? slotAt(profile, seq)
  // Fill-in slots are left out of the day proper: the workout is built without them, then they go on top if they fit.
  const fills = fullDay.specs.filter(isFillIn)
  const day: DayDef = fills.length ? { ...fullDay, specs: fullDay.specs.filter(s => !isFillIn(s)) } : fullDay
  // An emphasis adds its new slots to the day it picks from and moves some of the day's own up for the time fitting; the
  // day's own slots still set the target and the gear top-up. The plain day (no emphasis) is the yardstick: what counts
  // as added, and what the main lifts keep. Gentle days keep their program.
  const emph = day.gentle ? null : emphasisDef(input.emphasis)
  const emphPlan = emph ? planEmphasis(day, emph) : null
  const pickDay: DayDef = emphPlan?.added.length ? { ...day, specs: [...day.specs, ...emphPlan.added] } : day
  const plain = emph ? new Map(generateWorkout({ ...input, emphasis: undefined }).exercises.map(e => [e.exerciseId, e.planned.length])) : null
  const rank = (spec: SlotSpec) => (emphPlan?.promoted.has(spec) ? emphPlan.priority : spec.priority)
  // The exercise cap keeps the highest priorities; with an emphasis, the day's required slots before its own.
  const capRank = (spec: SlotSpec) => (emph && spec.required ? 0 : rank(spec))
  const isAdded = (spec: SlotSpec, ex: Exercise) => (!!spec.emphasis || !!emphPlan?.promoted.has(spec)) && !plain?.has(ex.id)
  const done = completed(history)
  const sameDayCount = done.filter(h => h.name === day.name).length
  const block = Math.floor(sameDayCount / BLOCK_LENGTH)
  const vol = weeklyVolume(history, today)
  const deload = isDeloadWeek(profile, today)
  const cap = maxExercises(profile.experience, minutes)
  const loaded = hasLoadedKit(caps)

  const env: PickEnv = { profile, caps, done, vol, loaded }
  const { picks, unmet, usedPatterns, eligible, claim, best, fillSpecs } = picker(pickDay, env, block)
  const siblingMains: { day: DayDef; spec: SlotSpec; ex: Exercise }[] = []
  fillSpecs(siblingAvoidance(pickDay, env, block, siblingMains))
  const dayPicks = () => (emphPlan?.added.length ? picks.filter(p => !p.spec.emphasis).length : picks.length)

  // Gear-limited days (e.g. bodyweight only): top up with any performable work for the day's focus muscles
  // (on a curated day, only from the exercises its slots allow).
  const curated = day.specs.some(s => s.only) ? new Set(day.specs.flatMap(s => s.only ?? [])) : null
  const target = Math.min(cap, day.specs.length)
  const extraSpec = (m: string): SlotSpec => ({ key: `extra-${m}`, muscles: [m as never], patterns: [], priority: 9, repeatPattern: true })
  let guard = 0
  while (dayPicks() < Math.min(target, 4) && guard++ < 8) {
    let added = false
    for (const m of day.focus) {
      if (dayPicks() >= Math.min(target, 4)) break
      if (m === 'Core' && picks.some(p => p.ex.muscle === 'Core')) continue
      const spec = extraSpec(m)
      const pool = EXERCISES.filter(e => e.muscle === m && eligible(e) && !usedPatterns.has(e.pattern) && (!curated || curated.has(e.id)))
      const pick = best(pool, spec)
      if (pick) { claim(spec, pick); added = true }
    }
    if (!added) break
  }

  // Bodyweight ladders (T-0044), in main (stable) slots only: accessories keep rotating. A main-slot pick on a ladder goes to
  // the user's step on it for this day, or one step up or down, and says why. A step never lands on a sibling day's main
  // lift (as picked or as its own ladder places it) or on anything else in the day, and with loaded gear it never lands
  // on a T-0043 row the picker hides (the -60 in score()). Gentle days keep their curated lists.
  const ladders = new Map<string, LadderPlan>()
  if (!day.gentle) {
    const ctxFor = (d: DayDef, spec: SlotSpec, taken?: ReadonlySet<string>) => ({
      profile: prof, caps, history, today, deload, dayName: d.name, allow: (e: Exercise) => !gymHides(e, profile, loaded), taken,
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
  }
  // A ladder step progresses on this day's sessions only, the same ones its readiness is read from.
  const dayHistory = history.filter(r => r.name === day.name)
  const promise = Math.floor((sameDayCount + 1) / BLOCK_LENGTH) === block ? day.name : null

  // Build items, in run order: lead, compounds, isolation, core.
  const order = { lead: 0, compound: 1, isolation: 2, core: 3 } as const
  const items: Item[] = picks.map(({ spec, ex }) => {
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
    .sort((a, b) => order[a.role] - order[b.role] || rank(a.spec) - rank(b.spec))

  // Cool-down and finisher time comes off the top, so every length uses the same ladder (monotonic).
  // Warm-up drills for the day's focus muscles ride along; they fit the warm-up time already counted in the plan.
  const extras = buildExtras(profile, [...new Set(items.map(i => i.ex.muscle))], minutes, input.weightPlan, day.gentle ? { done: programSessions(history).length } : undefined,
    { caps, previous: done.find(h => h.name === day.name)?.extras, focus: day.focus })
  const budget = minutes * 60 - extrasSeconds(extras)
  const superOn = profile.experience !== 'Beginner' && profile.pairExercises !== false && minutes <= 45

  const sets = new Map<Item, number>()
  const live: Item[] = []
  const secondsOf = () => {
    const rows = live.map(i => Object.assign(i, { sets: sets.get(i)!, rest: i.rp.rest }))
    return plannedSeconds(rows as never[], assignPairs(rows as never[], superOn), minutes)
  }
  const byDrop = [...items].sort((a, b) => b.drop - a.drop)
  // Accessories top out at 3 sets, plus the emphasis's extra one.
  const most = (i: Item) => 3 + i.bonus
  let trimmed = false
  /** Fits the session to the budget: accessories go to 2 sets and the lead to 3, then accessories are dropped, lowest
   *  priority first, then sets are handed back while it fits. An exercise in `keep` stays, with at least that many sets. */
  const fit = (keep: ReadonlyMap<Item, number>) => {
    sets.clear(); for (const i of items) sets.set(i, i.ideal)
    live.splice(0, live.length, ...items)
    trimmed = false
    const least = (i: Item) => Math.max(i.role === 'lead' ? 3 : 2, keep.get(i) ?? 0)
    for (const i of items) if (i.role !== 'lead' && sets.get(i)! > most(i)) sets.set(i, most(i))
    if (secondsOf() > budget) trimmed = true
    for (const i of byDrop) { if (secondsOf() <= budget) break; if (i.role !== 'lead' && sets.get(i)! > least(i)) sets.set(i, least(i)) }
    for (const i of items.filter(x => x.role === 'lead')) while (secondsOf() > budget && sets.get(i)! > least(i)) sets.set(i, sets.get(i)! - 1)
    for (const i of byDrop) {
      if (secondsOf() <= budget || live.length <= 3) break
      if (i.role === 'lead' || keep.has(i)) continue
      live.splice(live.indexOf(i), 1); sets.delete(i)
    }
    // Hand sets back (never above ideal) while it still fits.
    for (let pass = 0; pass < 3; pass++) {
      for (const i of [...live].sort((a, b) => a.drop - b.drop)) {
        const s = sets.get(i)!
        if (s < i.ideal && s < (i.role === 'lead' ? i.ideal : most(i))) {
          sets.set(i, s + 1)
          if (secondsOf() > budget) sets.set(i, s)
        }
      }
    }
    return secondsOf() <= budget
  }
  // An emphasis never costs a main lift its place or a set it gets on the plain day, nor a required slot its place. It asks,
  // most wanted first, for its added exercises and for one more set on the day's own work for its muscles; the day's
  // lowest-priority accessories make room, and when even that can't fit the least wanted ask goes first.
  const keep = new Map<Item, number>()
  const asks: [Item, number][] = []
  if (plain) {
    for (const i of items) if ((i.spec.stable || i.spec.required) && plain.has(i.ex.id)) keep.set(i, i.spec.stable ? plain.get(i.ex.id)! : 2)
    const byNeed = [...items].sort((a, b) => a.drop - b.drop)
    for (const i of byNeed) if (isAdded(i.spec, i.ex)) asks.push([i, 2])
    for (const i of byNeed) if (i.bonus && plain.has(i.ex.id)) asks.push([i, plain.get(i.ex.id)! + 1])
  }
  let n = asks.length
  while (!fit(new Map([...keep, ...asks.slice(0, n)])) && n > 0) n--

  const pairIds = assignPairs(live.map(i => Object.assign(i, { sets: sets.get(i)!, rest: i.rp.rest })) as never[], superOn) as Map<Item, number>
  const exercises: WorkoutExercise[] = live.map(i => {
    const n = sets.get(i)!
    const plan = ladders.get(i.ex.id)
    // A step progresses on this day's sessions once it has some; before that, any day's (so it is not "first time" twice).
    const ownDay = !!plan && dayHistory.some(r => r.exercises.some(e => e.exerciseId === i.ex.id && doneSets(e).length > 0))
    let rx = plan?.move ? prescribeStep(i.ex, n, i.rp, plan.move)
      : prescribe(i.ex, n, i.rp, { profile: prof, history: ownDay ? dayHistory : history, setup, today, deload, gentle: day.gentle })
    if (plan?.next && rx.basis === 'added-load') rx = prescribeHold(i.ex, n, i.rp, plan.next, promise)
    return {
      exerciseId: i.ex.id, name: i.ex.name, role: i.role, planned: rx.planned,
      performed: rx.planned.map(s => ({ ...s, done: false })), restSec: i.rp.rest, basis: rx.basis, why: emph ? emphasisWhy(emph.label, i, n, rx.why, isAdded(i.spec, i.ex), plain?.get(i.ex.id)) : rx.why,
      ...(pairIds.has(i) ? { pair: pairIds.get(i) } : {}),
    }
  })
  let seconds = secondsOf() + extrasSeconds(extras)

  // Honest reporting
  const alternatives = suggestAlternatives(unmet, profile, caps)
  let feasibility: Feasibility
  if (!exercises.length) {
    feasibility = { status: 'infeasible', reason: 'Not enough equipment for this day.', alternatives }
  } else if (unmet.length) {
    feasibility = { status: 'limited', reason: `Missing ${unmet.map(u => describeSpec(u)).join(', ')}.`, alternatives }
  } else if (dayPicks() < target) {
    feasibility = { status: 'limited', reason: `Only ${dayPicks()} of ${target} movements are possible with this kit.`, alternatives }
  } else {
    feasibility = { status: 'ok', reason: 'Full session.', alternatives: [] }
  }

  // Fill-ins: at 60+ minutes, add each one only if it fits the time left at its full sets. Nothing else changes:
  // no other exercise loses a set or its place, and fill-ins never count toward the target or the feasibility.
  if (fills.length && exercises.length && minutes >= FILL_IN_MINUTES) {
    let used = secondsOf()
    for (const spec of [...fills].sort((a, b) => a.priority - b.priority)) {
      if (exercises.length >= cap) break
      const pool = EXERCISES.filter(e => spec.muscles.includes(e.muscle) && spec.patterns.includes(e.pattern) && eligible(e, spec))
      const ex = best(pool, spec)
      if (!ex) continue
      const role = roleOf(ex, false)
      const rp = paramsFor(profile.goal, profile.experience, ex, role, minutes)
      const n = Math.min(3, deload ? Math.max(2, rp.sets - 1) : rp.sets)
      const cost = exerciseSeconds(n, rp.rest)
      if (used + cost > budget) continue
      claim(spec, ex)
      used += cost; seconds += cost
      const rx = prescribe(ex, n, rp, { profile: prof, history, setup, today, deload, gentle: day.gentle })
      const fill: WorkoutExercise = {
        exerciseId: ex.id, name: ex.name, role, planned: rx.planned,
        performed: rx.planned.map(s => ({ ...s, done: false })), restSec: rp.rest, basis: rx.basis, why: rx.why,
      }
      // Run order stays lead, compounds, isolation, core: a fill-in goes in before the core work.
      const at = exercises.findIndex(e => order[e.role] > order[role])
      exercises.splice(at < 0 ? exercises.length : at, 0, fill)
    }
  }
  // An emphasis that changed nothing says why: no time for what it found, a deload week, or nothing in the gear to add.
  let emphasisNote: string | undefined
  if (emph && exercises.length && !live.some(i => isAdded(i.spec, i.ex) || (i.bonus && sets.get(i)! > (plain?.get(i.ex.id) ?? Infinity)))) {
    emphasisNote = picks.some(p => isAdded(p.spec, p.ex)) || items.some(i => i.bonus) ? `${emph.label} emphasis: no room in ${minutes} min for more. Pick more time to add some.`
      : deload && items.some(i => emph.muscles.includes(i.ex.muscle)) ? `${emph.label} emphasis: it’s a deload week, so no extra sets today.`
        : `${emph.label} emphasis: today’s gear has no exercise to add for ${emph.target}.`
  }
  return {
    day: fullDay, exercises, extras: exercises.length ? extras : [], feasibility, deload, seconds, targetCount: target, trimmed: trimmed && live.length < items.length,
    ...(emphasisNote ? { emphasisNote } : {}),
  }
}

/** An exercise the emphasis added says so; one with the emphasis's extra set says so when it has more sets than the plain day gives it. */
function emphasisWhy(label: string, i: Item, sets: number, why: string, added: boolean, plainSets = Infinity): string {
  const more = sets - plainSets
  const note = added ? `${label} emphasis: added ${i.ex.name}.`
    : i.bonus && more > 0 ? `${label} emphasis: ${more === 1 ? 'one more set' : `${more} more sets`}.` : ''
  return note ? `${note} ${why}`.trim() : why
}

const SPEC_LABEL: Record<string, string> = {
  vertical_pull: 'a vertical pull', horizontal_pull: 'a row', horizontal_push: 'a horizontal press', incline_push: 'an incline press',
  vertical_push: 'an overhead press', squat: 'a squat', hinge: 'a hip hinge', elbow_extension: 'triceps work', elbow_flexion: 'biceps curls',
  calf_raise: 'calf work', lunge: 'a lunge', hip_extension: 'a glute bridge/thrust', knee_flexion: 'a hamstring curl',
}
const describeSpec = (s: SlotSpec) => SPEC_LABEL[s.patterns[0]] ?? s.patterns[0].replace('_', ' ')

function suggestAlternatives(unmet: SlotSpec[], p: Profile, caps: Set<Capability>): string[] {
  const out = new Set<string>()
  for (const spec of unmet) {
    for (const e of EXERCISES.filter(x => spec.muscles.includes(x.muscle) && spec.patterns.includes(x.pattern))) {
      if (p.exclusions.includes(e.id) && canPerform(e, caps)) { out.add(`Allow ${e.name}`); continue }
      const missing = e.needs.filter(n => !caps.has(n))
      if (missing.length === 1) out.add(`Add ${missing[0]}`)
    }
  }
  return [...out].slice(0, 4)
}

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

export { exerciseSeconds }
