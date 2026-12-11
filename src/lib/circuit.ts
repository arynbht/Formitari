import type { Capability, CircuitPlan, CircuitStation, Exercise, Experience, Extra, Pattern, Profile, Setup, StationGroup, WorkoutRecord } from '../types'
import { EXERCISES } from '../data/exercises'
import { paramsFor, roleOf } from './goals'
import { capabilities, effectiveProfile, roundLoad } from './kit'
import { prescribe } from './progression'
import { daysBetween } from './units'

/**
 * Quick circuits (T-0049): 4 to 6 timed stations from today's kit, repeated for as many rounds as fill 10 to 30 minutes.
 * One station each of lower body, push, pull or hinge, core and conditioning, plus a sixth of lower body or conditioning
 * when that fits the time better. A circuit is saved as a 'circuit' record with no exercises (its stations ride in
 * `extras` and `circuit`), so it never feeds progression, ladders, records or strength estimates. Weekly movement counts it.
 */

export const CIRCUIT_MINUTES = [10, 15, 20, 30] as const
/** Seconds of work and of rest at each station, by experience. */
export const STATION_TIME: Record<Experience, { work: number; rest: number }> = {
  Beginner: { work: 30, rest: 30 }, Intermediate: { work: 40, rest: 20 }, Advanced: { work: 45, rest: 15 },
}
/** Seconds of rest between rounds. */
export const ROUND_REST = 60
/** Seconds to get to the first station. */
export const READY_SEC = 10
/** Circuit loads are about this share of the lift's working estimate. */
export const LOAD_SHARE = 0.5

const GROUP_PATTERNS: Record<StationGroup, Pattern[]> = {
  lower: ['squat', 'lunge', 'knee_extension'],
  push: ['horizontal_push', 'incline_push', 'vertical_push'],
  pull: ['horizontal_pull', 'vertical_pull', 'hinge'],
  core: ['core_flexion', 'core_stability'],
  conditioning: ['conditioning'],
}
export const GROUP_LABEL: Record<StationGroup, string> = {
  lower: 'Lower body', push: 'Push', pull: 'Pull or hinge', core: 'Core', conditioning: 'Conditioning',
}
const GROUPS: StationGroup[] = ['lower', 'push', 'pull', 'core', 'conditioning']

/** Jumping and floor-to-standing moves: never in a gentle circuit. */
export const JUMPS: ReadonlySet<string> = new Set(['burpee', 'jumping-jack', 'squat-jump'])
/** The circuit candidates done lying, kneeling or with the hands on the floor: never in a gentle circuit. */
export const FLOOR: ReadonlySet<string> = new Set([
  'push-up', 'push-up-wide', 'knee-push-up', 'decline-push-up', 'archer-push-up', 'pseudo-planche-push-up', 'dumbbell-floor-press', 'alternating-floor-press',
  'pike-push-up', 'elevated-pike-push-up', 'wall-handstand-push-up-negative', 'wall-handstand-push-up',
  'under-table-row', 'renegade-row', 'dumbbell-renegade-row', 'dumbbell-floor-pullover', 'reverse-nordic',
  'crunch', 'three-quarter-sit-up', 'cross-body-crunch', 'crunch-hands-overhead', 'russian-twist', 'dumbbell-weighted-crunch', 'reverse-crunch',
  'lying-leg-raise', 'v-up', 'bicycle-crunch', 'plank', 'ab-wheel', 'dead-bug', 'side-plank', 'hollow-hold', 'bird-dog',
  'mountain-climber', 'burpee',
])

/** Kit you can move between in a few seconds. Barbells, machines and cables take too long to set up between stations. */
const CIRCUIT_KIT: ReadonlySet<Exercise['equipment']> = new Set(['Dumbbell', 'Kettlebell', 'Bodyweight'])
const TIER = { staple: 3, variant: 2, niche: 0 } as const
/** Any fixed Monday: the date's distance from it turns each group's options, so consecutive days differ. */
const EPOCH = '2026-01-05'
const mod = (a: number, n: number) => ((a % n) + n) % n

/**
 * A move a circuit can use today: free kit the day allows, not excluded or marked `less`, nothing at level 3 (level 2 and
 * up stays out on gentle days). Gentle (Special Circumstance) circuits also leave out jumps, floor work and hanging or
 * supporting the body on bars.
 */
function circuitUsable(ex: Exercise, p: Profile, caps: ReadonlySet<Capability>, gentle: boolean): boolean {
  if (!CIRCUIT_KIT.has(ex.equipment) || !ex.needs.every(n => caps.has(n)) || p.exclusions.includes(ex.id) || p.prefs[ex.id] === 'less') return false
  if ((ex.level ?? 1) > (gentle ? 1 : 2)) return false
  return !gentle || (!JUMPS.has(ex.id) && !FLOOR.has(ex.id) && !ex.needs.includes('pull-up bar') && !ex.needs.includes('dip bars'))
}

/** A group's options, best first, one of each family before any family's second, so a turn through them varies the move. */
function ranked(group: StationGroup, p: Profile, caps: Set<Capability>, gentle: boolean): Exercise[] {
  const loaded = caps.has('dumbbell') || caps.has('kettlebell')
  const score = (e: Exercise) => TIER[e.tier] + (p.prefs[e.id] === 'more' ? 4 : 0) + (loaded && e.equipment !== 'Bodyweight' ? 1 : 0)
  const list = EXERCISES.filter(e => GROUP_PATTERNS[group].includes(e.pattern) && circuitUsable(e, p, caps, gentle))
    .sort((a, b) => score(b) - score(a))
  const seen = new Map<string, number>()
  const depth = list.map(e => { const n = seen.get(e.family) ?? 0; seen.set(e.family, n + 1); return n })
  return list.map((e, i) => ({ e, d: depth[i], i })).sort((a, b) => a.d - b.d || a.i - b.i).map(x => x.e)
}

/** The total length of a circuit in seconds: the lead-in, every station's work, the rests between, and the rests between rounds. */
export function circuitSeconds(plan: Pick<CircuitPlan, 'rounds' | 'work' | 'rest' | 'roundRest'> & { stations: unknown[] }): number {
  const n = plan.stations.length
  if (!n || !plan.rounds) return 0
  return READY_SEC + plan.rounds * (n * plan.work + (n - 1) * plan.rest) + (plan.rounds - 1) * plan.roundRest
}

export interface CircuitInput {
  profile: Profile
  setup: Setup
  minutes: number
  history: WorkoutRecord[]
  today: string
}
export interface GeneratedCircuit extends CircuitPlan {
  /** planned length, in seconds */
  seconds: number
  /** groups today's kit can't fill under the profile's rules (only gentle circuits on little gear) */
  missing: StationGroup[]
}

/** How many options each group turns through: the top few, so the turn stays among good picks. */
const TURN = 4

/**
 * Today's circuit. Each group takes one of its top options, turned by the date, so two days running differ at every group
 * with a choice; a sixth station (or more, when a gentle circuit misses a group) is lower body or conditioning, the date
 * picking which goes first. The station count and rounds are the ones that land closest to `minutes`. Loads come from
 * the lift's working estimate (see `circuitLoad`), from lift history only: circuits never feed it.
 */
export function generateCircuit(input: CircuitInput): GeneratedCircuit {
  const { profile, setup, minutes, history, today } = input
  const prof = effectiveProfile(profile, setup)
  const caps = capabilities(prof)
  const gentle = profile.split === 'special'
  const { work, rest } = STATION_TIME[profile.experience]
  const day = daysBetween(EPOCH, today)
  const families = new Set<string>()
  const options = (g: StationGroup) => ranked(g, prof, caps, gentle).filter(e => !families.has(e.family)).slice(0, TURN)
  const take = (list: Exercise[], turn: number) => { const ex = list[mod(day + turn, list.length)]; families.add(ex.family); return ex }

  const main = new Map<StationGroup, Exercise>()
  GROUPS.forEach((g, i) => { const list = options(g); if (list.length) main.set(g, take(list, i)) })
  const missing = GROUPS.filter(g => !main.has(g))
  const extra: { group: StationGroup; ex: Exercise }[] = []
  while (main.size + extra.length < 6) {
    const k = extra.length
    const order: StationGroup[] = mod(day + k, 2) ? ['conditioning', 'lower'] : ['lower', 'conditioning']
    const group = order.find(g => options(g).length)
    if (!group) break
    extra.push({ group, ex: take(options(group), GROUPS.length + k) })
  }

  // The station count and rounds that land closest to the time asked for; on a tie, fewer of each.
  const target = minutes * 60
  const lo = Math.min(main.size + extra.length, Math.max(4, main.size)), hi = main.size + extra.length
  let best = { n: lo, rounds: 1, err: Infinity }
  for (let n = lo; n <= hi; n++) for (let rounds = 1; rounds <= 30; rounds++) {
    const err = Math.abs(circuitSeconds({ stations: Array(n), rounds, work, rest, roundRest: ROUND_REST }) - target)
    if (err < best.err) best = { n, rounds, err }
  }

  const ctx: LoadCtx = { profile, prof, history, setup, today, gentle, minutes }
  const station = (group: StationGroup, ex: Exercise): CircuitStation =>
    ({ exerciseId: ex.id, name: ex.name, group, weight: circuitLoad(ex, ctx), cue: ex.cue })
  const at = (g: StationGroup) => { const ex = main.get(g); return ex ? [station(g, ex)] : [] }
  // Lower, push and pull first, then the extra stations, then core and conditioning: a sixth station never sits next to
  // the station of its own group.
  const stations = [...at('lower'), ...at('push'), ...at('pull'),
    ...extra.slice(0, best.n - main.size).map(x => station(x.group, x.ex)), ...at('core'), ...at('conditioning')]
  const plan: CircuitPlan = { stations, rounds: stations.length ? best.rounds : 0, work, rest, roundRest: ROUND_REST }
  return { ...plan, seconds: circuitSeconds(plan), missing }
}

interface LoadCtx { profile: Profile; prof: Profile; history: WorkoutRecord[]; setup: Setup; today: string; gentle: boolean; minutes: number }

/**
 * A light circuit load: about half the lift's working estimate (what a lift session would prescribe it at), and with
 * owned dumbbells the heaviest pair at or under that (the lightest pair when none is). Bodyweight moves stay at 0.
 */
export function circuitLoad(ex: Exercise, ctx: LoadCtx): number {
  if (ex.equipment === 'Bodyweight') return 0
  const { profile, prof } = ctx
  const rp = paramsFor(profile.goal, profile.experience, ex, roleOf(ex, false), ctx.minutes)
  const working = prescribe(ex, 1, rp, { profile: prof, history: ctx.history, setup: ctx.setup, today: ctx.today, deload: false, gentle: ctx.gentle }).planned[0]?.weight ?? 0
  if (working <= 0) return 0
  const half = working * LOAD_SHARE
  if (ex.equipment === 'Dumbbell' && prof.dumbbells.length) {
    const under = prof.dumbbells.filter(d => d <= half + 0.01)
    return under.length ? Math.max(...under) : Math.min(...prof.dumbbells)
  }
  return roundLoad(half, ex, prof)
}

/** The runner's items, saved as the record's extras: every station once per round, round by round. */
export function circuitItems(plan: CircuitPlan): Extra[] {
  return Array.from({ length: plan.rounds }, (_, r) => plan.stations.map((s): Extra => ({
    id: `r${r + 1}-${s.exerciseId}`, name: s.name, kind: 'station', seconds: plan.work, cue: s.cue, done: false,
  }))).flat()
}

/** The rest after item `i`: the round rest after a round's last station, nothing after the circuit's last. */
export function restAfter(plan: CircuitPlan, i: number): number {
  const n = plan.stations.length
  if (i >= plan.rounds * n - 1) return 0
  return (i + 1) % n === 0 ? plan.roundRest : plan.rest
}

/** Seconds a saved circuit adds to weekly movement: each station done, with the rest that followed it. */
export function circuitDoneSeconds(r: WorkoutRecord): number {
  const plan = r.circuit
  if (r.kind !== 'circuit' || !plan) return 0
  return (r.extras ?? []).reduce((t, x, i) => t + (x.done ? x.seconds + restAfter(plan, i) : 0), 0)
}
