import type { Exercise, Experience, Goal } from '../types'
import type { Role } from './plan'

export interface RoleParams { sets: number; range: [number, number]; rest: number }

/** Every goal has its own sets, reps and rest (spec F4). Lose Fat = higher reps, short rest. */
const TABLE: Record<Goal, Record<Role, RoleParams>> = {
  'Build Muscle':    { lead: { sets: 5, range: [4, 6], rest: 150 },  compound: { sets: 3, range: [6, 10], rest: 120 },  isolation: { sets: 3, range: [10, 15], rest: 75 }, core: { sets: 3, range: [10, 15], rest: 60 } },
  'Get Stronger':    { lead: { sets: 5, range: [3, 5], rest: 180 },  compound: { sets: 4, range: [5, 8], rest: 150 },   isolation: { sets: 3, range: [8, 12], rest: 90 },  core: { sets: 3, range: [8, 12], rest: 60 } },
  'Lose Fat':        { lead: { sets: 4, range: [8, 12], rest: 90 },  compound: { sets: 3, range: [10, 15], rest: 60 },  isolation: { sets: 3, range: [12, 20], rest: 45 }, core: { sets: 3, range: [15, 25], rest: 40 } },
  'General Fitness': { lead: { sets: 4, range: [6, 10], rest: 120 }, compound: { sets: 3, range: [8, 12], rest: 90 },   isolation: { sets: 3, range: [10, 15], rest: 60 }, core: { sets: 3, range: [10, 15], rest: 45 } },
}

export function roleOf(ex: Exercise, isLead: boolean): Role {
  if (ex.muscle === 'Core') return 'core'
  if (isLead) return 'lead'
  return ex.compound ? 'compound' : 'isolation'
}

export function paramsFor(goal: Goal, exp: Experience, ex: Exercise, role: Role, minutes: number): RoleParams {
  const base = TABLE[goal][role]
  let { sets, range, rest } = base
  if (role === 'lead' && (goal === 'Build Muscle' || goal === 'Get Stronger')) {
    if (exp === 'Beginner') { sets = 4; range = [8, 10] }                      // learn the pattern first
    else if (ex.equipment === 'Dumbbell' || ex.equipment === 'Kettlebell') range = goal === 'Get Stronger' ? [5, 8] : [6, 10]
  } else if (exp === 'Beginner' && role === 'lead') { sets = 3; range = [8, 10] }
  if (exp === 'Beginner' && role === 'compound' && sets > 3) sets = 3
  if (ex.range) range = ex.range
  if (minutes <= 30) rest = Math.round(rest * 0.75)
  return { sets, range, rest }
}
