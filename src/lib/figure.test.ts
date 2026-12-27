import { describe, expect, it } from 'vitest'
import type { Muscle } from '../types'
import { FRAMES, cropFor, fillLayout, outline, spot, tone, type Crop } from './figure'

// Record, so a muscle added to the app fails the type check here until the figure draws it.
const ALL = Object.keys({
  Chest: 0, Back: 0, Shoulders: 0, 'Side Delts': 0, 'Rear Delts': 0, Biceps: 0, Triceps: 0, Quads: 0, Hamstrings: 0,
  Glutes: 0, Calves: 0, Core: 0, Traps: 0, Forearms: 0, Adductors: 0, Abductors: 0,
} satisfies Record<Muscle, 0>) as Muscle[]
const LOWER: Muscle[] = ['Quads', 'Hamstrings', 'Glutes', 'Adductors', 'Abductors', 'Calves']
const CROPS = Object.keys(FRAMES) as Crop[]

function inside([x, y]: [number, number], poly: [number, number][]) {
  let hit = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j]
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) hit = !hit
  }
  return hit
}

/** The spot taken back from the box to the drawing's left half. */
function local(m: Muscle, crop: Crop): [number, number] {
  const at = spot(m, crop)!, { drawing, box: [bx, by, bw, bh] } = FRAMES[crop]
  const x = bx + at.x * bw
  return [at.view === 'back' ? drawing.mirror - x : x - drawing.shift, by + at.y * bh]
}

describe('spot', () => {
  it('has a view and a point inside the shape for every muscle', () => {
    for (const m of ALL) {
      const at = spot(m)!
      const shapes = FRAMES.whole.drawing.parts[at.view].filter(p => p.m.includes(m))
      expect(shapes.some(p => inside(local(m, 'whole'), outline(p.d))), m).toBe(true)
    }
  })

  it('stays inside the shape in every crop that shows the muscle', () => {
    for (const crop of CROPS) for (const m of ALL) {
      const at = spot(m, crop)
      if (!at) continue
      const shapes = FRAMES[crop].drawing.parts[at.view].filter(p => p.m.includes(m))
      expect(shapes.some(p => inside(local(m, crop), outline(p.d))), `${m} in ${crop}`).toBe(true)
    }
  })

  it('puts front muscles on the left half and back muscles on the right', () => {
    for (const m of ALL) {
      const at = spot(m)!
      expect(at.view === 'front' ? at.x < 0.5 : at.x > 0.5, m).toBe(true)
    }
  })

  it('shows every leg muscle on the big legs, and none of the upper body', () => {
    for (const m of LOWER) expect(spot(m, 'legs'), m).toBeDefined()
    expect(spot('Chest', 'legs')).toBeUndefined()
    expect(spot('Calves', 'upper')).toBeUndefined()
  })
})

describe('cropFor', () => {
  it('crops to the part a day works', () => {
    expect(cropFor(['Quads', 'Glutes'])).toBe('legs')
    expect(cropFor(['Chest', 'Triceps', 'Core'])).toBe('upper')
    expect(cropFor(['Chest', 'Quads'])).toBe('whole')
    expect(cropFor([])).toBe('whole')
  })
})

describe('fillLayout', () => {
  it('gives one band per set, stacked from the bottom over the whole muscle', () => {
    for (const m of ALL) {
      const { bands, box: [, by, , bh], y0, y1 } = fillLayout(m, 4)
      expect(bands).toHaveLength(4)
      expect(by + (bands[0].top + bands[0].height) * bh).toBeCloseTo(y1)
      expect(by + bands[3].top * bh).toBeCloseTo(y0)
      for (let i = 1; i < 4; i++) expect(bands[i].top + bands[i].height).toBeCloseTo(bands[i - 1].top)
    }
  })

  it('keeps the muscle inside its box', () => {
    for (const m of ALL) {
      const { box: [bx, by, bw, bh], shapes, crop } = fillLayout(m, 3)
      expect(shapes.length, m).toBeGreaterThan(0)
      for (const [x, y] of shapes.flatMap(outline)) {
        const px = x + FRAMES[crop].drawing.shift
        expect(px >= bx && px <= bx + bw && y >= by && y <= by + bh, m).toBe(true)
      }
    }
  })
})

describe('tone', () => {
  it('leaves a resting muscle alone, and marks a helper and a worked muscle apart', () => {
    expect(tone(0)).toBeUndefined()
    expect(tone(0.5)).toBe('color-mix(in srgb, var(--worked-2) 100%, var(--muscle))')
    expect(tone(1)).toBe('var(--worked)')
  })
})
