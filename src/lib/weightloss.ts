import type { BodyEntry, WeightPlan } from '../types'
import { addDays, daysBetween } from './units'

export const ACTIVITY: Record<WeightPlan['activity'], { factor: number; label: string; steps: number }> = {
  low: { factor: 1.2, label: 'Mostly seated, little exercise', steps: 7000 },
  light: { factor: 1.375, label: 'Light activity, 1–3 workouts a week', steps: 8000 },
  moderate: { factor: 1.55, label: 'Active, 3–5 workouts a week', steps: 9000 },
  high: { factor: 1.725, label: 'Very active, 6+ workouts or a physical job', steps: 10000 },
}
const KCAL_PER_KG = 7700
export const FLOOR_KCAL = { female: 1200, male: 1500 } as const
export const MAX_WEEKLY_PCT = 1, MIN_WEEKLY_PCT = 0.25

export interface PlanNumbers {
  ok: boolean
  errors: string[]
  warnings: string[]
  bmr: number
  tdee: number
  calories: number
  dailyDeficit: number
  weeklyKg: number
  weeks: number
  targetDate: string
  proteinG: number
  /** protein is set from the goal weight when current weight would overstate it (BMI 30 and over) */
  proteinFromGoal: boolean
  steps: number
  bmiTarget: number
  floorApplied: boolean
}

/** Mifflin-St Jeor resting energy. */
export const bmr = (p: Pick<WeightPlan, 'sex' | 'age' | 'heightCm'>, kg: number) =>
  10 * kg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161)

export function planNumbers(plan: WeightPlan, currentKg: number, today: string): PlanNumbers {
  const errors: string[] = [], warnings: string[] = []
  if (!(plan.age >= 18)) errors.push('This plan is for adults (18+). Please talk to a doctor about weight goals for younger people.')
  if (!(plan.heightCm >= 120 && plan.heightCm <= 230)) errors.push('Enter your height between 120 and 230 cm.')
  if (!(currentKg > 30 && currentKg < 400)) errors.push('Enter a current weight between 30 and 400 kg.')
  const bmiTarget = plan.targetKg / Math.pow(plan.heightCm / 100, 2)
  if (plan.targetKg >= currentKg) errors.push('Your target must be lower than your current weight.')
  if (bmiTarget > 0 && bmiTarget < 18.5) errors.push('That target is in the underweight range (BMI under 18.5). Pick a target at or above BMI 18.5.')
  const base = { ok: false, errors, warnings, bmr: 0, tdee: 0, calories: 0, dailyDeficit: 0, weeklyKg: 0, weeks: 0, targetDate: today, proteinG: 0, proteinFromGoal: false, steps: ACTIVITY[plan.activity].steps, bmiTarget, floorApplied: false }
  if (errors.length) return base

  const pct = Math.min(MAX_WEEKLY_PCT, Math.max(MIN_WEEKLY_PCT, plan.weeklyPct))
  if (pct !== plan.weeklyPct) warnings.push(`Rate adjusted to ${pct}% of bodyweight per week, the range that is realistic to hold.`)
  const b = bmr(plan, currentKg), tdee = b * ACTIVITY[plan.activity].factor
  let deficit = (currentKg * pct / 100) * KCAL_PER_KG / 7
  deficit = Math.min(deficit, tdee * 0.3)                       // never more than 30% below maintenance
  let calories = tdee - deficit, floorApplied = false
  const floor = FLOOR_KCAL[plan.sex]
  if (calories < floor) { calories = floor; deficit = tdee - floor; floorApplied = true; warnings.push(`Calories are held at ${floor} a day, the lowest this plan will suggest. Progress will be slower than the rate you chose.`) }
  if (deficit <= 0) { return { ...base, errors: ['Your activity level and size leave no room for a safe deficit. Raise activity or talk to a professional.'] } }
  const weeklyKg = deficit * 7 / KCAL_PER_KG
  // 1.8 g/kg of current weight overshoots at a higher body weight (fat needs no protein): from BMI 30, use
  // 1.6 g/kg of the goal weight, or of the BMI-25 weight for the height if the goal is above that.
  const m2 = Math.pow(plan.heightCm / 100, 2)
  const proteinFromGoal = currentKg / m2 >= 30
  const proteinKg = proteinFromGoal ? Math.min(currentKg * 1.8, Math.max(plan.targetKg, 25 * m2) * 1.6) : currentKg * 1.8
  const weeks = Math.ceil((currentKg - plan.targetKg) / weeklyKg)
  return {
    ok: true, errors, warnings, bmr: Math.round(b), tdee: Math.round(tdee), calories: Math.round(calories / 10) * 10, dailyDeficit: Math.round(deficit),
    weeklyKg: +weeklyKg.toFixed(2), weeks, targetDate: addDays(today, weeks * 7), proteinG: Math.round(proteinKg / 5) * 5, proteinFromGoal,
    steps: ACTIVITY[plan.activity].steps, bmiTarget: +bmiTarget.toFixed(1), floorApplied,
  }
}

/** Mean weight of entries inside [from, to] (ISO dates), or null. */
const avg = (log: BodyEntry[], from: string, to: string) => {
  const xs = log.filter(e => e.date >= from && e.date <= to).map(e => e.kg)
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null
}
export const currentWeight = (log: BodyEntry[], fallback: number, today: string) => avg(log, addDays(today, -6), today) ?? log[0]?.kg ?? fallback

export interface CheckIn { tone: 'ok' | 'warn' | 'info'; title: string; body: string; actualKgPerWeek?: number }

/** Compares the recent 7-day average with the one two weeks earlier, so daily noise is ignored. */
/** slowIsNormal: for conditions such as PCOS, where weight often comes off slower and in steps. */
export function checkIn(plan: WeightPlan, nums: PlanNumbers, log: BodyEntry[], today: string, slowIsNormal = false): CheckIn {
  if (!nums.ok) return { tone: 'info', title: 'Plan needs a fix', body: nums.errors[0] }
  const now = avg(log, addDays(today, -6), today), then = avg(log, addDays(today, -20), addDays(today, -14))
  if (now === null || then === null || daysBetween(plan.startDate, today) < 14)
    return { tone: 'info', title: 'Keep logging', body: 'Weigh in a few mornings each week. After two weeks of entries you’ll get a check-in on your pace.' }
  const rate = (then - now) / 2                                   // kg per week over the two-week gap
  const planned = nums.weeklyKg
  const base = { actualKgPerWeek: +rate.toFixed(2) }
  // Eating less is only advised while 100 less stays at or above the floor.
  const less = nums.calories - 100 >= FLOOR_KCAL[plan.sex] ? 'trim about 100 calories a day or ' : ''
  if (rate > Math.max(planned * 1.5, then * 0.01)) return { ...base, tone: 'warn', title: 'Losing faster than planned', body: `You’re dropping about ${rate.toFixed(2)} kg a week. That’s quick enough to cost muscle and energy. Add 100–200 calories a day and keep protein high.` }
  if (rate < planned * 0.5 && slowIsNormal) return { ...base, tone: 'info', title: 'Slower than planned, and that’s common', body: `${rate <= 0 ? 'Weight hasn’t dropped over the last two weeks' : `You’re losing about ${rate.toFixed(2)} kg a week against ${planned} planned`}. For many people, especially with PCOS, weight comes off slower and in steps. Keep going for two more weeks and look at your waist and strength on Progress. If it’s still flat after a month, ${less}add a 20-minute walk on most days.` }
  if (rate < planned * 0.5) return { ...base, tone: 'warn', title: 'Slower than planned', body: rate <= 0 ? `Weight hasn’t dropped over the last two weeks. Check portions and weekend eating first. If that’s steady, ${less}add 2,000 steps.` : `You’re losing about ${rate.toFixed(2)} kg a week against ${planned} planned. ${less ? 'Trim about 100 calories a day or add' : 'Add'} 2,000 steps, then give it two weeks.` }
  return { ...base, tone: 'ok', title: 'On track', body: `About ${rate.toFixed(2)} kg a week, in line with your plan. Stay the course.` }
}
