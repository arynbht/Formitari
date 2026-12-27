import { describe, expect, it } from 'vitest'
import type { Muscle } from '../types'
import { FRAMES, closeUp, cropFor, fillLayout, fillLevel, outline, pins, spot, tone, viewOf, type Crop } from './figure'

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
    expect(cropFor(['Chest', 'Quads'])).toBe('full')
    expect(cropFor(['Quads', 'Core'])).toBe('legs')
    expect(cropFor([])).toBe('whole')
  })
})

describe('the detailed drawings', () => {
  // The inside-the-shape test above covers where these points are.
  it('has a spot for every upper muscle on the upper body, and every muscle on the whole one', () => {
    for (const m of ALL) {
      expect(spot(m, 'full'), m).toBeDefined()
      if (!LOWER.includes(m)) expect(spot(m, 'upper'), m).toBeDefined()
    }
  })

  it('draws a different shape for the parts of a muscle group', () => {
    const shapes = (m: Muscle) => FRAMES.upper.drawing.parts[viewOf(m)].filter(p => p.m.includes(m)).map(p => p.d)
    expect(shapes('Chest')).toHaveLength(2)
    expect(new Set([...shapes('Shoulders'), ...shapes('Side Delts'), ...shapes('Rear Delts')]).size).toBe(3)
    expect(shapes('Biceps')).toHaveLength(2)
    expect(shapes('Triceps')).toHaveLength(2)
  })
})

describe('pins', () => {
  const DAYS: [Crop, number, Muscle[]][] = [
    ['upper', 260, ['Chest', 'Back', 'Side Delts', 'Rear Delts', 'Biceps', 'Triceps', 'Chest', 'Back']],
    ['legs', 145, ['Quads', 'Hamstrings', 'Quads', 'Glutes', 'Hamstrings', 'Calves', 'Core']],
    ['full', 170, ['Quads', 'Chest', 'Back', 'Hamstrings', 'Shoulders', 'Biceps', 'Triceps', 'Core']],
  ]

  it('puts each number on its own muscle, apart from the others', () => {
    for (const [crop, width, muscles] of DAYS) {
      const { drawing, box: [bx, by, bw, bh] } = FRAMES[crop]
      const at = pins(muscles, crop, width, 28)!
      expect(at, crop).toHaveLength(muscles.length)
      at.forEach((p, i) => {
        const view = viewOf(muscles[i]), x = bx + p.x * bw
        const point: [number, number] = [view === 'back' ? drawing.mirror - x : x - drawing.shift, by + p.y * bh]
        expect(drawing.parts[view].some(s => s.m.includes(muscles[i]) && inside(point, outline(s.d))), `${muscles[i]} on ${crop}`).toBe(true)
        for (const q of at.slice(0, i)) expect(Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y) * (bh / bw)) * width).toBeGreaterThanOrEqual(27.99)
      })
    }
  })

  it('sits two lifts on one wide muscle side by side', () => {
    const [a, b] = pins(['Back', 'Back'], 'upper', 260, 28)!
    expect(Math.abs(a.y - b.y)).toBeLessThan(0.03)
    expect(a.x).toBeLessThan(b.x)
  })

  it('says so when a figure is too small for them', () => {
    expect(pins(['Biceps', 'Biceps', 'Biceps'], 'upper', 60, 28)).toBeUndefined()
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

  it('fills bit by bit for a timer, and a whole set lands on its own band', () => {
    for (const m of ALL) for (const sets of [1, 4]) {
      const layout = fillLayout(m, sets), { bands, box: [, by, , bh], y0, y1 } = layout
      expect(fillLevel(layout, 0)).toBe(y1)
      bands.forEach((band, i) => expect(fillLevel(layout, i + 1)).toBeCloseTo(by + band.top * bh))
      expect(fillLevel(layout, sets + 1)).toBeCloseTo(y0)
      const levels = Array.from({ length: 41 }, (_, i) => fillLevel(layout, (i * sets) / 40))
      for (let i = 1; i < levels.length; i++) expect(levels[i]).toBeLessThan(levels[i - 1])
    }
  })

  it('fills each upper muscle as one shape of the detailed upper body, and a leg muscle on the big legs', () => {
    for (const m of ALL) {
      const { crop, shapes } = fillLayout(m, 4)
      expect(crop, m).toBe(LOWER.includes(m) ? 'legs' : 'upper')
      if (!LOWER.includes(m)) expect(shapes, m).toHaveLength(1)
    }
  })

  it('gives every set a label row on a wide enough part of its muscle', () => {
    // The upper body only: the big legs' shapes are as they were.
    for (const m of ALL.filter(m => !LOWER.includes(m))) for (let sets = 1; sets <= 5; sets++) {
      // The workout's row is 52 px of a muscle drawn 300 px tall.
      const { rows, shapes, box: [, by, , bh], y0, y1 } = fillLayout(m, sets, 52 / 300)
      const px = 300 / (y1 - y0), polys = shapes.map(outline)
      expect(rows).toHaveLength(sets)
      rows.forEach((row, i) => {
        const y = by + (row.top + row.height / 2) * bh
        let wide = 0
        for (let x = 0; x < 320; x += 0.5) if (polys.some(poly => inside([x, y], poly))) wide += 0.5
        expect(row.height * bh * px, `${m} ${sets}`).toBeGreaterThanOrEqual(51.9)
        // "Set 1" is about 36 px; a done set's longer label carries its own ground.
        expect(wide * px, `${m}, set ${i + 1} of ${sets}`).toBeGreaterThanOrEqual(36)
      })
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

describe('closeUp', () => {
  it('draws the legs of a squat where design/look.html has them, with all five sets on them', () => {
    const { scale, x, top, height, rows } = closeUp('Quads', 5)
    expect(scale).toBeCloseTo(1.98, 1)
    expect(x).toBeCloseTo(64, 0)
    expect(top + height / 2).toBeCloseTo(232)
    expect(height).toBeCloseTo(265)
    expect(rows).toHaveLength(5)
  })

  it('gives every band room for a finger and a label on its own muscle', () => {
    const off: string[] = []
    for (const m of ALL) for (let sets = 1; sets <= 5; sets++) {
      const { rows, levels, x, scale, box: [bx] } = closeUp(m, sets)
      const { shapes, crop, y0, y1 } = fillLayout(m, 1), polys = shapes.map(outline)
      expect(rows.length, `${m} ${sets}`).toBeGreaterThanOrEqual(Math.min(sets, 2))
      expect(rows.length).toBeLessThanOrEqual(sets)
      expect(levels).toHaveLength(rows.length + 1)
      expect([levels[0], levels[rows.length]]).toEqual([y1, y0])
      rows.forEach((row, i) => {
        expect(row.height, `${m} ${sets}`).toBeGreaterThanOrEqual(47.9)
        const middle = y0 + (row.top + row.height / 2 - (232 - ((y1 - y0) * scale) / 2)) / scale
        // A done set's label, "✓ 135 × 8", is about 66 px wide.
        for (const side of [-32, 32]) {
          const at = bx + (x + row.x + side) / scale - FRAMES[crop].drawing.shift
          if (!polys.some(poly => inside([at, middle], poly))) off.push(`${m}, band ${i + 1} of ${rows.length}, ${side}`)
        }
      })
    }
    expect([...new Set(off)]).toEqual([])
  })

  it('gives a chest all five of its sets, and grows it no wider than that takes', () => {
    const { x0, x1 } = fillLayout('Chest', 1), { rows, scale, fade } = closeUp('Chest', 5)
    expect(rows).toHaveLength(5)
    expect((x1 - x0) * scale).toBeLessThanOrEqual(196.01)
    expect(fade.whole).toBe(false)
  })

  it('leaves a back and hamstrings whole, clear of the fade', () => {
    for (const m of ['Back', 'Hamstrings'] as const) expect(closeUp(m, 5).fade.whole, m).toBe(true)
  })
})

describe('tone', () => {
  it('leaves a resting muscle alone, and marks a helper and a worked muscle apart', () => {
    expect(tone(0)).toBeUndefined()
    expect(tone(0.5)).toBe('color-mix(in srgb, var(--worked-2) 100%, var(--muscle))')
    expect(tone(1)).toBe('var(--worked)')
  })
})
