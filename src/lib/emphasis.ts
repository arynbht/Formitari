import type { AppState, Emphasis, Muscle, Pattern } from '../types'
import type { DayDef, SlotSpec } from './plan'

/**
 * Today-only emphasis (T-0051): the lifter asks for extra work on some muscles for one session.
 * - Up to two slots for those muscles rank right after the main lifts, so the time fitting drops the day's
 *   lowest-priority accessories first and the session length holds. A slot is the day's own accessory for that work
 *   when it has one further down the list (Push A's rear-delt slot for Shoulders), moved up; otherwise a new slot.
 * - The day's own slots that train those muscles get one more set (not in a deload week).
 * - A day that already leads with one of the muscles (Chest on Push A) gets one accessory only, never a second lead.
 * The generator applies it (see generator.ts): the day's own picks stay as they are, the main lifts keep the sets they
 * get without an emphasis, and gentle days (Special Circumstance) ignore it. With 'none' nothing changes.
 */
export interface EmphasisDef {
  id: Emphasis
  label: string
  /** What it adds, in a few words, for the picker */
  hint: string
  /** Primary muscles that get the extra set */
  muscles: Muscle[]
  /** The slots it can add, in order; on a day that leads with one of `muscles`, only the first that doesn't repeat the lead's pattern */
  slots: Pick<SlotSpec, 'muscles' | 'patterns'>[]
  /** Whose work it is, for a note: "nothing in today's gear trains your arms" */
  target: string
}

const slot = (muscles: Muscle[], patterns: Pattern[]) => ({ muscles, patterns })

export const EMPHASES: EmphasisDef[] = [
  { id: 'none', label: 'None', hint: 'The day as planned', muscles: [], slots: [], target: '' },
  { id: 'arms', label: 'Arms', hint: 'Biceps and triceps', muscles: ['Biceps', 'Triceps'], target: 'your arms',
    slots: [slot(['Biceps'], ['elbow_flexion']), slot(['Triceps'], ['elbow_extension'])] },
  { id: 'shoulders', label: 'Shoulders', hint: 'Side and rear delts', muscles: ['Shoulders', 'Side Delts', 'Rear Delts'], target: 'your shoulders',
    slots: [slot(['Side Delts'], ['lateral_raise']), slot(['Rear Delts'], ['rear_delt'])] },
  { id: 'chest', label: 'Chest', hint: 'Flyes and presses', muscles: ['Chest'], target: 'your chest',
    slots: [slot(['Chest'], ['chest_fly']), slot(['Chest'], ['incline_push', 'horizontal_push'])] },
  { id: 'back', label: 'Back', hint: 'Rows and pulldowns', muscles: ['Back'], target: 'your back',
    slots: [slot(['Back'], ['horizontal_pull']), slot(['Back'], ['vertical_pull'])] },
  { id: 'glutes', label: 'Glutes', hint: 'Thrusts, bridges and kickbacks', muscles: ['Glutes'], target: 'your glutes',
    slots: [slot(['Glutes'], ['hip_extension']), slot(['Glutes', 'Abductors'], ['hip_abduction', 'lunge', 'hinge'])] },
  { id: 'legs', label: 'Legs', hint: 'Quads and hamstrings', muscles: ['Quads', 'Hamstrings', 'Glutes', 'Calves'], target: 'your legs',
    slots: [slot(['Quads'], ['knee_extension', 'lunge']), slot(['Hamstrings'], ['knee_flexion'])] },
  { id: 'core', label: 'Core', hint: 'Crunches and planks', muscles: ['Core'], target: 'your core',
    slots: [slot(['Core'], ['core_flexion']), slot(['Core'], ['core_stability'])] },
  { id: 'grip', label: 'Grip & traps', hint: 'Shrugs, carries and wrist curls', muscles: ['Traps', 'Forearms'], target: 'your grip or traps',
    slots: [slot(['Traps'], ['shrug']), slot(['Forearms'], ['carry', 'wrist'])] },
]
const BY_EMPHASIS = Object.fromEntries(EMPHASES.map(e => [e.id, e])) as Record<Emphasis, EmphasisDef>

/** The emphasis definition, or null for 'none' (and for anything unknown, such as a value from a newer version). */
export const emphasisDef = (id: Emphasis | undefined): EmphasisDef | null => {
  const def = id ? BY_EMPHASIS[id] : undefined
  return def && def.slots.length ? def : null
}

/** Today's emphasis: the override counts on its own date only, so it resets the next day. */
export const emphasisFor = (today: AppState['todayMinutes'], date: string): Emphasis =>
  (today?.date === date && today.emphasis) || 'none'

/** Emphasis slots rank right after the main lifts: priority 3, or after a main lift that sits lower (Upper B's press). */
export const EMPHASIS_PRIORITY = 3

export interface EmphasisPlan {
  /** new slots, marked with the emphasis; the generator picks them after the day's own */
  added: SlotSpec[]
  /** the day's own accessory slots moved up to `priority` for the time fitting (their picks don't change) */
  promoted: Set<SlotSpec>
  priority: number
}

/**
 * How an emphasis changes one day (fill-ins already taken out). A slot the emphasis wants is the day's own when the day
 * has an accessory for that work below the emphasis's rank (not required, every muscle emphasized); otherwise it's new.
 * A new slot may repeat a pattern the day already has, and is never required: if the kit can't fill it, it stays empty.
 */
export function planEmphasis(day: DayDef, def: EmphasisDef): EmphasisPlan {
  const lead = day.specs.find(s => s.lead)
  const leads = !!lead && lead.muscles.some(m => def.muscles.includes(m))
  const wanted = leads ? [def.slots.find(s => !s.patterns.some(p => lead.patterns.includes(p))) ?? def.slots[0]] : def.slots
  const priority = Math.max(EMPHASIS_PRIORITY, ...day.specs.filter(s => s.stable).map(s => s.priority))
  const dayPatterns = new Set(day.specs.flatMap(s => s.patterns))
  const promoted = new Set<SlotSpec>()
  const added: SlotSpec[] = []
  wanted.forEach((w, i) => {
    const own = day.specs
      .filter(s => !s.stable && !s.required && s.priority > priority && !promoted.has(s) && s.muscles.every(m => def.muscles.includes(m)) &&
        s.muscles.some(m => w.muscles.includes(m)) && s.patterns.some(p => w.patterns.includes(p)))
      .sort((a, b) => a.priority - b.priority)[0]
    if (own) promoted.add(own)
    else added.push({
      key: `emphasis-${def.id}-${i}`, muscles: w.muscles, patterns: w.patterns, priority, emphasis: def.id,
      ...(w.patterns.every(p => dayPatterns.has(p)) ? { repeatPattern: true } : {}),
    })
  })
  return { added, promoted, priority }
}
