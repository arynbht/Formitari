import type { Capability, Exercise, Profile, WorkoutExercise, WorkoutRecord } from '../types'
import { BY_ID, EXERCISES } from '../data/exercises'
import { paramsFor } from './goals'
import { canPerform } from './kit'
import { doneSets } from './stats'
import { daysBetween } from './units'

/**
 * Bodyweight progression ladders (T-0044). A ladder is the bodyweight members of one family that share a pattern,
 * a primary muscle and timed-or-not, ordered by `famRatio` (a higher ratio is a harder step; see exercises-bw.ts).
 * The user's place on a ladder is never stored: it is the step they did last, read from history.
 */

/** Family members that sit beside a ladder, not on it. The wide grips are a different angle, not a harder step;
 *  the chin-up (1.1) and V-bar pull-up (1.05) carry load ratios that would rank them above the pull-up. */
const OFF_LADDER: ReadonlySet<string> = new Set(['push-up-wide', 'incline-push-up-wide', 'chin-up', 'v-bar-pull-up'])

const cache = new Map<string, Exercise[]>()

/** The rungs of the ladder `ex` stands on, easiest first, or an empty list when it is on none. */
export function ladderOf(ex: Exercise): Exercise[] {
  if (ex.equipment !== 'Bodyweight' || OFF_LADDER.has(ex.id)) return []
  const key = `${ex.family}|${ex.pattern}|${ex.muscle}|${ex.hold ? 'h' : 'r'}`
  let rungs = cache.get(key)
  if (!rungs) {
    rungs = EXERCISES.filter(e => e.equipment === 'Bodyweight' && !OFF_LADDER.has(e.id) && e.family === ex.family &&
      e.pattern === ex.pattern && e.muscle === ex.muscle && !!e.hold === !!ex.hold)
      .sort((a, b) => a.famRatio - b.famRatio) // stable: steps that tie keep catalog order
    if (new Set(rungs.map(e => e.famRatio)).size < 2) rungs = []
    cache.set(key, rungs)
  }
  return rungs
}

export type StepFilter = (e: Exercise) => boolean

/** A step the user can take today: the kit allows it, it isn't excluded, and it isn't marked `less`. */
export const stepAllowed = (p: Profile, caps: Set<Capability>): StepFilter =>
  e => canPerform(e, caps) && !p.exclusions.includes(e.id) && p.prefs[e.id] !== 'less'

/** The nearest harder (1) or easier (-1) rung that passes `ok`, skipping the ones that don't. */
export function stepFrom(ex: Exercise, dir: 1 | -1, ok: StepFilter): Exercise | null {
  const rungs = ladderOf(ex)
  if (dir > 0) return rungs.find(e => e.famRatio > ex.famRatio + 1e-9 && ok(e)) ?? null
  const below = rungs.filter(e => e.famRatio < ex.famRatio - 1e-9 && ok(e))
  if (!below.length) return null
  const nearest = below[below.length - 1].famRatio
  return below.find(e => e.famRatio === nearest) ?? null
}

interface Done { ex: Exercise; we: WorkoutExercise; record: WorkoutRecord }

/** The most recent completed sessions with work on any rung of `rungs`, newest first. */
function ladderSessions(history: WorkoutRecord[], rungs: Exercise[], n: number): Done[] {
  const ids = new Set(rungs.map(e => e.id))
  const out: Done[] = []
  for (const record of history) {
    if (record.status !== 'completed') continue
    // after a swap both rungs can be in one session: the later one is the step the user ended on
    const we = [...record.exercises].reverse().find(e => ids.has(e.exerciseId) && !e.skipped && doneSets(e).length > 0)
    if (we) { out.push({ ex: BY_ID[we.exerciseId], we, record }); if (out.length >= n) break }
  }
  return out
}

const rangeOf = (d: Done, p: Profile) => paramsFor(p.goal, p.experience, d.ex, d.we.role, d.record.minutes).range

/** 'top': every planned set done at the top of the range or above. 'under': every set below the bottom. Bodyweight only. */
function markOf(d: Done, p: Profile): 'top' | 'under' | null {
  const [min, max] = rangeOf(d, p)
  const done = doneSets(d.we)
  if (!done.length || done.some(s => s.weight > 0)) return null
  if (done.length >= d.we.planned.length && done.every(s => s.reps >= max)) return 'top'
  if (done.every(s => s.reps < min)) return 'under'
  return null
}

export interface LadderMove {
  dir: 'up' | 'down'
  from: Exercise
  /** sets done in the last session on `from` */
  sets: number
  /** the top (up) or bottom (down) of the range on `from` */
  reps: number
}
export interface LadderCtx { profile: Profile; caps: Set<Capability>; history: WorkoutRecord[]; today: string; deload: boolean }

/** How long a break holds a step-up back: after it, the user comes back on the step they were on. */
const STALE_DAYS = 14

/**
 * Where a bodyweight pick lands on its ladder:
 * - on the step the user did last on this ladder, when today's kit and preferences allow it (a `more` on the pick keeps the pick);
 * - one step up after two sessions in a row on that step with every set at the top of the range, unless the user marked
 *   the step `more` (they want to stay and add load), it is a deload week, the last session was "too much" or a long break followed;
 * - one step down after two sessions in a row with every set under the bottom of the range.
 * A step up or down skips any rung the kit, the exclusions or a `less` rule out. Anything off a ladder comes back unchanged.
 */
export function ladderStep(pick: Exercise, ctx: LadderCtx): { ex: Exercise; move?: LadderMove } {
  const rungs = ladderOf(pick)
  if (!rungs.length) return { ex: pick }
  const p = ctx.profile
  const ok = stepAllowed(p, ctx.caps)
  const [last, prev] = ladderSessions(ctx.history, rungs, 2)
  if (!last) return { ex: pick }
  const cur = last.ex.id !== pick.id && ok(last.ex) && p.prefs[pick.id] !== 'more' ? last.ex : pick
  if (last.ex.id !== cur.id || prev?.ex.id !== cur.id) return { ex: cur }

  const a = markOf(last, p), b = markOf(prev, p)
  const [min, max] = rangeOf(last, p)
  const sets = doneSets(last.we).length
  const heldBack = ctx.deload || last.record.feedback === 'too-much' || daysBetween(last.record.date, ctx.today) > STALE_DAYS
  if (a === 'top' && b === 'top' && p.prefs[cur.id] !== 'more' && !heldBack) {
    const to = stepFrom(cur, 1, ok)
    if (to) return { ex: to, move: { dir: 'up', from: cur, sets, reps: max } }
  }
  if (a === 'under' && b === 'under') {
    const to = stepFrom(cur, -1, ok)
    if (to) return { ex: to, move: { dir: 'down', from: cur, sets, reps: min } }
  }
  return { ex: cur }
}
