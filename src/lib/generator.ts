import type { Emphasis, Exercise, Extra, Muscle, Profile, Setup, WeightPlan, WorkoutExercise, WorkoutRecord } from '../types'
import { EXERCISES } from '../data/exercises'
import { canPerform, capabilities, effectiveProfile, hasLoadedKit } from './kit'
import { isFillIn, slotAt, type DayDef, type SlotSpec } from './plan'
import { prescribe, prescribeHold, prescribeStep } from './progression'
import type { LadderPlan } from './ladder'
import { completed, doneSets, weeklyVolume } from './stats'
import { buildExtras, extrasSeconds } from './extras'
import { programSessions } from './foundation'
import { maxExercises } from './time'
import { daysBetween, todayISO } from './units'
import { emphasisDef, planEmphasis, type EmphasisDef } from './emphasis'
import { picker, placeLadders, siblingAvoidance, topUp, type Pick as SlotPick } from './picker'
import { buildItems, fitFillIn, fitSession, ROLE_ORDER, type Item } from './fit'

export { famKey } from './picker'
export { rankedReplacements } from './swaps'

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

/** What the input and its defaults settle before anything is picked. */
function sessionOf(input: GenInput) {
  const { profile, history, seq } = input
  const setup = input.setup ?? 'home'
  const minutes = input.minutes ?? profile.sessionMinutes
  const today = input.today ?? todayISO()
  const kitProfile = effectiveProfile(profile, setup)
  const caps = capabilities(kitProfile)
  const fullDay = input.day ?? slotAt(profile, seq)
  // Fill-in slots are left out of the day proper: the workout is built without them, then they go on top if they fit.
  const fills = fullDay.specs.filter(isFillIn)
  const day: DayDef = fills.length ? { ...fullDay, specs: fullDay.specs.filter(s => !isFillIn(s)) } : fullDay
  // The user's own workouts never steer the automatic picks. Their loads still count, as lifting that happened.
  const auto = history.filter(r => !r.custom)
  const done = completed(auto)
  const sameDayCount = done.filter(h => h.name === day.name).length
  return {
    profile, history, auto, setup, minutes, today, kitProfile, caps, fullDay, fills, day, done, sameDayCount,
    block: Math.floor(sameDayCount / BLOCK_LENGTH),
    vol: weeklyVolume(auto, today),
    deload: isDeloadWeek(profile, today),
    cap: maxExercises(profile.experience, minutes),
    loaded: hasLoadedKit(caps),
  }
}
type Session = ReturnType<typeof sessionOf>

/** An emphasis adds its new slots to the day it picks from and moves some of the day's own up for the time fitting; the
 *  day's own slots still set the target and the gear top-up. The plain day (no emphasis) is the yardstick: what counts
 *  as added, and what the main lifts keep. Gentle days keep their program. */
function emphasisOn(input: GenInput, day: DayDef) {
  const emph = day.gentle ? null : emphasisDef(input.emphasis)
  const emphPlan = emph ? planEmphasis(day, emph) : null
  const pickDay: DayDef = emphPlan?.added.length ? { ...day, specs: [...day.specs, ...emphPlan.added] } : day
  const plain = emph ? new Map(generateWorkout({ ...input, emphasis: undefined }).exercises.map(e => [e.exerciseId, e.planned.length])) : null
  const rank = (spec: SlotSpec) => (emphPlan?.promoted.has(spec) ? emphPlan.priority : spec.priority)
  // The exercise cap keeps the highest priorities; with an emphasis, the day's required slots before its own.
  const capRank = (spec: SlotSpec) => (emph && spec.required ? 0 : rank(spec))
  const isAdded = (spec: SlotSpec, ex: Exercise) => (!!spec.emphasis || !!emphPlan?.promoted.has(spec)) && !plain?.has(ex.id)
  return { emph, emphPlan, pickDay, plain, rank, capRank, isAdded }
}
type Emph = ReturnType<typeof emphasisOn>

/** The day's exercises: its slots, the gear top-up, then each main lift on its ladder step. */
function pickExercises(session: Session, { emphPlan, pickDay }: Emph) {
  const { profile, kitProfile, caps, done, vol, loaded, block, day, cap, auto, today, deload, minutes } = session
  const env = { profile, caps, done, vol, loaded }
  const chosen = picker(pickDay, env, block)
  const { picks } = chosen
  const siblingMains: (SlotPick & { day: DayDef })[] = []
  chosen.fillSpecs(siblingAvoidance(pickDay, env, block, siblingMains))
  const dayPicks = () => (emphPlan?.added.length ? picks.filter(p => !p.spec.emphasis).length : picks.length)
  const target = Math.min(cap, day.specs.length)
  topUp(chosen, day, Math.min(target, 4), dayPicks)
  const ladders = placeLadders(picks, siblingMains, { day, profile, kitProfile, caps, history: auto, today, deload, minutes, loaded })
  return { ...chosen, dayPicks, target, ladders }
}

/** A prescription as the workout's exercise. */
const workoutExercise = (ex: Exercise, role: WorkoutExercise['role'], restSec: number, rx: ReturnType<typeof prescribe>, why = rx.why): WorkoutExercise => ({
  exerciseId: ex.id, name: ex.name, role, planned: rx.planned,
  performed: rx.planned.map(s => ({ ...s, done: false })), restSec, basis: rx.basis, why,
})

/** What to lift for one fitted exercise. */
function prescribeItem(i: Item, sets: number, plan: LadderPlan | undefined, session: Session) {
  const { history, auto, kitProfile, setup, today, deload, day, sameDayCount, block } = session
  // A ladder step progresses on this day's sessions only, the same ones its readiness is read from.
  const dayHistory = auto.filter(r => r.name === day.name)
  // A step progresses on this day's sessions once it has some; before that, any day's (so it is not "first time" twice).
  const ownDay = !!plan && dayHistory.some(r => r.exercises.some(e => e.exerciseId === i.ex.id && doneSets(e).length > 0))
  const rx = plan?.move ? prescribeStep(i.ex, sets, i.rp, plan.move)
    : prescribe(i.ex, sets, i.rp, { profile: kitProfile, history: ownDay ? dayHistory : history, setup, today, deload, gentle: day.gentle })
  const promise = Math.floor((sameDayCount + 1) / BLOCK_LENGTH) === block ? day.name : null
  return plan?.next && rx.basis === 'added-load' ? prescribeHold(i.ex, sets, i.rp, plan.next, promise) : rx
}

/** Fill-ins: at 60+ minutes, add each one only if it fits the time left at its full sets. Nothing else changes:
 *  no other exercise loses a set or its place, and fill-ins never count toward the target or the feasibility.
 *  Adds them to `exercises` and returns the seconds they take. */
function addFillIns(exercises: WorkoutExercise[], session: Session, chosen: ReturnType<typeof picker>, left: number): number {
  const { profile, fills, minutes, deload, cap, kitProfile, history, setup, today, day } = session
  const { eligible, claim, best } = chosen
  let seconds = 0
  for (const spec of [...fills].sort((a, b) => a.priority - b.priority)) {
    if (exercises.length >= cap) break
    const pool = EXERCISES.filter(e => spec.muscles.includes(e.muscle) && spec.patterns.includes(e.pattern) && eligible(e, spec))
    const ex = best(pool, spec)
    if (!ex) continue
    const fitted = fitFillIn(ex, { profile, minutes, deload, left: left - seconds })
    if (!fitted) continue
    const { role, rp, sets } = fitted
    claim(spec, ex)
    seconds += fitted.seconds
    const rx = prescribe(ex, sets, rp, { profile: kitProfile, history, setup, today, deload, gentle: day.gentle })
    // Run order stays lead, compounds, isolation, core: a fill-in goes in before the core work.
    const at = exercises.findIndex(e => ROLE_ORDER[e.role] > ROLE_ORDER[role])
    exercises.splice(at < 0 ? exercises.length : at, 0, workoutExercise(ex, role, rp.rest, rx))
  }
  return seconds
}

/** Honest reporting */
function feasibilityOf(count: number, { unmet, dayPicks, target }: ReturnType<typeof pickExercises>, { profile, caps }: Session): Feasibility {
  const alternatives = suggestAlternatives(unmet, profile, caps)
  if (!count) return { status: 'infeasible', reason: 'Not enough equipment for this day.', alternatives }
  if (unmet.length) return { status: 'limited', reason: `Missing ${unmet.map(u => describeSpec(u)).join(', ')}.`, alternatives }
  if (dayPicks() < target) return { status: 'limited', reason: `Only ${dayPicks()} of ${target} movements are possible with this kit.`, alternatives }
  return { status: 'ok', reason: 'Full session.', alternatives: [] }
}

/** An emphasis that changed nothing says why: no time for what it found, a deload week, or nothing in the gear to add. */
function emphasisNoteFor(emph: EmphasisDef, { isAdded, plain }: Emph, picks: SlotPick[], items: Item[], rows: ReturnType<typeof fitSession>['rows'], { minutes, deload }: Session) {
  if (rows.some(({ item, sets }) => isAdded(item.spec, item.ex) || (item.bonus && sets > (plain?.get(item.ex.id) ?? Infinity)))) return undefined
  return picks.some(p => isAdded(p.spec, p.ex)) || items.some(i => i.bonus) ? `${emph.label} emphasis: no room in ${minutes} min for more. Pick more time to add some.`
    : deload && items.some(i => emph.muscles.includes(i.ex.muscle)) ? `${emph.label} emphasis: it’s a deload week, so no extra sets today.`
      : `${emph.label} emphasis: today’s gear has no exercise to add for ${emph.target}.`
}

export function generateWorkout(input: GenInput): Generated {
  const session = sessionOf(input)
  const { profile, minutes, day, done, caps, deload, fills } = session
  const emphasis = emphasisOn(input, day)
  const { emph, plain, isAdded } = emphasis
  const chosen = pickExercises(session, emphasis)
  const items = buildItems(chosen.picks, { ...session, emph, rank: emphasis.rank, capRank: emphasis.capRank })

  // Cool-down and finisher time comes off the top, so every length uses the same ladder (monotonic).
  // Warm-up drills for the day's focus muscles ride along; they fit the warm-up time already counted in the plan.
  const extrasFor = (trained: Muscle[], room?: number) => buildExtras(profile, [...new Set(trained)], minutes, input.weightPlan,
    day.gentle ? { done: programSessions(done).length } : undefined,
    { caps, previous: done.find(h => h.name === day.name)?.extras, focus: day.focus, room })
  const budget = minutes * 60 - extrasSeconds(extrasFor(items.map(i => i.ex.muscle)))
  const superOn = profile.experience !== 'Beginner' && profile.pairExercises !== false && minutes <= 45
  const fitted = fitSession(items, { budget, minutes, superOn, plain, isAdded })

  const exercises = fitted.rows.map(({ item: i, sets, pair }): WorkoutExercise => {
    const rx = prescribeItem(i, sets, chosen.ladders.get(i.ex.id), session)
    const why = emph ? emphasisWhy(emph.label, i, sets, rx.why, isAdded(i.spec, i.ex), plain?.get(i.ex.id)) : rx.why
    return { ...workoutExercise(i.ex, i.role, i.rp.rest, rx, why), ...(pair !== undefined ? { pair } : {}) }
  })
  // The cool-down is chosen again now that nothing more will be dropped, so it never stretches for a dropped exercise.
  // Fill-ins only go on top and don't change it.
  const room = minutes * 60 - fitted.seconds
  const extras = exercises.length ? extrasFor(fitted.rows.map(r => r.item.ex.muscle), room) : []
  let seconds = fitted.seconds + extrasSeconds(extras)
  const feasibility = feasibilityOf(exercises.length, chosen, session)
  if (fills.length && exercises.length && minutes >= FILL_IN_MINUTES) seconds += addFillIns(exercises, session, chosen, room - extrasSeconds(extras))
  const emphasisNote = emph && exercises.length ? emphasisNoteFor(emph, emphasis, chosen.picks, items, fitted.rows, session) : undefined
  return {
    day: session.fullDay, exercises, extras, feasibility, deload, seconds, targetCount: chosen.target, trimmed: fitted.trimmed,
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

function suggestAlternatives(unmet: SlotSpec[], p: Profile, caps: ReturnType<typeof capabilities>): string[] {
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
