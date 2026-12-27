import type { Muscle } from '../types'

/* The body every screen draws (design/look.html): a small whole body and a big pair of legs.
   Shapes are the left half as seen; the right half is the same shape through `right`. */

export type View = 'front' | 'back'
/** `thighs` and `shins` are the big legs cut down for a square picture. */
export type Crop = 'whole' | 'upper' | 'legs' | 'thighs' | 'shins'
export type Box = [x: number, y: number, width: number, height: number]
/** `over` lies on top of another muscle, so it is only drawn when it is worked itself. */
type Shape = { m: Muscle[]; d: string; over?: boolean }
type Drawing = {
  /** Skin drawn once, and skin drawn on each half. */
  mid: string[]; side: string[]
  left?: string; right: string
  /** Where a left-half x lands on the right half. */
  mirror: number
  shift: number
  parts: Record<View, Shape[]>
  cuts?: Record<View, string>
}

const on = (d: string, ...m: Muscle[]): Shape => ({ m, d })

const HEAD = 'M60,6.5 C65.2,6.5 69.5,11.6 69.5,18 C69.5,24.4 65.2,29.5 60,29.5 C54.8,29.5 50.5,24.4 50.5,18 C50.5,11.6 54.8,6.5 60,6.5 Z'
const NECK = 'M54,27 L66,27 L67,39 L53,39 Z'
const TORSO = 'M42,39 C50,36 70,36 78,39 C86,41 90,46 89,54 C88,68 84,84 80,97 C82,104 83,110 82,118 C74,124 46,124 38,118 C37,110 38,104 40,97 C36,84 32,68 31,54 C30,46 34,41 42,39 Z'
const ARM = 'M31,46 C25,48 22,56 22,66 C21,78 21,90 20,102 C19,112 18,122 19,128 C21,131 25,131 26,128 C27,118 28,108 30,98 C32,86 34,72 35,58 Z'
const LEG = 'M39,118 C36,134 37,152 40,168 C42,184 41,200 42,216 C42,224 42,230 43,234 L52,234 C52,226 52,214 53,200 C55,184 56,168 58,150 C59,138 60,128 60,122 Z'
const DELT = 'M42,40 C35,41 30,46 29,54 C32,56 36,55 39,52 C41,48 43,44 42,40 Z'
const FOREARM = 'M22,88 C21,96 20,106 20,116 C22,118 25,118 26,116 C27,108 29,98 31,88 C28,86 24,86 22,88 Z'

const PERSON: Drawing = {
  mid: [HEAD, NECK, TORSO], side: [ARM, LEG],
  right: 'translate(120) scale(-1 1)', mirror: 120, shift: 0,
  parts: {
    front: [
      on(DELT, 'Shoulders', 'Side Delts'),
      on('M54.5,30 C53,34 49,36.6 44,38.6 C48,40 52,40 54,39 Z', 'Traps'),
      on('M59,45 C53,43 46,44 43,48 C41,54 42,62 47,65 C52,67 57,66 59,64 Z', 'Chest'),
      on('M29,58 C26,64 25,72 26,80 C28,82 31,81 32,78 C33,71 34,64 33,58 Z', 'Biceps'),
      on(FOREARM, 'Forearms'),
      on('M53,69 C56,68 58,68 59,68 L59,106 C57,107 54,106 53,104 Z', 'Core'),
      on('M44,70 C47,72 50,74 51,78 L51,100 C48,98 45,94 43,88 C42,82 42,76 44,70 Z', 'Core'),
      on('M40,126 C38,140 39,156 42,170 C46,173 50,172 52,168 C52.2,156 52.4,142 52.7,129 C48.5,124.5 44.5,124 40,126 Z', 'Quads'),
      on('M54,129 C56,126.4 58.2,126.4 58.7,128 C58.7,138 57.7,150 54.2,165 C53.1,152 53.2,140 54,129 Z', 'Adductors'),
    ],
    back: [
      on('M59,40 C52,40 45,42 42,46 C40,56 42,70 47,84 C51,94 55,100 59,103 Z', 'Back'),
      on('M55,30 C56,31.5 57.5,32 59,32 L59,57 C54,50 48,44 42,40 C47,38 52,35 55,30 Z', 'Traps'),
      on(DELT, 'Rear Delts', 'Side Delts'),
      on('M27,58 C24,64 23,72 24,80 C26,82 29,81 30,78 C31,71 32,64 31,58 Z', 'Triceps'),
      on(FOREARM, 'Forearms'),
      on('M41,98 C44,97.5 48,99.5 50,103 C47.5,105.5 43.5,106.5 39.8,106.8 C39.5,103.5 40,100.5 41,98 Z', 'Abductors'),
      on('M41,110 C39,118 41,126 48,129 C54,130 58,127 59,121 C59,115 57,110 51,108 C46,107 43,108 41,110 Z', 'Glutes'),
      on('M40,132 C38,146 40,160 43,172 C47,174 51,173 53,169 C55,156 57,143 57,133 C51,129 45,129 40,132 Z', 'Hamstrings'),
      on('M42,186 C40,194 41,204 43,212 C46,214 49,213 50,210 C52,202 52,194 51,186 C48,183 45,183 42,186 Z', 'Calves'),
    ],
  },
}

const GLUTE = 'M26,62 C18,84 24,112 46,120 C66,126 90,122 96,108 C98,92 98,72 97,56 C86,44 70,40 56,42 C42,44 32,50 26,62 Z'

const LEGS: Drawing = {
  mid: [],
  side: ['M38,0 C34,24 22,48 20,84 C17,130 28,180 38,222 C41,240 36,258 34,284 C32,318 44,356 51,392 C52,404 48,416 42,428 C40,436 46,440 56,440 L72,440 C78,440 80,434 78,426 C74,414 72,404 73,392 C77,358 86,326 85,292 C84,268 79,254 81,234 C86,200 95,160 98,108 L99,0 Z'],
  left: 'translate(-1)', right: 'translate(201) scale(-1 1)', mirror: 201, shift: -1,
  parts: {
    front: [
      on('M24,92 C20,130 28,176 40,214 C46,214 49,206 49,196 C44,162 38,126 40,96 C36,86 27,84 24,92 Z', 'Quads'),
      on('M44,90 C41,126 46,164 53,200 C58,208 64,206 66,198 C70,164 72,126 66,96 C60,82 48,80 44,90 Z', 'Quads'),
      on('M74,128 C74,156 70,182 69,206 C71,220 80,220 82,206 C86,184 88,160 84,140 C81,128 75,122 74,128 Z', 'Quads'),
      on('M76,0 L98,0 L98,84 C88,70 78,40 76,0 Z', 'Core'),
      on('M42,2 L70,2 C72,32 78,56 88,78 C66,72 46,56 39,36 C40,24 41,12 42,2 Z', 'Core'),
      on('M78,98 C84,108 89,128 90,144 C94,132 96,118 96,106 C90,100 84,96 78,98 Z', 'Adductors'),
      on('M34,46 C28,56 25,68 26,80 C32,78 38,80 41,84 C42,70 40,56 34,46 Z'),
      on('M48,252 C46,284 52,326 58,360 C62,330 62,290 58,254 C55,248 50,247 48,252 Z'),
      on('M40,262 C36,290 40,322 48,346 C46,312 44,284 46,262 C44,256 41,256 40,262 Z'),
      on('M70,256 C68,290 66,324 68,350 C76,326 82,304 80,280 C79,264 73,250 70,256 Z'),
      on('M52,224 C52,216 70,216 70,226 C70,238 64,244 61,244 C57,244 52,236 52,224 Z'),
    ],
    back: [
      on('M60,2 L98,2 L98,46 C86,35 70,33 56,35 C58,24 59,12 60,2 Z', 'Back'),
      on('M42,2 L55,2 C55,14 53,28 50,37 C42,41 36,45 33,50 C35,34 40,18 42,2 Z', 'Back'),
      on(GLUTE, 'Glutes'),
      { ...on('M27,66 C29,54 38,46 52,43 C44,52 38,62 33,80 C28,78 26,73 27,66 Z', 'Abductors'), over: true },
      on('M28,126 C26,156 32,190 42,222 C46,232 51,228 52,218 C54,186 56,156 54,132 C46,126 34,120 28,126 Z', 'Hamstrings'),
      on('M58,132 C60,160 58,190 60,220 C62,232 74,232 77,220 C82,190 90,160 94,126 C84,130 70,132 58,132 Z', 'Hamstrings'),
      on('M36,256 C32,282 36,312 46,330 C54,334 58,328 58,316 C59,292 58,268 54,250 C48,242 39,244 36,256 Z', 'Calves'),
      on('M62,250 C62,276 61,304 62,326 C64,340 72,340 76,326 C84,304 86,282 82,260 C78,244 66,240 62,250 Z', 'Calves'),
      on('M48,342 C52,358 55,376 58,394 L66,394 C67,376 70,360 74,346 C66,350 56,348 48,342 Z'),
    ],
  },
  cuts: {
    front: 'M55,104 C53,136 56,168 59,192 M31,110 C31,140 36,168 43,192 M79,146 C80,166 78,186 76,204',
    back: 'M40,140 C39,166 42,190 46,212 M74,142 C73,168 70,192 68,214 M45,262 C42,284 44,304 49,318 M71,262 C72,284 71,304 69,320 M50,56 C62,72 78,92 92,104',
  },
}

export const FRAMES: Record<Crop, { drawing: Drawing; box: Box }> = {
  whole: { drawing: PERSON, box: [14, 4, 92, 232] },
  upper: { drawing: PERSON, box: [14, 4, 92, 124] },
  legs: { drawing: LEGS, box: [0, 0, 200, 442] },
  thighs: { drawing: LEGS, box: [0, 20, 200, 220] },
  shins: { drawing: LEGS, box: [0, 200, 200, 220] },
}

const BACK_VIEW: Muscle[] = ['Back', 'Traps', 'Rear Delts', 'Triceps', 'Glutes', 'Abductors', 'Hamstrings', 'Calves']
const LOWER: Muscle[] = ['Quads', 'Hamstrings', 'Glutes', 'Adductors', 'Abductors', 'Calves']

export const viewOf = (m: Muscle): View => (BACK_VIEW.includes(m) ? 'back' : 'front')

/** The part of the body that shows everything a day works. */
export function cropFor(muscles: Muscle[]): 'whole' | 'upper' | 'legs' {
  const low = muscles.filter(m => LOWER.includes(m)).length
  if (low === 0) return muscles.length ? 'upper' : 'whole'
  return low === muscles.length ? 'legs' : 'whole'
}

/** Where a line to each muscle starts, on the left half of each drawing. */
const SPOTS: Record<'person' | 'legs', Partial<Record<Muscle, [number, number]>>> = {
  person: {
    Chest: [51, 55], Back: [50, 74], Shoulders: [36, 48], 'Side Delts': [33, 51], 'Rear Delts': [36, 48],
    Biceps: [29.5, 69], Triceps: [27.5, 69], Forearms: [24, 101], Core: [56, 86], Traps: [54, 40],
    Quads: [46, 145], Adductors: [56, 140], Abductors: [44, 102], Glutes: [49, 119], Hamstrings: [48, 150], Calves: [46, 198],
  },
  legs: { Quads: [56, 140], Adductors: [89, 114], Abductors: [32, 66], Glutes: [56, 85], Hamstrings: [75, 175], Calves: [46, 290] },
}

/** The view that shows a muscle, and where on it, as fractions of the figure's box. The point holds
    for the split figure (front on the left, back on the right) and for that view alone. Nothing when
    the crop leaves the muscle out. */
export function spot(m: Muscle, crop: Crop = 'whole'): { view: View; x: number; y: number } | undefined {
  const { drawing, box: [bx, by, bw, bh] } = FRAMES[crop]
  const at = SPOTS[drawing === LEGS ? 'legs' : 'person'][m]
  if (!at) return undefined
  const view = viewOf(m)
  const x = ((view === 'back' ? drawing.mirror - at[0] : at[0] + drawing.shift) - bx) / bw, y = (at[1] - by) / bh
  return y >= 0 && y <= 1 ? { view, x, y } : undefined
}

/** A muscle as one outline where its heads would leave gaps in the filling. */
const WHOLE: Partial<Record<Muscle, string>> = {
  Quads: 'M24,94 C27,84 37,82 43,90 C48,80 60,82 66,96 C70,112 72,122 75,124 C82,126 87,142 85,164 C86,184 85,196 82,206 C80,221 72,222 67,216 C63,219 57,219 52,214 C49,218 45,218 40,214 C28,176 20,130 24,94 Z',
  Glutes: GLUTE,
  Hamstrings: 'M28,126 C40,131 70,134 94,126 C90,160 82,190 77,220 C74,232 62,232 60,221 C58,215 54,215 52,220 C51,228 46,232 42,222 C32,190 26,156 28,126 Z',
  Calves: 'M36,256 C39,244 48,242 55,249 C61,241 78,242 82,260 C86,282 84,304 76,326 C72,340 64,340 61,328 C59,332 54,334 46,330 C36,312 32,282 36,256 Z',
}

/** Points along a path of absolute M, L, C and Z, close enough to measure it. */
export function outline(d: string): [number, number][] {
  const out: [number, number][] = []
  for (const [, command, rest] of d.matchAll(/([MLC])([^MLCZ]*)/g)) {
    const n = (rest.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)
    if (command !== 'C') { for (let i = 0; i < n.length; i += 2) out.push([n[i], n[i + 1]]); continue }
    for (let i = 0; i < n.length; i += 6) {
      const [x0, y0] = out[out.length - 1]
      for (let k = 1; k <= 12; k++) {
        const t = k / 12, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t
        out.push([a * x0 + b * n[i] + c * n[i + 2] + e * n[i + 4], a * y0 + b * n[i + 1] + c * n[i + 3] + e * n[i + 5]])
      }
    }
  }
  return out
}

/** One muscle close up, to fill from the bottom. `bands` run from the bottom, one per set, each as
    fractions of the figure's box, so a screen can lay its labels over them. */
export function fillLayout(muscle: Muscle, sets: number) {
  const view = viewOf(muscle), crop: Crop = LOWER.includes(muscle) ? 'legs' : 'whole'
  const { drawing } = FRAMES[crop]
  const whole = drawing === LEGS ? WHOLE[muscle] : undefined
  const shapes = whole ? [whole] : drawing.parts[view].filter(p => p.m.includes(muscle)).map(p => p.d)
  const points = shapes.flatMap(outline)
  const xs = points.map(p => p[0]), ys = points.map(p => p[1])
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  const height = y1 - y0, width = Math.max((x1 - x0) * 1.6, height * 0.6), top = y0 - height * 0.2, tall = height * 1.4
  const box: Box = [(x0 + x1) / 2 + drawing.shift - width / 2, top, width, tall]
  const bands = Array.from({ length: sets }, (_, i) => ({ top: (y1 - ((i + 1) * height) / sets - top) / tall, height: height / sets / tall }))
  return { view, crop, box, shapes, x0, x1, y0, y1, bands }
}

/** The colour of a muscle worked this much (0 to 1): half is a muscle that helps, 1 is the one the
    work is for. Nothing for a muscle with nothing to do. */
export function tone(v: number): string | undefined {
  if (v <= 0) return undefined
  if (v >= 1) return 'var(--worked)'
  return v <= 0.5
    ? `color-mix(in srgb, var(--worked-2) ${Math.round(35 + v * 130)}%, var(--muscle))`
    : `color-mix(in srgb, var(--worked) ${Math.round((v - 0.5) * 200)}%, var(--worked-2))`
}
