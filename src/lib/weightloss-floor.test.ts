import { describe, expect, it } from 'vitest'
import type { WeightPlan } from '../types'
import { ACTIVITY, checkIn, FLOOR_KCAL, planNumbers } from './weightloss'
import { addDays, KG_PER_LB } from './units'

const range = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step)

describe('the calorie floor', () => {
  it('holds for every plan the form allows', () => {
    // The form's limits: age 10 to 100, height 40 to 250 (cm, or inches), weight 20 to 500 (kg, or lb).
    const heights = [...range(40, 250, 10), ...range(40, 250, 5).map(h => h * 2.54)]
    const weights = [...range(20, 500, 8), ...range(20, 500, 20).map(w => w * KG_PER_LB), 30.1, 399.9]
    const below: string[] = []
    let offered = 0, held = 0
    for (const sex of ['female', 'male'] as const)
      for (const activity of Object.keys(ACTIVITY) as WeightPlan['activity'][])
        for (const weeklyPct of [0.25, 0.5, 0.75, 1])
          for (const age of [10, 17, 18, 25, 40, 60, 80, 100])
            for (const heightCm of heights)
              for (const kg of weights) {
                // The lowest target the plan accepts, which asks for the most.
                const targetKg = Math.min(kg - 0.1, 18.5 * (heightCm / 100) ** 2)
                const n = planNumbers({ sex, age, heightCm, activity, startKg: kg, targetKg, weeklyPct, startDate: '2026-01-01' }, kg, '2026-01-01')
                if (!n.ok) continue
                offered++
                if (n.floorApplied) held++
                if (!(n.calories >= FLOOR_KCAL[sex])) below.push(`${sex} ${age} ${heightCm} ${kg} ${activity} ${weeklyPct}: ${n.calories}`)
              }
    expect(below.slice(0, 5)).toEqual([])
    expect(offered).toBeGreaterThan(1000)
    expect(held).toBeGreaterThan(100)
  })

  it('does not advise eating less when the plan is already at the floor', () => {
    const plan: WeightPlan = { sex: 'female', age: 60, heightCm: 155, activity: 'low', startKg: 70, targetKg: 55, weeklyPct: 1, startDate: '2026-01-01' }
    const today = addDays(plan.startDate, 28)
    const nums = planNumbers(plan, 70, today)
    expect(nums.calories).toBe(FLOOR_KCAL.female)
    // The same weight for four weeks, so the check-in finds the pace slow.
    const log = range(0, 27, 1).map(i => ({ date: addDays(today, -i), kg: 70 }))
    for (const slowIsNormal of [false, true]) expect(checkIn(plan, nums, log, today, slowIsNormal).body).not.toMatch(/trim/i)
  })
})
