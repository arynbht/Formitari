import type { Basis, Exercise, PerformedSet, PlannedSet, Profile, Setup, WorkoutExercise, WorkoutRecord } from '../types'
import type { RoleParams } from './goals'
import { atLeastMin, nextLoad, prevLoad, roundLoad } from './kit'
import type { LadderMove } from './ladder'
import { doneSets, familyTransfer, lastSessionOf, medianGap, recentSessionsOf, type Last } from './stats'
import { daysBetween, displayWeight } from './units'

export interface PrescribeCtx {
  /** a gentle (Special Circumstance) day: first-time estimates start lighter */
  gentle?: boolean
  profile: Profile
  history: WorkoutRecord[]
  setup: Setup
  today: string
  deload: boolean
}
export interface Prescription { planned: PlannedSet[]; basis: Basis; why: string }

const EXP_MULT = { Beginner: 0.6, Intermediate: 1, Advanced: 1.3 } as const
const weightForReps = (e1rm: number, reps: number) => e1rm / (1 + reps / 30)

/** The load a first session would aim for, before it is snapped to what the kit has. */
export function targetLoad(ex: Exercise, p: Profile, reps: number): number {
  const at8 = ex.bw * p.bodyweightKg * EXP_MULT[p.experience]
  return at8 * ((1 + 8 / 30) / (1 + reps / 30)) * 0.85 // start light; progression catches up fast
}

export function startingEstimate(ex: Exercise, p: Profile, reps: number): number {
  if (ex.equipment === 'Bodyweight' || ex.bw === 0) return 0
  return roundLoad(targetLoad(ex, p, reps), ex, p)
}

const fmt = (kg: number, p: Profile) => (kg > 0 ? `${displayWeight(kg, p.unit)} ${p.unit}` : 'bodyweight')
const unitWord = (ex: Exercise) => (ex.hold ? 's' : '')

/** What the rules read: the lift, its rep range and the day. */
interface Lift { ex: Exercise; min: number; max: number; ctx: PrescribeCtx }
/** What a rule decides, before the sets are kept inside the rep range. */
interface Next { weight: number; reps: number; basis: Basis; why: string }
/** The last session of this lift on this kit, summed up. */
interface Summary {
  record: WorkoutRecord
  we: WorkoutExercise
  done: PerformedSet[]
  /** the planned load, or the lightest logged one when none was planned */
  baseW: number
  lowW: number
  /** lowest reps at the lowest load */
  lowR: number
}

export function prescribe(ex: Exercise, sets: number, rp: RoleParams, ctx: PrescribeCtx): Prescription {
  const [min, max] = rp.range
  const lift: Lift = { ex, min, max, ctx }
  const last = lastSessionOf(ctx.history, ex.id, ctx.setup)
  let next: Next
  if (!last) {
    next = transfer(lift) ?? firstTime(lift)
  } else {
    const s = summarise(last)
    next = s.done.length < s.we.planned.length
      ? stalled(lift, s) ?? repeat(lift, s)
      : mixedLoad(lift, s) ?? rangeChanged(lift, s) ?? easyJump(lift, s) ?? moreReps(lift, s) ?? moreWeight(lift, s)
    next = tooMuch(lift, s, next) ?? next
    next = comeback(lift, s, next) ?? plannedDeload(lift, next) ?? next
  }
  const { reps, basis } = next
  const { weight, why } = ownedLoad(next, ex, ctx.profile)
  return {
    planned: Array.from({ length: sets }, () => ({ weight: atLeastMin(weight, ex, ctx.profile), reps: Math.max(1, Math.min(max, Math.max(min, reps))) })),
    basis, why,
  }
}

/** History can hold loads from other gear; a listed set of dumbbells is all there is to pick up. */
function ownedLoad({ weight, why }: Next, ex: Exercise, p: Profile): { weight: number; why: string } {
  if (ex.equipment !== 'Dumbbell' || weight <= 0 || !p.dumbbells.length) return { weight, why }
  const owned = roundLoad(weight, ex, p)
  if (Math.abs(owned - weight) < 0.01) return { weight: owned, why }
  return { weight: owned, why: `${why} You don't have ${fmt(weight, p)} dumbbells, so use ${fmt(owned, p)}.` }
}

function summarise({ record, we }: Last): Summary {
  const done = doneSets(we)
  const lowW = Math.min(...done.map(s => s.weight))
  const plannedW = we.planned[0]?.weight ?? 0
  const lowR = Math.min(...done.filter(s => Math.abs(s.weight - lowW) < 0.01).map(s => s.reps))
  return { record, we, done, baseW: plannedW > 0 ? plannedW : lowW, lowW, lowR }
}

/** Never logged on this kit: work from the same lift on other kit, or from one in its family. */
function transfer({ ex, min, ctx }: Lift): Next | null {
  const { profile: p, history, setup } = ctx
  const reps = min + 2
  const any = lastSessionOf(history, ex.id)
  if (any) {
    const e1rm = bestSetE1RM(any.we, ex)
    if (e1rm > 0) return { weight: roundLoad(weightForReps(e1rm, reps), ex, p), reps, basis: 'transfer',
      why: `Based on your ${any.record.setup === setup ? '' : any.record.setup + ' '}session of this lift on ${any.record.date}.` }
  }
  const fam = familyTransfer(history, ex)
  return fam && { weight: roundLoad(weightForReps(fam.e1rm, reps) * 0.95, ex, p), reps, basis: 'transfer',
    why: `Estimated from your ${fam.from.name} (same movement family). Adjust on your first set.` }
}

function firstTime({ ex, min, max, ctx }: Lift): Next {
  const p = ctx.profile
  const reps = Math.min(max, min + 2)
  // Gentle programs start a quarter lighter: bodyweight overstates strength at a higher body weight,
  // and a first session that feels doable matters more than one that is exact.
  const est = startingEstimate(ex, p, reps)
  const weight = ctx.gentle && est > 0 ? roundLoad(est * 0.75, ex, p) : est
  if (weight > 0) return { weight, reps, basis: 'estimate',
    why: `First time: a light starting estimate of ${fmt(weight, p)} from your bodyweight and experience. Change it on set one.` }
  return { weight: 0, reps, basis: 'first-time', why: ex.hold ? 'Hold for as long as you can with good form.' : 'First time: start with bodyweight and aim for the target reps.' }
}

/** Unfinished twice running at the same planned load. */
function stalled({ ex, min, ctx }: Lift, { we, baseW }: Summary): Next | null {
  const { profile: p, history, setup } = ctx
  const prior = recentSessionsOf(history, ex.id, setup, 2)[1]
  const unfinishedTwice = prior && doneSets(prior.we).length < prior.we.planned.length
    && Math.abs((prior.we.planned[0]?.weight ?? 0) - (we.planned[0]?.weight ?? 0)) < 0.01
  if (!unfinishedTwice) return null
  const weight = prevLoad(baseW, ex, p)
  return { weight, reps: min, basis: 'stalled',
    why: `Two sessions in a row without finishing at ${fmt(baseW, p)}. Stepping down to ${fmt(weight, p)} to rebuild.` }
}

function repeat({ ex, min, ctx }: Lift, { we, done, baseW }: Summary): Next {
  const reps = we.planned[0]?.reps ?? min
  return { weight: baseW, reps, basis: 'repeat',
    why: `You finished ${done.length} of ${we.planned.length} sets last time. Repeat ${fmt(baseW, ctx.profile)} × ${reps}${unitWord(ex)} and complete them all.` }
}

function mixedLoad({ ctx }: Lift, { done, lowW, lowR }: Summary): Next | null {
  if (Math.max(...done.map(s => s.weight)) - lowW <= 0.01) return null
  return { weight: lowW, reps: lowR, basis: 'mixed-load', why: `Your sets were at different loads. Hold ${fmt(lowW, ctx.profile)} until every set matches.` }
}

/** Reps far outside the range mean the range changed, so the load is worked out again. */
function rangeChanged({ ex, min, max, ctx }: Lift, { we, lowW, lowR }: Summary): Next | null {
  if (lowR <= max && lowR >= min - 2) return null
  const e1rm = bestSetE1RM(we, ex)
  return { weight: e1rm > 0 ? roundLoad(weightForReps(e1rm, min + 1), ex, ctx.profile) : lowW, reps: min + 1, basis: 'transfer',
    why: `Your rep range changed to ${min}–${max}, so the load is re-set from your last best set.` }
}

/** More weight before the top of the range, when the last set had plenty left. */
function easyJump({ ex, min, max, ctx }: Lift, { done, lowW, lowR }: Summary): Next | null {
  const rir = done[done.length - 1].rir
  if (lowR >= max || lowR < min + 1 || rir === undefined || rir < 3 || ex.hold || ex.equipment === 'Bodyweight') return null
  const weight = nextLoad(lowW, ex, ctx.profile)
  if (!weight) return null
  return { weight, reps: min, basis: 'easy-jump', why: `Your last set felt easy (${rir} reps in reserve), so the load goes up to ${fmt(weight, ctx.profile)}.` }
}

function moreReps({ ex, max, ctx }: Lift, { lowW, lowR }: Summary): Next | null {
  if (lowR >= max) return null
  const reps = lowR + (ex.hold ? 5 : 1)
  return { weight: lowW, reps, basis: 'rep-increase',
    why: `Last time your lowest set was ${lowR}${unitWord(ex)} at ${fmt(lowW, ctx.profile)}. Aim for ${reps}${unitWord(ex)} on every set.` }
}

/** Every set reached the top of the range. */
function moreWeight({ ex, min, max, ctx }: Lift, { lowW }: Summary): Next {
  const p = ctx.profile
  if (ex.hold) return { weight: lowW, reps: max, basis: 'hold', why: `You reached the top of the range (${max}s). Make it harder: slow tempo or add load before the next jump.` }
  const weight = ex.equipment === 'Bodyweight' ? lowW + 2.5 : nextLoad(lowW, ex, p)
  if (weight === null) return { weight: lowW, reps: max, basis: 'hold', why: `You're at your heaviest owned load. Hold ${fmt(lowW, p)} × ${max} and push for quality.` }
  if (ex.equipment === 'Bodyweight') return { weight, reps: min, basis: 'added-load', why: `Every set hit ${max}. Add ${fmt(weight, p)} (belt, vest or a dumbbell) and restart at ${min}.` }
  return { weight, reps: min, basis: 'load-increase', why: `Every set hit ${max} at ${fmt(lowW, p)}. Up to ${fmt(weight, p)} and back to ${min} reps.` }
}

const PROGRESSIONS: ReadonlySet<Basis> = new Set<Basis>(['rep-increase', 'load-increase', 'easy-jump', 'hold', 'added-load'])

const stepDown = (w: number, ex: Exercise, p: Profile) => (ex.equipment === 'Bodyweight' && w <= 0 ? 0 : prevLoad(w, ex, p))

/** A share off the load, or one step down when rounding would take nothing off. */
function lighter(w: number, share: number, ex: Exercise, p: Profile): number {
  const rounded = roundLoad(w * (1 - share), ex, p)
  return rounded >= w ? stepDown(w, ex, p) : rounded
}

/** "Too much" feedback turns a step forward into a step down. */
function tooMuch({ ex, min, ctx }: Lift, { record, baseW }: Summary, next: Next): Next | null {
  if (record.feedback !== 'too-much' || !PROGRESSIONS.has(next.basis)) return null
  const weight = stepDown(baseW, ex, ctx.profile)
  return { weight, reps: min, basis: 'deload', why: `You marked the last workout "too much". Pulling back to ${fmt(weight, ctx.profile)} this time.` }
}

/** A break longer than two weeks, and than twice this lift's usual gap. */
function comeback({ ex, min, ctx }: Lift, { record }: Summary, next: Next): Next | null {
  if (next.weight <= 0 || next.basis === 'stalled') return null
  const gap = daysBetween(record.date, ctx.today)
  const dates = recentSessionsOf(ctx.history, ex.id, ctx.setup, 6).map(s => s.record.date)
  if (gap <= Math.max(14, 2 * (medianGap(dates) ?? 0))) return null
  const share = gap >= 90 ? 0.2 : gap >= 42 ? 0.1 : 0.05
  const weight = lighter(next.weight, share, ex, ctx.profile)
  return { weight, reps: min, basis: 'comeback',
    why: `It's been ${gap} days. Coming back ${Math.round(share * 100)}% lighter at ${fmt(weight, ctx.profile)} and building up.` }
}

function plannedDeload({ ex, min, ctx }: Lift, next: Next): Next | null {
  if (!ctx.deload || next.weight <= 0 || next.basis === 'stalled') return null
  const weight = lighter(next.weight, 0.1, ex, ctx.profile)
  return { weight, reps: min, basis: 'deload', why: `Planned deload week: about 10% lighter at ${fmt(weight, ctx.profile)} so you come back stronger.` }
}

const bodyweightSets = (sets: number, reps: number): PlannedSet[] => Array.from({ length: sets }, () => ({ weight: 0, reps }))

/** The first session on a new ladder step (T-0044): bodyweight, every set at the bottom of the new step's range. */
export function prescribeStep(ex: Exercise, sets: number, rp: RoleParams, move: LadderMove): Prescription {
  const u = unitWord(move.from)
  const [a, b] = move.sessions
  const hit = a.sets === b.sets && a.reps === b.reps ? `${b.sets} × ${b.reps}${u} twice` : `${a.sets} × ${a.reps}${u}, then ${b.sets} × ${b.reps}${u}`
  const why = move.dir === 'up'
    ? `You hit ${hit}. Next step: ${ex.name}.`
    : `Two sessions with every set under ${move.min}${move.from.hold ? 's' : ' reps'}. Back a step: ${ex.name}.`
  return { planned: bodyweightSets(sets, rp.range[0]), basis: move.dir === 'up' ? 'ladder-up' : 'ladder-down', why }
}

/**
 * Below the top of a ladder, a session at the top of the range holds the reps at bodyweight instead of adding load (T-0044).
 * `day` names the day whose next session moves the user up; without it (the next session starts a new block, so the slot
 * may change) the line makes no promise.
 */
export function prescribeHold(ex: Exercise, sets: number, rp: RoleParams, next: Exercise, day: string | null): Prescription {
  const max = rp.range[1], u = ex.hold ? 's' : ''
  const why = day
    ? `Every set hit ${max}${u}. Hit ${max}${u} again on your next ${day} day and you move up to ${next.name}.`
    : `Every set hit ${max}${u}. Stay at bodyweight and hit ${max}${u} again.`
  return { planned: bodyweightSets(sets, max), basis: 'hold', why }
}

function bestSetE1RM(we: { performed: { weight: number; reps: number; done: boolean }[] }, ex: Exercise): number {
  let best = 0
  for (const s of we.performed) if (s.done && s.reps > 0 && s.weight > 0) best = Math.max(best, s.weight * (1 + s.reps / 30))
  void ex
  return best
}
