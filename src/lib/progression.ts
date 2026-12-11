import type { Basis, Exercise, PlannedSet, Profile, Setup, WorkoutRecord } from '../types'
import type { RoleParams } from './goals'
import { atLeastMin, increment, nextLoad, prevLoad, roundLoad } from './kit'
import type { LadderMove } from './ladder'
import { doneSets, familyTransfer, lastSessionOf, medianGap, recentSessionsOf } from './stats'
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

export function startingEstimate(ex: Exercise, p: Profile, reps: number): number {
  if (ex.equipment === 'Bodyweight' || ex.bw === 0) return 0
  const at8 = ex.bw * p.bodyweightKg * EXP_MULT[p.experience]
  const scaled = at8 * ((1 + 8 / 30) / (1 + reps / 30)) * 0.85 // start light; progression catches up fast
  return roundLoad(scaled, ex, p)
}

const fmt = (kg: number, p: Profile) => (kg > 0 ? `${displayWeight(kg, p.unit)} ${p.unit}` : 'bodyweight')
const unitWord = (ex: Exercise) => (ex.hold ? 's' : '')

export function prescribe(ex: Exercise, sets: number, rp: RoleParams, ctx: PrescribeCtx): Prescription {
  const { profile: p, history, setup } = ctx
  const [min, max] = rp.range
  const mk = (weight: number, reps: number, basis: Basis, why: string): Prescription => ({
    planned: Array.from({ length: sets }, () => ({ weight: atLeastMin(weight, ex, p), reps: Math.max(1, Math.min(max, Math.max(min, reps))) })),
    basis, why,
  })
  const step = ex.hold ? 5 : 1

  const same = lastSessionOf(history, ex.id, setup)
  if (!same) {
    const any = lastSessionOf(history, ex.id)
    if (any) {
      const w = bestSetE1RM(any.we, ex)
      if (w > 0) return mk(roundLoad(weightForReps(w, min + 2), ex, p), min + 2, 'transfer',
        `Based on your ${any.record.setup === setup ? '' : any.record.setup + ' '}session of this lift on ${any.record.date}.`)
    }
    const fam = familyTransfer(history, ex)
    if (fam) return mk(roundLoad(weightForReps(fam.e1rm, min + 2) * 0.95, ex, p), min + 2, 'transfer',
      `Estimated from your ${fam.from.name} (same movement family). Adjust on your first set.`)
    const reps = Math.min(max, min + 2)
    // Gentle programs start a quarter lighter: bodyweight overstates strength at a higher body weight,
    // and a first session that feels doable matters more than one that is exact.
    const est = startingEstimate(ex, p, reps)
    const w = ctx.gentle && est > 0 ? roundLoad(est * 0.75, ex, p) : est
    if (w > 0) return mk(w, reps, 'estimate',
      `First time: a light starting estimate of ${fmt(w, p)} from your bodyweight and experience. Change it on set one.`)
    return mk(0, reps, 'first-time', ex.hold ? 'Hold for as long as you can with good form.' : 'First time: start with bodyweight and aim for the target reps.')
  }

  const { record, we } = same
  const done = doneSets(we)
  const required = we.planned.length
  const plannedW = we.planned[0]?.weight ?? 0
  const loggedW = Math.min(...done.map(s => s.weight))
  const baseW = plannedW > 0 ? plannedW : loggedW
  let weight = baseW, reps = min, basis: Basis = 'repeat', why = ''

  if (done.length < required) {
    const prior = recentSessionsOf(history, ex.id, setup, 2)[1]
    const priorUnfinished = prior && doneSets(prior.we).length < prior.we.planned.length && Math.abs((prior.we.planned[0]?.weight ?? 0) - plannedW) < 0.01
    if (priorUnfinished) {
      weight = prevLoad(baseW, ex, p); reps = min; basis = 'stalled'
      why = `Two sessions in a row without finishing at ${fmt(baseW, p)}. Stepping down to ${fmt(weight, p)} to rebuild.`
    } else {
      reps = we.planned[0]?.reps ?? min; basis = 'repeat'
      why = `You finished ${done.length} of ${required} sets last time. Repeat ${fmt(weight, p)} × ${reps}${unitWord(ex)} and complete them all.`
    }
  } else {
    const weights = done.map(s => s.weight)
    const lowW = Math.min(...weights), mixed = Math.max(...weights) - lowW > 0.01
    const lowR = Math.min(...done.filter(s => Math.abs(s.weight - lowW) < 0.01).map(s => s.reps))
    const lastRir = done[done.length - 1].rir
    weight = lowW
    if (mixed) {
      reps = lowR; basis = 'mixed-load'
      why = `Your sets were at different loads. Hold ${fmt(lowW, p)} until every set matches.`
    } else if (lowR > max || lowR < min - 2) {
      const e = bestSetE1RM(we, ex)
      weight = e > 0 ? roundLoad(weightForReps(e, min + 1), ex, p) : lowW; reps = min + 1; basis = 'transfer'
      why = `Your rep range changed to ${min}–${max}, so the load is re-set from your last best set.`
    } else if (lowR < max) {
      const easy = lastRir !== undefined && lastRir >= 3 && lowR >= min + 1 && !ex.hold
      const nl = easy ? nextLoad(lowW, ex, p) : null
      if (easy && nl && ex.equipment !== 'Bodyweight') {
        weight = nl; reps = min; basis = 'easy-jump'
        why = `Your last set felt easy (${lastRir} reps in reserve), so the load goes up to ${fmt(nl, p)}.`
      } else {
        reps = lowR + step; basis = 'rep-increase'
        why = `Last time your lowest set was ${lowR}${unitWord(ex)} at ${fmt(lowW, p)}. Aim for ${reps}${unitWord(ex)} on every set.`
      }
    } else if (ex.hold) {
      reps = max; basis = 'hold'
      why = `You reached the top of the range (${max}s). Make it harder: slow tempo or add load before the next jump.`
    } else {
      const nl = ex.equipment === 'Bodyweight' ? lowW + 2.5 : nextLoad(lowW, ex, p)
      if (nl === null) { reps = max; basis = 'hold'; why = `You're at your heaviest owned load. Hold ${fmt(lowW, p)} × ${max} and push for quality.` }
      else if (ex.equipment === 'Bodyweight') { weight = nl; reps = min; basis = 'added-load'; why = `Every set hit ${max}. Add ${fmt(nl, p)} (belt, vest or a dumbbell) and restart at ${min}.` }
      else { weight = nl; reps = min; basis = 'load-increase'; why = `Every set hit ${max} at ${fmt(lowW, p)}. Up to ${fmt(nl, p)} and back to ${min} reps.` }
    }
  }

  // Post-adjustments: feedback, long break, planned deload (never stack more than one step down).
  const stepDown = (w: number) => (ex.equipment === 'Bodyweight' && w <= 0 ? 0 : prevLoad(w, ex, p))
  if (record.feedback === 'too-much' && (basis === 'rep-increase' || basis === 'load-increase' || basis === 'easy-jump' || basis === 'hold' || basis === 'added-load')) {
    weight = stepDown(baseW); reps = min; basis = 'deload'
    why = `You marked the last workout "too much". Pulling back to ${fmt(weight, p)} this time.`
  }
  const gap = daysBetween(record.date, ctx.today)
  const dates = recentSessionsOf(history, ex.id, setup, 6).map(s => s.record.date)
  const threshold = Math.max(14, 2 * (medianGap(dates) ?? 0))
  if (gap > threshold && weight > 0 && basis !== 'stalled') {
    const pct = gap >= 90 ? 0.2 : gap >= 42 ? 0.1 : 0.05
    let w = roundLoad(weight * (1 - pct), ex, p)
    if (w >= weight) w = stepDown(weight)
    weight = w; reps = min; basis = 'comeback'
    why = `It's been ${gap} days. Coming back ${Math.round(pct * 100)}% lighter at ${fmt(w, p)} and building up.`
  } else if (ctx.deload && weight > 0 && basis !== 'stalled') {
    let w = roundLoad(weight * 0.9, ex, p)
    if (w >= weight) w = stepDown(weight)
    weight = w; reps = min; basis = 'deload'
    why = `Planned deload week: about 10% lighter at ${fmt(w, p)} so you come back stronger.`
  }
  return mk(weight, reps, basis, why)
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
export { increment }
