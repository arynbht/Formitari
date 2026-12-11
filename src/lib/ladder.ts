import type { Capability, Exercise, Profile, WorkoutExercise, WorkoutRecord } from '../types'
import { BY_ID, EXERCISES } from '../data/exercises'
import { canPerform } from './kit'
import { doneSets } from './stats'
import { daysBetween } from './units'

/**
 * Bodyweight progression ladders (T-0044). A ladder is the bodyweight members of one family that share a pattern,
 * a primary muscle and timed-or-not, ordered by `famRatio` (a higher ratio is a harder step; see exercises-bw.ts).
 * The generator uses ladders only in a day's main (stable) slots, and reads the user's place on a ladder, and whether
 * they are ready to move, from that day's own sessions: a step can be a lead on one day and an accessory on another,
 * with different rep ranges, so two days never mix. Nothing is stored.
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

/** The most recent completed sessions of one day with work on any rung of `rungs`, newest first. */
/** The latest sessions on these rungs, newest first: one day's (`dayName`), or every day's (null). */
function ladderSessions(history: WorkoutRecord[], dayName: string | null, rungs: Exercise[], n: number): Done[] {
  const ids = new Set(rungs.map(e => e.id))
  const out: Done[] = []
  for (const record of history) {
    if (record.status !== 'completed' || (dayName !== null && record.name !== dayName)) continue
    // after a swap both rungs can be in one session: the later one is the step the user ended on
    const we = [...record.exercises].reverse().find(e => ids.has(e.exerciseId) && !e.skipped && doneSets(e).length > 0)
    if (we) { out.push({ ex: BY_ID[we.exerciseId], we, record }); if (out.length >= n) break }
  }
  return out
}

/** 'top': every planned set done, at bodyweight, at `max` or above. 'under': every set done at bodyweight below `min`. */
function markOf(d: Done, [min, max]: [number, number]): 'top' | 'under' | null {
  const done = doneSets(d.we)
  if (!done.length || done.some(s => s.weight > 0)) return null
  if (done.length >= d.we.planned.length && done.every(s => s.reps >= max)) return 'top'
  if (done.every(s => s.reps < min)) return 'under'
  return null
}

/** One session behind a move: sets done and the lowest reps among them. */
export interface MoveSession { sets: number; reps: number }
export interface LadderMove {
  dir: 'up' | 'down'
  from: Exercise
  /** the two sessions on `from` that earned the move, oldest first */
  sessions: [MoveSession, MoveSession]
  /** the bottom of the slot's range on `from`, which a step down missed */
  min: number
}
export interface LadderCtx {
  profile: Profile
  caps: Set<Capability>
  history: WorkoutRecord[]
  today: string
  deload: boolean
  /** the day whose sessions hold the user's place and readiness */
  dayName: string
  /** the rep range the slot gives a step; both sessions are judged against it */
  range: (ex: Exercise) => [number, number]
  /** steps to pass over as if the kit lacked them (the gym rule) */
  allow?: StepFilter
  /** steps in use elsewhere (a sibling day's main lifts, the rest of this day): a move never lands on them, nor jumps past them */
  taken?: ReadonlySet<string>
}
export interface LadderPlan {
  ex: Exercise
  move?: LadderMove
  /** set when the last session on `ex` hit the top and a step up is open: hold the reps at bodyweight for it */
  next?: Exercise
}

/** How long a break holds a step-up back: after it, the user comes back on the step they were on. */
export const STALE_DAYS = 14

const summary = (d: Done): MoveSession => {
  const done = doneSets(d.we)
  return { sets: done.length, reps: Math.min(...done.map(s => s.reps)) }
}

/**
 * Where a main-slot bodyweight pick lands on its ladder, read from this day's sessions only:
 * - on the step the user did last on this ladder this day, when it is still allowed (a `more` on the pick keeps the pick);
 * - one step up after the last two sessions on that step hit the top of the range on every set, unless the user marked
 *   the step `more` (they want to stay and add load), it is a deload week, the last session was "too much" or a long break followed;
 * - one step down after the last two sessions on that step had every set under the bottom of the range.
 * A step skips any rung the kit, the exclusions, a `less` or `allow` rule out. A step in `taken` blocks the move instead:
 * jumping past it would skip a whole step of difficulty. With fewer than two allowed steps there is no ladder (null).
 */
export function ladderStep(pick: Exercise, ctx: LadderCtx): LadderPlan | null {
  const p = ctx.profile
  const kit = stepAllowed(p, ctx.caps)
  const ok: StepFilter = e => kit(e) && (ctx.allow?.(e) ?? true)
  const rungs = ladderOf(pick).filter(e => e.id === pick.id || ok(e))
  if (new Set(rungs.map(e => e.famRatio)).size < 2) return null
  const [last, prev] = ladderSessions(ctx.history, ctx.dayName, rungs, 2)
  const free = (e: Exercise | null) => (e && !ctx.taken?.has(e.id) ? e : null)
  const cur = last && last.ex.id !== pick.id && ok(last.ex) && free(last.ex) && p.prefs[pick.id] !== 'more' ? last.ex : pick
  if (!last || last.ex.id !== cur.id) return { ex: cur }

  const range = ctx.range(cur)
  const a = markOf(last, range), b = prev?.ex.id === cur.id ? markOf(prev, range) : null
  const up = p.prefs[cur.id] !== 'more' ? free(stepFrom(cur, 1, ok)) : null
  // "too much" on this ladder on any day holds the step back, not only on this day
  const [latest] = ladderSessions(ctx.history, null, rungs, 1)
  const heldBack = ctx.deload || last.record.feedback === 'too-much' || latest?.record.feedback === 'too-much' || daysBetween(last.record.date, ctx.today) > STALE_DAYS
  if (a === 'top' && b === 'top' && up && !heldBack) return { ex: up, move: { dir: 'up', from: cur, sessions: [summary(prev), summary(last)], min: range[0] } }
  if (a === 'under' && b === 'under') {
    const down = free(stepFrom(cur, -1, ok))
    if (down) return { ex: down, move: { dir: 'down', from: cur, sessions: [summary(prev), summary(last)], min: range[0] } }
  }
  return a === 'top' && up ? { ex: cur, next: up } : { ex: cur }
}
