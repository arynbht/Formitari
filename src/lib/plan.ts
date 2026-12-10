import type { Muscle, Pattern, Profile, SplitStyle } from '../types'

export type Role = 'lead' | 'compound' | 'isolation' | 'core'

/** One movement a day must (or may) contain. Priority 1 is kept longest when time is short. */
export interface SlotSpec {
  key: string
  muscles: Muscle[]
  patterns: Pattern[]
  priority: number
  required?: boolean
  lead?: boolean
  /** main lifts hold steady for a 4-session block; accessories rotate every session */
  stable?: boolean
  /** may repeat a pattern already used earlier in the day */
  repeatPattern?: boolean
  /** minimum sets floor (compounds default 2, lead 3) */
}

export interface DayDef { name: string; focus: Muscle[]; specs: SlotSpec[] }

const S = (key: string, muscles: Muscle[], patterns: Pattern[], priority: number, o: Partial<SlotSpec> = {}): SlotSpec =>
  ({ key, muscles, patterns, priority, ...o })

const PUSH_A: DayDef = { name: 'Push A', focus: ['Chest', 'Shoulders', 'Triceps'], specs: [
  S('chest-main', ['Chest'], ['horizontal_push'], 1, { lead: true, required: true, stable: true }),
  S('shoulder-press', ['Shoulders'], ['vertical_push'], 2, { required: true, stable: true }),
  S('triceps', ['Triceps'], ['elbow_extension'], 3, { required: true }),
  S('side-delt', ['Side Delts'], ['lateral_raise'], 4),
  S('chest-second', ['Chest'], ['incline_push', 'chest_fly'], 5),
  S('triceps-2', ['Triceps'], ['elbow_extension'], 7, { repeatPattern: true }),
  S('rear-delt', ['Rear Delts'], ['rear_delt'], 8),
] }
const PUSH_B: DayDef = { name: 'Push B', focus: ['Shoulders', 'Chest', 'Triceps'], specs: [
  S('shoulder-main', ['Shoulders'], ['vertical_push'], 1, { lead: true, required: true, stable: true }),
  S('chest-incline', ['Chest'], ['incline_push', 'horizontal_push'], 2, { required: true, stable: true }),
  S('triceps', ['Triceps'], ['elbow_extension'], 3, { required: true }),
  S('side-delt', ['Side Delts'], ['lateral_raise'], 4),
  S('chest-fly', ['Chest'], ['chest_fly', 'horizontal_push'], 5),
  S('triceps-2', ['Triceps'], ['elbow_extension'], 7, { repeatPattern: true }),
  S('rear-delt', ['Rear Delts'], ['rear_delt'], 8),
] }
const PULL_A: DayDef = { name: 'Pull A', focus: ['Back', 'Biceps', 'Rear Delts'], specs: [
  S('vertical-pull', ['Back'], ['vertical_pull'], 1, { lead: true, required: true, stable: true }),
  S('horizontal-pull', ['Back'], ['horizontal_pull'], 2, { required: true, stable: true }),
  S('biceps', ['Biceps'], ['elbow_flexion'], 3, { required: true }),
  S('rear-delt', ['Rear Delts'], ['rear_delt'], 4),
  S('back-third', ['Back'], ['horizontal_pull', 'vertical_pull'], 5, { repeatPattern: true }),
  S('biceps-2', ['Biceps'], ['elbow_flexion'], 6, { repeatPattern: true }),
  S('core', ['Core'], ['core_flexion', 'core_stability'], 8),
] }
const PULL_B: DayDef = { name: 'Pull B', focus: ['Back', 'Biceps', 'Rear Delts'], specs: [
  S('horizontal-pull', ['Back'], ['horizontal_pull'], 1, { lead: true, required: true, stable: true }),
  S('vertical-pull', ['Back'], ['vertical_pull'], 2, { required: true, stable: true }),
  S('biceps', ['Biceps'], ['elbow_flexion'], 3, { required: true }),
  S('rear-delt', ['Rear Delts'], ['rear_delt'], 4),
  S('back-third', ['Back'], ['horizontal_pull', 'vertical_pull'], 5, { repeatPattern: true }),
  S('biceps-2', ['Biceps'], ['elbow_flexion'], 6, { repeatPattern: true }),
  S('core', ['Core'], ['core_flexion', 'core_stability'], 8),
] }
const LEGS_A: DayDef = { name: 'Legs A', focus: ['Quads', 'Hamstrings', 'Glutes', 'Calves'], specs: [
  S('squat', ['Quads'], ['squat'], 1, { lead: true, required: true, stable: true }),
  S('hinge', ['Hamstrings', 'Glutes'], ['hinge', 'hip_extension'], 2, { required: true, stable: true }),
  S('calf', ['Calves'], ['calf_raise'], 4, { required: true }),
  S('lunge', ['Quads'], ['lunge'], 3),
  S('knee-flexion', ['Hamstrings'], ['knee_flexion'], 5),
  S('knee-extension', ['Quads'], ['knee_extension'], 6),
  S('core', ['Core'], ['core_flexion', 'core_stability'], 7),
] }
const LEGS_B: DayDef = { name: 'Legs B', focus: ['Hamstrings', 'Glutes', 'Quads', 'Calves'], specs: [
  S('hinge', ['Hamstrings'], ['hinge'], 1, { lead: true, required: true, stable: true }),
  S('squat', ['Quads'], ['squat', 'lunge'], 2, { required: true, stable: true }),
  S('calf', ['Calves'], ['calf_raise'], 4, { required: true }),
  S('glute', ['Glutes'], ['hip_extension', 'lunge'], 3),
  S('knee-extension', ['Quads'], ['knee_extension'], 5),
  S('knee-flexion', ['Hamstrings'], ['knee_flexion'], 6),
  S('core', ['Core'], ['core_flexion', 'core_stability'], 7),
] }
const UPPER_A: DayDef = { name: 'Upper A', focus: ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps'], specs: [
  S('chest-main', ['Chest'], ['horizontal_push'], 1, { lead: true, required: true, stable: true }),
  S('horizontal-pull', ['Back'], ['horizontal_pull'], 2, { required: true, stable: true }),
  S('shoulder-press', ['Shoulders'], ['vertical_push'], 3, { stable: true }),
  S('vertical-pull', ['Back'], ['vertical_pull'], 4, { required: true }),
  S('triceps', ['Triceps'], ['elbow_extension'], 5, { required: true }),
  S('biceps', ['Biceps'], ['elbow_flexion'], 6),
  S('side-delt', ['Side Delts'], ['lateral_raise'], 7),
  S('rear-delt', ['Rear Delts'], ['rear_delt'], 8),
] }
const UPPER_B: DayDef = { name: 'Upper B', focus: ['Back', 'Shoulders', 'Chest', 'Biceps', 'Triceps'], specs: [
  S('vertical-pull', ['Back'], ['vertical_pull'], 1, { lead: true, required: true, stable: true }),
  S('incline', ['Chest'], ['incline_push', 'horizontal_push'], 2, { required: true, stable: true }),
  S('horizontal-pull', ['Back'], ['horizontal_pull'], 3, { required: true }),
  S('shoulder-press', ['Shoulders'], ['vertical_push'], 4, { stable: true }),
  S('biceps', ['Biceps'], ['elbow_flexion'], 5),
  S('triceps', ['Triceps'], ['elbow_extension'], 6, { required: true }),
  S('side-delt', ['Side Delts'], ['lateral_raise'], 7),
  S('rear-delt', ['Rear Delts'], ['rear_delt'], 8),
] }
const FULL_A: DayDef = { name: 'Full Body A', focus: ['Quads', 'Chest', 'Back', 'Hamstrings', 'Shoulders', 'Core'], specs: [
  S('squat', ['Quads'], ['squat'], 1, { lead: true, required: true, stable: true }),
  S('chest-main', ['Chest'], ['horizontal_push', 'incline_push'], 2, { required: true, stable: true }),
  S('horizontal-pull', ['Back'], ['horizontal_pull'], 3, { required: true, stable: true }),
  S('hinge', ['Hamstrings', 'Glutes'], ['knee_flexion', 'hip_extension', 'hinge'], 4, { required: true }),
  S('side-delt', ['Side Delts'], ['lateral_raise'], 5),
  S('triceps', ['Triceps'], ['elbow_extension'], 6),
  S('core', ['Core'], ['core_flexion', 'core_stability'], 7),
] }
const FULL_B: DayDef = { name: 'Full Body B', focus: ['Hamstrings', 'Back', 'Shoulders', 'Chest', 'Quads', 'Biceps'], specs: [
  S('hinge', ['Hamstrings'], ['hinge'], 1, { lead: true, required: true, stable: true }),
  S('shoulder-press', ['Shoulders'], ['vertical_push'], 2, { required: true, stable: true }),
  S('vertical-pull', ['Back'], ['vertical_pull', 'horizontal_pull'], 3, { required: true, stable: true }),
  S('lunge', ['Quads'], ['lunge', 'squat'], 4, { required: true }),
  S('chest-fly', ['Chest'], ['incline_push', 'chest_fly'], 5),
  S('biceps', ['Biceps'], ['elbow_flexion'], 6),
  S('calf', ['Calves'], ['calf_raise'], 7),
] }

const PUSH = { ...PUSH_A, name: 'Push' }, PULL = { ...PULL_A, name: 'Pull' }, LEGS = { ...LEGS_A, name: 'Legs' }
const LOWER_A = { ...LEGS_A, name: 'Lower A' }, LOWER_B = { ...LEGS_B, name: 'Lower B' }

export const SPLITS: Record<number, DayDef[]> = {
  2: [FULL_A, FULL_B],
  3: [PUSH, PULL, LEGS],
  4: [UPPER_A, LOWER_A, UPPER_B, LOWER_B],
  5: [PUSH, PULL, LEGS, { ...UPPER_B, name: 'Upper' }, { ...LOWER_B, name: 'Lower' }],
  6: [PUSH_A, PULL_A, LEGS_A, PUSH_B, PULL_B, LEGS_B],
}

/**
 * Day rotations whose days must not repeat each other's exercises. Order is precedence: an earlier day's main
 * (stable) lifts are kept and a later day's main lifts pick around them. Only full body for now: the other A/B
 * pairs (Upper, Lower, Push, Pull, Legs) train the same muscles with the same patterns on purpose.
 */
export const DISTINCT_ROTATIONS: DayDef[][] = [[FULL_A, FULL_B]]
export const distinctRotation = (day: Pick<DayDef, 'name'>): DayDef[] | undefined =>
  DISTINCT_ROTATIONS.find(r => r.some(d => d.name === day.name))

/** Chosen splits rotate on their own; the days per week only set how fast the rotation moves. */
const STYLED: Record<Exclude<SplitStyle, 'auto'>, DayDef[]> = {
  'full-body': [FULL_A, FULL_B],
  'upper-lower': [UPPER_A, LOWER_A, UPPER_B, LOWER_B],
  ppl: [PUSH_A, PULL_A, LEGS_A, PUSH_B, PULL_B, LEGS_B],
}
export const SPLIT_LABEL: Record<SplitStyle, string> = { auto: 'Auto', 'full-body': 'Full body', 'upper-lower': 'Upper / Lower', ppl: 'Push / Pull / Legs' }

type SplitPick = Pick<Profile, 'daysPerWeek'> & Partial<Pick<Profile, 'split'>>
export const slotsFor = (p: SplitPick): DayDef[] => (!p.split || p.split === 'auto' ? SPLITS[p.daysPerWeek] : STYLED[p.split])
export const slotAt = (p: SplitPick, seq: number): DayDef => {
  const s = slotsFor(p); return s[((seq % s.length) + s.length) % s.length]
}

export const DEFAULT_WEEKDAYS: Record<number, number[]> = {
  2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5],
}
