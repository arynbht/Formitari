export type Muscle =
  | 'Chest' | 'Back' | 'Shoulders' | 'Side Delts' | 'Rear Delts'
  | 'Biceps' | 'Triceps' | 'Quads' | 'Hamstrings' | 'Glutes' | 'Calves' | 'Core'
  | 'Traps' | 'Forearms' | 'Adductors' | 'Abductors'

export type Equipment = 'Barbell' | 'Dumbbell' | 'Machine' | 'Cable' | 'Kettlebell' | 'Bodyweight'
export type Support = 'Bench' | 'Rack' | 'Pull-up bar' | 'Dip bars' | 'Box'
export type Capability = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'kettlebell'
  | 'bench' | 'rack' | 'pull-up bar' | 'dip bars' | 'box'

/** Fixed tagging: flyes, raises and upright rows have their own patterns (spec F7). */
export type Pattern =
  | 'horizontal_push' | 'incline_push' | 'vertical_push' | 'chest_fly'
  | 'horizontal_pull' | 'vertical_pull' | 'upright_row'
  | 'squat' | 'lunge' | 'hinge' | 'hip_extension' | 'knee_extension' | 'knee_flexion' | 'calf_raise'
  | 'elbow_flexion' | 'elbow_extension' | 'lateral_raise' | 'rear_delt'
  | 'core_flexion' | 'core_stability'
  | 'shrug' | 'carry' | 'wrist' | 'hip_adduction' | 'hip_abduction' | 'conditioning'

export type Tier = 'staple' | 'variant' | 'niche'

export interface Exercise {
  id: string
  name: string
  muscle: Muscle              // primary muscle: the only one used for coverage and caps
  secondary: Muscle[]         // counted at half weight for volume/fatigue only
  equipment: Equipment
  pattern: Pattern
  needs: Capability[]
  tier: Tier
  compound: boolean
  family: string              // variants in a family never share a day, and share strength (e1RM)
  famRatio: number            // this variant's load relative to the family reference lift
  bw: number                  // starting working load as a fraction of bodyweight (intermediate, ~8 reps)
  hold?: boolean              // timed hold: reps field holds seconds
  range?: [number, number]    // rep range override
  level?: 1 | 2 | 3           // difficulty, 3 = advanced (pistol, archer, one-arm, handstand work, Nordic); Beginners avoid 3
  cue: string
}

export type Goal = 'Build Muscle' | 'Lose Fat' | 'Get Stronger' | 'General Fitness'
export type Experience = 'Beginner' | 'Intermediate' | 'Advanced'
export type Unit = 'kg' | 'lb'
export type Setup = 'home' | 'dumbbells' | 'hotel' | 'bodyweight'

/** A today-only emphasis for the lifting session: extra work for these muscles (see lib/emphasis.ts). */
export type Emphasis = 'none' | 'arms' | 'shoulders' | 'chest' | 'back' | 'glutes' | 'legs' | 'core' | 'grip'

/** Which split rotates. 'auto' (or missing) picks by days per week. */
export type SplitStyle = 'auto' | 'full-body' | 'upper-lower' | 'ppl' | 'special'

export interface Profile {
  name: string
  goal: Goal
  experience: Experience
  daysPerWeek: 2 | 3 | 4 | 5 | 6
  sessionMinutes: number
  unit: Unit
  bodyweightKg: number
  equipment: Equipment[]
  support: Support[]
  dumbbells: number[]         // owned dumbbell loads in kg (empty = full adjustable rack)
  exclusions: string[]
  prefs: Record<string, 'more' | 'less'>
  weekdays: number[]          // 0=Mon..6=Sun preferred training days
  startedOn: string           // ISO date, drives planned deload weeks
  pairExercises?: boolean     // supersets for Intermediate/Advanced at 45 min or less (default on)
  split?: SplitStyle          // the split the cursor rotates through (default 'auto': by days per week)
  favor?: 'any' | 'free-weights' | 'dumbbells' | 'bodyweight'  // equipment the picker leans toward (default 'any')
  tightSpots?: Region[]       // up to 4 areas that get extra warm-up and cool-down work
  stretchDays?: number[]      // 0=Mon..6=Sun, up to 3 off-days that lead with a stretch session (missing = none)
  follow?: Follow             // which plan Today follows; missing means 'auto'. Write 'auto' out when leaving Custom
  custom?: CustomWeek         // an app from before Custom doesn't know these two, keeps them and stays on Auto
}

/** Auto: Formitari picks each workout. Custom: the user's own week. */
export type Follow = 'auto' | 'custom'

/** One exercise in a custom day. For a timed hold, reps holds seconds (as everywhere else). */
export interface CustomExercise { exerciseId: string; sets: number; reps: number }
export type CustomDay =
  | { kind: 'rest' }
  | { kind: 'stretch' }
  | { kind: 'workout'; name: string; exercises: CustomExercise[] }

/** A workout day kept under a name, to put into any weekday. */
export interface SavedDay { id: string; name: string; exercises: CustomExercise[] }

/** The week the user built. It is kept when they go back to Auto. */
export interface CustomWeek {
  days: CustomDay[]           // seven, 0=Mon..6=Sun
  editedAt: number            // when a day or a saved day last changed: the latest edit wins when two phones meet
  saved?: SavedDay[]
}

export interface PlannedSet { weight: number; reps: number }
export interface PerformedSet { weight: number; reps: number; rir?: number; done: boolean; edited?: boolean }

export type Basis =
  | 'estimate' | 'transfer' | 'first-time' | 'rep-increase' | 'load-increase' | 'repeat'
  | 'stalled' | 'mixed-load' | 'hold' | 'deload' | 'comeback' | 'easy-jump' | 'added-load'
  | 'ladder-up' | 'ladder-down'   // a bodyweight ladder step (T-0044): the exercise changed, and the why says why

export interface WorkoutExercise {
  exerciseId: string
  name: string
  role: 'lead' | 'compound' | 'isolation' | 'core'
  planned: PlannedSet[]
  performed: PerformedSet[]
  restSec: number
  basis: Basis
  why: string
  skipped?: boolean
  swappedFrom?: string
  note?: string
  pair?: number                 // exercises sharing a pair id are a superset
}

export interface Extra {
  id: string
  name: string
  kind: 'finisher' | 'mobility' | 'warmup' | 'station'   // a 'station' is one round of one circuit station
  seconds: number
  cue: string
  done: boolean
}

/** A body area a stretch works: every muscle, plus the joints and areas lifting doesn't train directly. */
export type Region = Muscle | 'Hip flexors' | 'Thoracic spine' | 'Lower back' | 'Neck' | 'Wrists' | 'Ankles'

/** One stretch or mobility drill. seconds is per side when perSide is set. A wall and a towel count as always there. */
export interface Stretch {
  id: string
  name: string
  style: 'dynamic' | 'static' | 'activation'
  regions: Region[]
  position: 'standing' | 'seated' | 'floor' | 'wall'
  needs: (Capability | 'wall' | 'towel')[]
  seconds: number
  perSide?: boolean
  level: 1 | 2 | 3
  cue: string
  gentle?: boolean            // only used on gentle days
}

/** The groups a circuit covers: one station each, and a sixth of lower body or conditioning. */
export type StationGroup = 'lower' | 'push' | 'pull' | 'core' | 'conditioning'

/** One circuit station: an exercise worked for a set time each round, at a light load (0 means bodyweight). */
export interface CircuitStation {
  exerciseId: string
  name: string
  group: StationGroup
  weight: number
  cue: string
}

/** A circuit's stations and timing, in seconds. Rest follows each station; roundRest replaces it at the end of a round. */
export interface CircuitPlan {
  stations: CircuitStation[]
  rounds: number
  work: number
  rest: number
  roundRest: number
}

export interface WorkoutRecord {
  id: string
  /** missing means 'lift'. A 'mobility' session keeps its stretches in extras; a 'circuit' keeps one 'station' extra per
   *  station per round, round by round, and its plan in `circuit`. Neither has exercises, so neither feeds progression. */
  kind?: 'lift' | 'mobility' | 'circuit'
  custom?: true                 // from the user's own week: it never moves the automatic plan
  date: string
  slotSeq: number
  name: string
  status: 'active' | 'completed'
  setup: Setup
  minutes: number
  deload: boolean
  exercises: WorkoutExercise[]
  extras?: Extra[]
  circuit?: CircuitPlan
  lastActiveAt?: number
  startedAt: number
  endedAt?: number
  feedback?: 'too-much' | 'about-right' | 'too-little'
}

export interface BodyEntry { date: string; kg: number; waistCm?: number }

/** Cardio done outside the app's workouts (a walk, a ride), counted toward the weekly movement total. */
export interface MoveEntry { id: string; date: string; minutes: number }

export interface WeightPlan {
  sex: 'female' | 'male'
  age: number
  heightCm: number
  activity: 'low' | 'light' | 'moderate' | 'high'
  startKg: number
  targetKg: number
  weeklyPct: number            // % of bodyweight per week, 0.25 to 1
  startDate: string
}

export interface AppState {
  version?: number              // the shape of the saved data (lib/saved.ts); missing means 1
  profile: Profile | null
  history: WorkoutRecord[]      // newest first
  current: WorkoutRecord | null
  cursor: number                // slot sequence number: slot = cursor % slots.length
  todayMinutes?: { date: string; minutes: number; setup: Setup; kind?: WorkoutRecord['kind']; emphasis?: Emphasis }   // today-only choices; kind missing means 'lift', emphasis missing means 'none'
  bodyLog?: BodyEntry[]         // newest first
  weightPlan?: WeightPlan | null
  updatedAt?: number            // last local change, used by cloud sync (last write wins)
  moves?: MoveEntry[]           // newest first
  unlocks?: string[]            // programs unlocked with a code on an account (kept on this device once seen)
}
