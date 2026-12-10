import { describe, expect, it } from 'vitest'
import { slotAt, slotsFor, SPLITS } from './plan'

describe('split choice', () => {
  it('auto, or no choice, keeps the split by days per week', () => {
    expect(slotsFor({ daysPerWeek: 4 })).toBe(SPLITS[4])
    expect(slotsFor({ daysPerWeek: 3, split: 'auto' }).map(d => d.name)).toEqual(['Push', 'Pull', 'Legs'])
  })
  it('a chosen split rotates on its own whatever the days per week', () => {
    expect(slotsFor({ daysPerWeek: 3, split: 'upper-lower' }).map(d => d.name)).toEqual(['Upper A', 'Lower A', 'Upper B', 'Lower B'])
    expect(slotsFor({ daysPerWeek: 4, split: 'ppl' }).map(d => d.name)).toEqual(['Push A', 'Pull A', 'Legs A', 'Push B', 'Pull B', 'Legs B'])
    expect(slotsFor({ daysPerWeek: 5, split: 'full-body' }).map(d => d.name)).toEqual(['Full Body A', 'Full Body B'])
    // three days of upper/lower: U L U, then L U L the next week
    expect([0, 1, 2, 3, 4, 5].map(i => slotAt({ daysPerWeek: 3, split: 'upper-lower' }, i).name))
      .toEqual(['Upper A', 'Lower A', 'Upper B', 'Lower B', 'Upper A', 'Lower A'])
  })
})
