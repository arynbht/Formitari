export const WORK_SEC = 35
export const TRANSITION_SEC = 75
export const warmUpSec = (minutes: number) => (minutes <= 30 ? 180 : 300)

/** Seconds one exercise costs: work, rests between sets, and moving to the next station. */
export const exerciseSeconds = (sets: number, rest: number) =>
  sets * WORK_SEC + Math.max(0, sets - 1) * rest + TRANSITION_SEC

export const sessionSeconds = (items: { sets: number; rest: number }[], minutes: number) =>
  warmUpSec(minutes) + items.reduce((t, i) => t + exerciseSeconds(i.sets, i.rest), 0)

export const maxExercises = (exp: string, minutes: number) => {
  const base = exp === 'Beginner' ? 6 : 8
  return minutes >= 75 ? base + 1 : base
}
