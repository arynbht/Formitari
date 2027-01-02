import type { Muscle } from '../types'

/* The body every screen draws: a small whole body for small sizes, and in detail (design/body.mjs) the upper body,
   a big pair of legs and the two together. Shapes are the left half as seen; the right half is the same shape
   through `right`. */

export type View = 'front' | 'back'
/** `thighs` and `shins` are the big legs cut down for a square picture. */
export type Crop = 'whole' | 'upper' | 'full' | 'legs' | 'thighs' | 'shins'
export type Box = [x: number, y: number, width: number, height: number]
/** `over` lies on top of another muscle, so it is only drawn when it is worked itself. */
type Shape = { m: Muscle[]; d: string; over?: boolean }
type Drawing = {
  /** Skin drawn once, and skin drawn on each half. */
  mid: string[]; side: string[]
  /** The big legs' skin, placed under another drawing and cut off above `from`. */
  under?: { at: string; d: string[]; from: number }
  left?: string; right: string
  /** Where a left-half x lands on the right half. */
  mirror: number
  shift: number
  parts: Record<View, Shape[]>
  cuts?: Record<View, string>
  /** Where a line or a number for each muscle starts, on the left half. */
  spots: Partial<Record<Muscle, [number, number]>>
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
  spots: {
    Chest: [51, 55], Back: [50, 74], Shoulders: [36, 48], 'Side Delts': [33, 51], 'Rear Delts': [36, 48],
    Biceps: [29.5, 69], Triceps: [27.5, 69], Forearms: [24, 101], Core: [56, 86], Traps: [54, 40],
    Quads: [46, 145], Adductors: [56, 140], Abductors: [44, 102], Glutes: [49, 119], Hamstrings: [48, 150], Calves: [46, 198],
  },
}

const MID = ['M150,4 C163,4 172.5,16 172.5,33 C172.5,42 169,51 163,58 C159,63 155,66 150,66 C145,66 141,63 137,58 C131,51 127.5,42 127.5,33 C127.5,16 137,4 150,4 Z']
const SIDE = [
  'M150,54 L135,54 C136,68 134,77 124,82 C112,87 101,87 91,92 C85,104 86,120 89,134 C91,152 97,176 100,196 C102,212 100,228 96,246 C93,262 92,282 92,312 L150,312 Z',
  'M96,89 C79,85 64,95 60,114 C58,129 60,142 57,158 C54,176 54,190 49,205 C43,221 39,240 38,262 C38,276 36,294 34,312 L51,312 C56,292 64,272 72,252 C80,234 84,217 86,200 C90,182 94,162 93,146 C95,126 101,106 96,89 Z',
]
const BIG_FOREARM = [
  on('M57,200 C50,209 45,223 43,239 C42,251 42,261 43,270 C49,259 55,241 60,225 C64,213 63,204 57,200 Z', 'Forearms'),
  on('M73,205 C70,217 64,233 58,247 C54,257 50,267 48,276 C53,275 58,269 62,261 C70,246 77,228 79,213 C79,206 76,202 73,205 Z', 'Forearms'),
]
const SIDE_DELT = 'M93,91 C79,89 67,98 63.500,114 C62,126 64,136 69,144 C75,141 79,136 81,130 C79,115 83,101 93,91 Z'

const UPPER: Drawing = {
  mid: MID, side: SIDE,
  right: 'translate(300) scale(-1 1)', mirror: 300, shift: 0,
  parts: {
    front: [
      on('M137.500,66 C136,76 128,82 113,87.500 C122,90 134,91.500 144,94 C143,84 141,74 137.500,66 Z', 'Traps'),
      on('M147,99 C134,94 118,92.500 104,95 C100,101 97.500,108 96,115 C112,111 132,112.500 147,118 Z', 'Chest'),
      on('M147,121 C131,115 111,114 95.500,118.500 C92,128 94,139 102,146 C115,154 136,152 147,143 Z', 'Chest'),
      on(SIDE_DELT, 'Side Delts'),
      on('M100,95 C91,96 84.500,106 83.500,118 C83,127 84.500,134 88,138 C91,128 94,117 97,107 C99,102 101,97.500 100,95 Z', 'Shoulders'),
      on('M85,140 C79,147 75,159 72,173 C70,184 69.500,192 71.500,197 C76,200 80.500,196 82.500,189 C87,175 90,158 89,145 C88.500,140 87,138.500 85,140 Z', 'Biceps'),
      on('M71.500,149 C66,156 62,168 60,181 C59.500,190 61.500,195.500 66,196.500 C67.500,186 70,172 74,160 C76,153 75.500,148.500 71.500,149 Z', 'Biceps'),
      ...BIG_FOREARM,
      on('M147,150 C140,154.500 134,156 128.500,156 C127.500,161 127.500,166 128.500,171 C135,172.500 141,172.500 147,171 Z', 'Core'),
      on('M147,174 C141,175.500 135,175.500 128.500,174 C127.500,181 127.500,188 128.500,194 C135,196 141,196 147,195 Z', 'Core'),
      on('M147,198 C141,199 135,199 128.500,197 C127.500,204 127.500,212 129,219 C135,221 141,221 147,220 Z', 'Core'),
      on('M147,223 C141,224 135,224 129,222 C129.500,240 135,262 147,280 Z', 'Core'),
      on('M124.500,170 C118,171 112,174 106,180 C106,194 108,208 107,222 C105,232 103,240 102,248 C112,256 122,262 131,266 C126,246 123.500,206 124.500,170 Z', 'Core'),
      on('M96,148 C97,153 98,158 100,162 C106,161 112,158 117,153 C109,153 102,151 96,148 Z'),
      on('M101,166 C102,171 103,174 104.500,177 C110,173 116,169 122,167 C122,163 122,160 121,157 C115,162 108,165 101,166 Z'),
    ],
    back: [
      on('M147,66 C144,61.500 141.500,59.500 139.500,61 C138,75 127,84.500 108,90.500 C118,96 127,103 133,113 C139,126 143,146 147,170 Z', 'Traps'),
      on(SIDE_DELT, 'Side Delts'),
      on('M99,92 C90,97 84,107 83,119 C83.500,125 85,129 87,131 C94,124 103,115 111,105 C108,99 104,94.500 99,92 Z', 'Rear Delts'),
      on('M114,106 C106,117 97,126 90,133 C91,139 95,143 101,144 C113,142 124,135 131,126 C127,117 121,110 114,106 Z', 'Back'),
      on('M134,130 C126,140 114,146.500 100,148 C96,148 93,146.500 91.500,144 C93,164 99,188 105,207 C111,221 121,231 133,238 C134,215 139,192 145.500,175 C142,160 138.500,145 134,130 Z', 'Back'),
      on('M147,180 C141.500,196 137.500,218 136.500,241 C136,256 139,267 147,274 Z', 'Back'),
      on('M106,215 C105,227 102,240 99,250 C107,255 119,253 130,246 C121,238 112,229 106,215 Z'),
      on('M147,283 C132,266 108,262 97,276 C94,288 93.500,300 93.500,312 L147,312 Z', 'Glutes'),
      on('M85.500,135 C80,146 76,161 73,178 C72,188 75,193.500 79,191 C86,178 90.500,162 91,148 C90,141 88,136 85.500,135 Z', 'Triceps'),
      on('M71,148 C64,155 60.500,167 59,180 C59,189 62.500,193 67,189.500 C69,177 72.500,163 77,151 C76.500,147.500 74,146 71,148 Z', 'Triceps'),
      on('M66,194 C69,196.500 74,197 79,195 C76,200 72,203 67,204 C64,201 64,197 66,194 Z'),
      ...BIG_FOREARM,
    ],
  },
  cuts: {
    front: 'M141,104 C128,101 115,101 104,105 M141,127 C128,125 114,125 101,128 M139,136 C127,137 115,137 104,135 M74,101 C70,110 69,122 71,133 M93,104 C89,112 87,121 87,129 M83,150 C79,162 77,175 76,188 M69,158 C66,168 65,179 64,188 M115,182 C114,202 116,224 119,244',
    back: 'M143,142 C140,126 135,112 127,101 M142,104 C139,97 135,92 130,88 M74,101 C70,110 69,122 71,133 M102,100 C96,106 91,113 89,120 M121,117 C114,125 106,132 98,137 M131,146 C122,160 112,166 100,168 M137,166 C130,186 122,198 108,204 M84,147 C81,159 78,172 77,183 M69,157 C66,167 64,177 63,185 M143,200 C141,216 141,234 142,252',
  },
  spots: {
    Chest: [121, 131], Shoulders: [90, 113], 'Side Delts': [70, 116], Biceps: [78, 170], 'Rear Delts': [95, 113],
    Back: [121, 184], Triceps: [81, 165], Core: [138, 184], Forearms: [52, 235], Traps: [134, 92],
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
  spots: { Core: [66, 52], Quads: [56, 140], Adductors: [89, 114], Abductors: [32, 66], Glutes: [56, 85], Hamstrings: [75, 175], Calves: [46, 290] },
}

/* The whole body in detail: the upper body over the big legs, which sit under it through LEG_AT. */
const LEG_AT = { x: 64.43, y: 242, width: 0.86, height: 0.67 }
const legX = (x: number) => Math.round((x * LEG_AT.width + LEG_AT.x) * 100) / 100
const legY = (y: number) => Math.round((y * LEG_AT.height + LEG_AT.y) * 100) / 100
/** A leg path in the whole body's coordinates. */
const legPath = (d: string) => {
  let i = 0
  return d.replace(/-?\d+(?:\.\d+)?/g, n => String((i++ % 2 ? legY : legX)(Number(n))))
}
/** The legs have their own lower belly and back, which the upper body already draws. */
const legParts = (view: View) => LEGS.parts[view].filter(p => !p.m.includes('Core') && !p.m.includes('Back')).map(p => ({ ...p, d: legPath(p.d) }))

const FULL: Drawing = {
  ...UPPER,
  side: [
    'M150,54 L135,54 C136,68 134,77 124,82 C112,87 101,87 91,92 C85,104 86,120 89,134 C91,152 97,176 100,196 C102,212 100,226 97,238 C93,254 85.500,264 83.300,283 L150,283 Z',
    'M96,89 C79,85 64,95 60,114 C58,129 60,142 57,158 C54,176 54,190 49,205 C43,221 39,240 38,262 C38,276 35,286 33,298 C31,311 32,325 37,333 C41,338 46,334 48,324 C50,312 53,300 57,289 C61,278 67,265 72,252 C80,234 84,217 86,200 C90,182 94,162 93,146 C95,126 101,106 96,89 Z',
  ],
  under: { at: `translate(${LEG_AT.x} ${LEG_AT.y}) scale(${LEG_AT.width} ${LEG_AT.height})`, d: LEGS.side, from: 58 },
  parts: {
    front: [...UPPER.parts.front, ...legParts('front')],
    back: [...UPPER.parts.back.filter(p => !p.m.includes('Glutes')), ...legParts('back')],
  },
  cuts: { front: `${UPPER.cuts!.front} ${legPath(LEGS.cuts!.front)}`, back: `${UPPER.cuts!.back} ${legPath(LEGS.cuts!.back)}` },
  // The upper body's spots, and the legs' for all but the core, which the upper body draws.
  spots: { ...Object.fromEntries(Object.entries(LEGS.spots).map(([m, [x, y]]) => [m, [legX(x), legY(y)]])), ...UPPER.spots },
}

export const FRAMES: Record<Crop, { drawing: Drawing; box: Box }> = {
  whole: { drawing: PERSON, box: [14, 4, 92, 232] },
  upper: { drawing: UPPER, box: [22, 0, 256, 306] },
  full: { drawing: FULL, box: [22, 0, 256, 542] },
  legs: { drawing: LEGS, box: [0, 0, 200, 442] },
  thighs: { drawing: LEGS, box: [0, 20, 200, 220] },
  shins: { drawing: LEGS, box: [0, 200, 200, 220] },
}

const BACK_VIEW: Muscle[] = ['Back', 'Traps', 'Rear Delts', 'Triceps', 'Glutes', 'Abductors', 'Hamstrings', 'Calves']
const LOWER: Muscle[] = ['Quads', 'Hamstrings', 'Glutes', 'Adductors', 'Abductors', 'Calves']

export const viewOf = (m: Muscle): View => (BACK_VIEW.includes(m) ? 'back' : 'front')

/** The part of the body that shows everything a day works. A leg day's core work shows on the legs' own drawing. */
export function cropFor(muscles: Muscle[]): 'whole' | 'upper' | 'legs' | 'full' {
  if (!muscles.length) return 'whole'
  if (!muscles.some(m => LOWER.includes(m))) return 'upper'
  return muscles.every(m => LOWER.includes(m) || m === 'Core') ? 'legs' : 'full'
}

/** A left-half point as fractions of a crop's box. */
function inBox(crop: Crop, view: View, x: number, y: number) {
  const { drawing, box: [bx, by, bw, bh] } = FRAMES[crop]
  return { x: ((view === 'back' ? drawing.mirror - x : x + drawing.shift) - bx) / bw, y: (y - by) / bh }
}

/** The view that shows a muscle, and where on it, as fractions of the figure's box. The point holds
    for the split figure (front on the left, back on the right) and for that view alone. Nothing when
    the crop leaves the muscle out. */
export function spot(m: Muscle, crop: Crop = 'whole'): { view: View; x: number; y: number } | undefined {
  const at = FRAMES[crop].drawing.spots[m]
  if (!at) return undefined
  const view = viewOf(m)
  const { x, y } = inBox(crop, view, ...at)
  return y >= 0 && y <= 1 ? { view, x, y } : undefined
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

/** The stretches of a shape that the line at `y` crosses, left to right. */
function across(poly: [number, number][], y: number): [number, number][] {
  const xs: number[] = []
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j]
    if (ay > y !== by > y) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax))
  }
  xs.sort((a, b) => a - b)
  return Array.from({ length: xs.length >> 1 }, (_, i) => [xs[2 * i], xs[2 * i + 1]])
}
const covers = (poly: [number, number][], x: number, y: number) => across(poly, y).some(([a, b]) => x > a && x < b)

type Candidate = { view: View; x: number; y: number }
const CANDIDATES = new Map<string, Candidate[]>()

/** Every point of a muscle a number may sit on, on either view that draws it. It doesn't depend on the figure's size,
    so each muscle is worked out once. */
function candidates(m: Muscle, crop: Crop) {
  const key = `${crop} ${m}`
  let points = CANDIDATES.get(key)
  if (points) return points
  points = []
  for (const view of ['front', 'back'] as const) {
    const shapes = FRAMES[crop].drawing.parts[view].map(p => ({ own: p.m.includes(m), seen: p.m.length > 0, poly: outline(p.d) }))
    for (const [k, s] of shapes.entries()) {
      if (!s.own) continue
      const xs = s.poly.map(p => p[0]), ys = s.poly.map(p => p[1])
      for (let y = Math.min(...ys); y <= Math.max(...ys); y += 2) for (let x = Math.min(...xs); x <= Math.max(...xs); x += 2) {
        if (!covers(s.poly, x - 1, y) || !covers(s.poly, x + 1, y)) continue
        // Not where another muscle is drawn over this one.
        if (!shapes.slice(k + 1).some(o => o.seen && !o.own && covers(o.poly, x, y))) points.push({ view, x, y })
      }
    }
  }
  CANDIDATES.set(key, points)
  return points
}

/** Where the numbers of these lifts sit on a figure `width` pixels wide: one for each, on its own muscle, `apart`
    pixels or more from each other across or down, and side by side where two lifts share a muscle that is wide
    enough. A number with no room on the muscle's usual view takes the other one, when that draws it too. As
    fractions of the figure's box; nothing when they don't all fit at this size. */
export function pins(muscles: Muscle[], crop: Crop, width: number, apart: number): { x: number; y: number }[] | undefined {
  const { drawing, box: [, , bw, bh] } = FRAMES[crop]
  const scale = width / bw
  // The smallest muscles have the least room, so they choose first.
  const order = muscles.map((m, i) => ({ m, i, points: candidates(m, crop) })).sort((a, b) => a.points.length - b.points.length)
  // A number left without room goes to the front of the queue, and they all choose again. When that isn't enough,
  // they pack towards a corner of their muscles.
  for (const corner of [undefined, [-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let again = 0; again <= muscles.length; again++) {
    const out: { x: number; y: number }[] = []
    const left = order.find(({ m, i, points }) => {
      const at = drawing.spots[m]
      if (!at) return true
      const share = muscles.filter(o => o === m).length, nth = muscles.slice(0, i).filter(o => o === m).length
      // The first is the leftmost on screen; the back view is mirrored.
      const aim = ((nth - (share - 1) / 2) * apart) / scale
      let best: { x: number; y: number } | undefined, near = Infinity
      for (const { view, x, y } of points) {
        // Any point of the usual view comes before the other view.
        const far = (corner ? corner[0] * x + 3 * corner[1] * y : Math.abs(x - at[0] - (view === 'back' ? -aim : aim)) + 3 * Math.abs(y - at[1]))
          + (view === viewOf(m) ? 0 : 10000)
        if (far >= near) continue
        const p = inBox(crop, view, x, y)
        if (out.every(o => !o || Math.max(Math.abs(p.x - o.x) * bw, Math.abs(p.y - o.y) * bh) * scale >= apart)) { best = p; near = far }
      }
      if (!best) return true
      out[i] = best
      return false
    })
    if (!left) return out
    order.splice(order.indexOf(left), 1)
    order.unshift(left)
  }
  return undefined
}

/** A muscle as one outline where its heads would leave gaps in the filling. Triceps, forearms and core join the
    outer edges of their own parts; the traps join their two halves across the spine, where one half is too thin. */
const WHOLE: Partial<Record<Muscle, string>> = {
  Traps: 'M147,66 C144,61.500 141.500,59.500 139.500,61 C138,75 127,84.500 108,90.500 C118,96 127,103 133,113 C139,126 143,146 147,170 L153,170 C157,146 161,126 167,113 C173,103 182,96 192,90.500 C173,84.500 162,75 160.500,61 C158.500,59.500 156,61.500 153,66 Z',
  // The whole cap of the shoulder: its front alone is a sliver that reads as nothing.
  Shoulders: 'M93,91 C79,89 67,98 63.500,114 C62,126 64,136 69,144 C76,141 82,137 88,138 C91,128 94,117 97,107 C99,102 101,97.500 100,95 C98,92 96,91 93,91 Z',
  Chest: 'M147,99C134,94 118,92.500 104,95 C98,104 92,118 93,130 C94,138 97,142 102,146 C115,154 136,152 147,143 Z',
  Back: 'M114,106 C121,110 128,118 134,129 C138.500,145 142,160 145.500,175 C139,192 134,215 133,238 C121,231 111,221 105,207 C98,188 92,160 90,134 C97,126 106,117 114,106 Z',
  Biceps: 'M85,140 C80,142 76,147 72,149 C66,156 62,168 60,181 C59.500,190 61.500,195.500 66,196.500 C73,200 80.500,196 82.500,189 C87,175 90,158 89,145 C88.500,140 87,138.500 85,140 Z',
  Triceps: 'M85.500,135 C88,136 90,141 91,148 C90.500,162 86,178 79,191 C75,193.500 71,192 67,189.500 C62.500,193 59,189 59,180 C60.500,167 64,155 71,148 C74,146 76.500,147.500 77,151 Z',
  Forearms: 'M57,200 C63,204 64,213 60,225 L73,205 C76,202 79,206 79,213 C77,228 70,246 62,261 C58,269 53,275 48,276 L43,270 C42,261 42,251 43,239 C45,223 50,209 57,200 Z',
  Core: 'M147,150 C140,154.500 134,156 128.500,156 C127.500,161 127.500,166 128.500,171 L124.500,170 C118,171 112,174 106,180 C106,194 108,208 107,222 C105,232 103,240 102,248 C112,256 122,262 131,266 L147,280 Z',
  Quads: 'M24,94 C27,84 37,82 43,90 C48,80 60,82 66,96 C70,112 72,122 75,124 C82,126 87,142 85,164 C86,184 85,196 82,206 C80,221 72,222 67,216 C63,219 57,219 52,214 C49,218 45,218 40,214 C28,176 20,130 24,94 Z',
  Glutes: GLUTE,
  Hamstrings: 'M28,126 C40,131 70,134 94,126 C90,160 82,190 77,220 C74,232 62,232 60,221 C58,215 54,215 52,220 C51,228 46,232 42,222 C32,190 26,156 28,126 Z',
  Calves: 'M36,256 C39,244 48,242 55,249 C61,241 78,242 82,260 C86,282 84,304 76,326 C72,340 64,340 61,328 C59,332 54,334 46,330 C36,312 32,282 36,256 Z',
}

/** A set's label sits where the muscle is at least this share of its widest. */
const ROOM = 0.5

/** One muscle close up, to fill from the bottom. `bands` run from the bottom, one per set, each as fractions of the
    figure's box, and cover the whole muscle: their top edges are the levels of the filling. `rows` are where the
    sets' labels go: equal parts of the muscle where it is wide enough, `x` its middle there. A row is at least
    `least` of the muscle's height, which widens that part when there are many sets. */
export function fillLayout(muscle: Muscle, sets: number, least = 0) {
  const view = viewOf(muscle), crop: Crop = LOWER.includes(muscle) ? 'legs' : 'upper'
  const { drawing } = FRAMES[crop]
  const whole = WHOLE[muscle]
  const shapes = whole ? [whole] : drawing.parts[view].filter(p => p.m.includes(muscle)).map(p => p.d)
  const polys = shapes.map(outline)
  const points = polys.flat()
  const xs = points.map(p => p[0]), ys = points.map(p => p[1])
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  const height = y1 - y0, width = Math.max((x1 - x0) * 1.6, height * 0.6), top = y0 - height * 0.1, tall = height * 1.2
  const box: Box = [(x0 + x1) / 2 + drawing.shift - width / 2, top, width, tall]

  const widest = (y: number) => polys.flatMap(p => across(p, y)).reduce((best, run) => (run[1] - run[0] > best[1] - best[0] ? run : best), [0, 0])
  const lines = Array.from({ length: 100 }, (_, i) => y0 + ((i + 0.5) * height) / 100).map(y => ({ y, run: widest(y) }))
  const most = Math.max(...lines.map(l => l.run[1] - l.run[0]))
  const roomy = lines.filter(l => l.run[1] - l.run[0] >= ROOM * most)
  let high = roomy[0].y, low = roomy[roomy.length - 1].y
  const need = Math.min(height, sets * least * height)
  if (low - high < need) {
    // The stretch that tall whose narrowest label row is widest.
    const narrowest = (from: number) => Math.min(...Array.from({ length: sets }, (_, i) => widest(from + ((i + 0.5) * need) / sets)).map(([a, b]) => b - a))
    high = Array.from({ length: 41 }, (_, i) => y0 + (i * (height - need)) / 40).reduce((best, from) => (narrowest(from) > narrowest(best) ? from : best))
    low = high + need
  }
  const step = (low - high) / sets
  const rows = Array.from({ length: sets }, (_, i) => {
    const from = low - (i + 1) * step
    // Across all the muscle at that height, so a label sits between two lobes rather than on one.
    const runs = polys.flatMap(p => across(p, from + step / 2))
    const middle = (Math.min(...runs.map(r => r[0])) + Math.max(...runs.map(r => r[1]))) / 2
    return { top: (from - top) / tall, height: step / tall, x: (middle + drawing.shift - box[0]) / width }
  })
  const level = (i: number) => (i === 0 ? y1 : i === sets ? y0 : low - i * step)
  const bands = Array.from({ length: sets }, (_, i) => ({ top: (level(i + 1) - top) / tall, height: (level(i) - level(i + 1)) / tall }))
  return { view, crop, box, shapes, x0, x1, y0, y1, bands, rows }
}

/** How high the colour stands, in the drawing's units, with `done` sets filled. A timer fills part of a set. */
export function fillLevel({ y1, bands, box: [, by, , bh] }: Pick<ReturnType<typeof fillLayout>, 'y1' | 'bands' | 'box'>, done: number): number {
  if (done <= 0) return y1
  const band = bands[Math.min(Math.ceil(done), bands.length) - 1]
  return by + (band.top + Math.max(0, Math.ceil(done) - done) * band.height) * bh
}

/** The column the workout draws its muscle in, in screen pixels: where the muscle's middle sits, the least a
    set's band is tall (a finger's target), the width a label needs, the width a muscle shows whole at, how far a
    band may reach past a muscle's end with its label still on it, and how wide a short muscle may grow for its sets. */
const COLUMN = { width: 170, height: 700, middle: 232, band: 48, label: 76, fits: 170, over: 17, widest: 196 }

/** The muscle in hand as the workout shows it, with the body around it. `box` is the part of the drawing to show,
    `x` where the muscle's middle sits across the column. `rows` are the bands a label fits on, from the bottom, at
    most one a set: `top` and `height` down the screen, and `x` how far the label sits from the middle. `levels` are
    how high the colour stands, in the drawing's units, with none, one and so on of those bands done. `fade` is where
    the right side fades, in those units, and whether the muscle is left `whole` over it. */
export function closeUp(muscle: Muscle, sets: number) {
  const { crop, shapes, x0, x1, y0, y1 } = fillLayout(muscle, 1)
  const w = x1 - x0, h = y1 - y0
  const polys = shapes.map(outline)
  const widest = (y: number) => polys.flatMap(p => across(p, y)).reduce((best, run) => (run[1] - run[0] > best[1] - best[0] ? run : best), [0, 0])
  const lines = Array.from({ length: 200 }, (_, i) => y0 + ((i + 0.5) * h) / 200).map(y => ({ y, wide: widest(y)[1] - widest(y)[0] }))
  const most = Math.max(...lines.map(l => l.wide))
  /** The stretch of the muscle whose bands have their middles where a label fits. */
  const stretch = (scale: number) => {
    const roomy = lines.filter(l => l.wide >= Math.min(COLUMN.label / scale, 0.9 * most))
    return [Math.max(y0, roomy[0].y - 12 / scale), Math.min(y1, roomy[roomy.length - 1].y + 12 / scale)]
  }
  // As large as fits the drawing's 150 by 265, and a narrow or slanted muscle larger. Larger again when the sets need
  // it, though only as wide as the column shows whole.
  let scale = Math.max(Math.min(265 / h, 150 / w, 4.5), Math.min(96 / most, 8))
  const need = Math.min(sets, 5) * COLUMN.band
  // The back is at its widest beside the units, so it stops short of the numbers.
  const widen = muscle === 'Back' ? 156 : COLUMN.fits
  for (let i = 0; i < 4; i++) {
    const [from, to] = stretch(scale)
    scale = Math.max(scale, Math.min(need / (to - from), widen / w, 6.5))
  }
  let [from, to] = stretch(scale)
  // A chest or a seat is too short for five bands at that width. Broad and round, its labels stay on it with the end
  // bands reaching a little past it, and it grows past the column's side.
  if ((muscle === 'Chest' || muscle === 'Glutes') && (to - from) * scale < need - 0.5) {
    scale = Math.max(scale, Math.min((need - 2 * COLUMN.over) / h, COLUMN.widest / w))
    from = (y0 + y1 - need / scale) / 2
    to = from + need / scale
  }
  // Two bands at the least, one done and one to do: a muscle wide for only a moment lends them a little more.
  const least = (Math.min(sets, 2) * COLUMN.band) / scale
  if (to - from < least) {
    from = Math.max(y0, Math.min((from + to - least) / 2, y1 - least))
    to = from + least
  }
  // A wide muscle moves in from the edge, so its outer side shows.
  const half = (w * scale) / 2
  let x = Math.min(95, Math.max(64, half + Math.min(10, Math.max(0, w * scale - 130) / 4)))
  // One that fits the column stays inside it. Only the body fades then, from the muscle's side; a wider one fades too,
  // and so does a chest, whose inner side is a straight line.
  const whole = muscle !== 'Chest' && half * 2 <= COLUMN.fits + 0.5
  if (whole) x = Math.min(x, Math.max(half, COLUMN.fits - half))
  const middle = (x0 + x1) / 2
  const top = COLUMN.middle - (h * scale) / 2
  const count = Math.min(sets, Math.max(1, Math.floor(((to - from) * scale) / COLUMN.band + 0.01)))
  const step = (to - from) / count
  const rows = Array.from({ length: count }, (_, i) => {
    const y = to - (i + 1) * step
    const [a, b] = widest(y + step / 2)
    // Toward the column, but never so far that half a label leaves its muscle.
    const from = (a - middle) * scale + COLUMN.label / 2, till = (b - middle) * scale - COLUMN.label / 2
    const centre = ((a + b) / 2 - middle) * scale
    // A muscle that fits keeps the drawing's one column of labels, 64 across; a wider one has them at its own middle.
    const wanted = whole ? 64 - x : Math.max(36 - x, Math.min(84 - x, centre))
    return { top: top + (y - y0) * scale, height: step * scale, x: from > till ? centre : Math.max(from, Math.min(till, wanted)) }
  })
  const levels = Array.from({ length: count + 1 }, (_, i) => (i === 0 ? y1 : i === count ? y0 : to - i * step))
  const box: Box = [middle + FRAMES[crop].drawing.shift - x / scale, (y0 + y1) / 2 - COLUMN.middle / scale, COLUMN.width / scale, COLUMN.height / scale]
  const fade = { from: box[0] + (whole ? Math.min(x + half, 125) : 112) / scale, to: box[0] + box[2], whole }
  return { scale, x, top, height: h * scale, rows, levels, box, fade }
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
