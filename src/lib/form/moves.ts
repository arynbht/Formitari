/** How each exercise moves: its positions and its equipment. The words beside it are the exercise's own `cue`. */
import {
  barbell, barEnd, behind, bench, box, cable, crossbar, dumbbell, guide, handle, kettlebell, lever, longBar, moving, pad, post, rail, upright, wall, wheel,
  type Gear, type Move,
} from './gear'
import { add, even, type Frame, type Limb, type P } from './rig'

type Rest = Omit<Move, 'view' | 'frames'>
/** A rep between a start and what is different at its far end. */
const side = (start: Frame, end: Partial<Frame>, gear: Gear[] = [], rest: Rest = {}): Move => ({ view: 'side', frames: [start, { ...start, ...end }], gear, ...rest })
const front = (start: Frame, end: Partial<Frame>, gear: Gear[] = [], rest: Rest = {}): Move => ({ ...side(start, end, gear, rest), view: 'front' })
const back = (start: Frame, end: Partial<Frame>, gear: Gear[] = [], rest: Rest = {}): Move => ({ ...side(start, end, gear, rest), view: 'back' })
const steps = (frames: Frame[], gear: Gear[] = [], rest: Rest = {}): Move => ({ view: 'side', frames, gear, ...rest })
/** The same move with other equipment. */
const using = (m: Move, ...gear: Gear[]): Move => ({ ...m, gear })
/** A hold: into position, stay, and out. */
const HOLD: Rest = { tempo: [0.5, 1.1, 5, 1] }
const QUICK: Rest = { tempo: [0, 0.42, 0, 0.42] }
const DROP: Rest = { tempo: [0.4, 3.6, 0.3, 0.9] }

const BAR = [barbell(), barEnd()], DB = [dumbbell()], DBS = [dumbbell(true)]
const SMITH = (x: number) => [guide(x), barbell('hand', 16), barEnd()]
const STAND: Limb = [3, -3]
const FEET: Frame['at'] = ['ankle', 0, 8]

/* ---------- Squats ---------- */
const DEEP: Limb = [97, -33, 21, 10]
const onBack: Limb = { on: [47, -9], bend: 1, depth: [36, 24] }
const atChest: Limb = { on: [38, 15], bend: -1 }
const squatWith = (arm: Limb, over: [number, number, number], gear: Gear[], end: Partial<Frame> = {}, start: Partial<Frame> = {}) =>
  side({ at: FEET, over, head: 0, leg: [-1, -5, 5, 5], arm, ...start }, { leg: DEEP, head: -28, ...end }, gear)
const BACKBAR = (j: { spine: (p: P) => P }) => j.spine([51, -9])
const RACK = (j: { spine: (p: P) => P }) => j.spine([49, 10])
const backSquat = squatWith(onBack, [51, -9, 5], [barbell(BACKBAR), barEnd(BACKBAR)])
const goblet = squatWith(atChest, [38, 10, 7], [upright('hand', 0, 2)])
const airSquat = squatWith([8, 8], [44, 0, 4], [], { arm: [88, 90] })
const dbSquat = squatWith([0, 4], [46, 0, 4], DBS, { arm: [0, 0] })
const PLIE: Frame = { at: ['ankles', 0, 8], leg: [18, 18], arm: [-14, -14], foot: 0 }

/* ---------- Split stances. The near leg is in front. ---------- */
const lungeWith = (arm: Limb, gear: Gear[], start: Partial<Frame> = {}, end: Partial<Frame> = {}): Move => side(
  { at: ['pelvis', -24, 88], lean: 4, arm, leg: { to: [8, 8] }, leg2: { ball: [-62, 1] }, foot: 0, foot2: -38, ...start },
  { at: ['pelvis', -24, 53], lean: 8, foot2: -58, ...end }, gear)
const split = lungeWith([0, 3], [])
const stepOut = (arm: Limb, gear: Gear[], dir: 1 | -1 = 1): Move => dir === 1
  ? side({ at: ['pelvis', -38, 93], lean: 2, arm, leg: { to: [-38, 8] }, leg2: { ball: [-26, 1] }, foot: 0, foot2: 0 }, { at: ['pelvis', -20, 53], lean: 6, leg: { to: [14, 8] }, foot2: -58 }, gear)
  : side({ at: ['pelvis', 0, 93], lean: 2, arm, leg: { to: [0, 8] }, leg2: { ball: [12, 1] }, foot: 0, foot2: 0 }, { at: ['pelvis', -28, 53], lean: 10, leg2: { ball: [-64, 1] }, foot2: -58 }, gear)
const walkingLunge = (arm: Limb, gear: Gear[]): Move => steps([
  { at: ['pelvis', 0, 53], lean: 5, arm, leg: { to: [34, 8] }, leg2: { ball: [-38, 1] }, foot: 0, foot2: -58 },
  { at: ['pelvis', 0, 92], lean: 2, arm, leg: { to: [0, 8] }, leg2: { ball: [16, 26] }, foot: 0, foot2: -10 },
  { at: ['pelvis', 0, 53], lean: 5, arm, leg: { to: [-50, 22] }, leg2: { ball: [46, 1] }, foot: -58, foot2: 0 },
  { at: ['pelvis', 0, 92], lean: 2, arm, leg: { to: [4, 33] }, leg2: { ball: [12, 1] }, foot: -10, foot2: 0 },
  { at: ['pelvis', 0, 53], lean: 5, arm, leg: { to: [34, 8] }, leg2: { ball: [-38, 1] }, foot: 0, foot2: -58 },
], gear, { loop: true, tempo: [0, 3.6, 0, 0] })
const bulgarian = (arm: Limb, gear: Gear[]) => side(
  { at: ['pelvis', -18, 88], lean: 8, arm, leg: { to: [8, 8] }, leg2: { to: [-64, 50], bend: 1 }, foot: 0, foot2: -90 },
  { at: ['pelvis', -26, 53], lean: 16, foot2: -100 }, [bench(-104, -52, 42), ...gear])
const stepUp = (arm: Limb, gear: Gear[], knee = false): Move => side(
  { at: ['pelvis', -32, 90], lean: 14, arm, leg: { to: [2, 48] }, leg2: { ball: [-20, 1] }, foot: 0, foot2: 0 },
  { at: ['pelvis', 0, 132], lean: 2, leg2: knee ? { ball: [40, 94] } : { ball: [6, 41] }, foot2: knee ? -8 : 0 }, [box(-14, 34, 40), ...gear])
const BARBACK = [barbell(BACKBAR), barEnd(BACKBAR)]
const oneLeg = (end: Partial<Frame>, start: Partial<Frame> = {}, gear: Gear[] = []): Move => side(
  { at: FEET, over: [44, 0, 5], arm: [10, 10], leg: [-1, -4], leg2: [14, 6], foot: 0, foot2: 6, ...start },
  { arm: [84, 88], leg: DEEP, ...end }, gear)

/* ---------- Hinges ---------- */
const hinge = (arm: [Limb, Limb], gear: Gear[], end: Partial<Frame> = {}, start: Partial<Frame> = {}): Move => side(
  { at: FEET, lean: 1, head: 0, leg: [0, -5], arm: arm[0], ...start }, { leg: [37, -3], lean: 74, head: -14, arm: arm[1], ...end }, gear)
const rdl = hinge([[6, 8], [-5, -5]], BAR)
const balanceHinge = (arms: [Limb, Limb], gear: Gear[]): Move => hinge(arms, gear, { leg: [14, -8], lean: 76, leg2: [-78, -78], foot2: -78 }, { leg2: [-4, -12], foot2: -12 })
const swing = (gear: Gear[]): Move => side(
  { at: FEET, lean: 62, head: -14, leg: [46, -12, 10, 0], arm: [-24, -28] }, { lean: -4, leg: [-3, -3, 10, 0], arm: [86, 88], head: 0 }, gear, { tempo: [0.1, 0.75, 0.15, 0.85] })

/* ---------- Lying presses. The head is on the left. ---------- */
const FLAT: Frame = { at: ['pelvis', 0, 53], lean: -88, head: -2, arm: [180, 180, 14, 14], leg: { to: [33, 8], depth: [21, 0] } }
const BENCH = bench(-88, 14)
const LOW: Limb = [49, 180, 52, 0], TUCK: Limb = [60, 178, 12, 0]
const press = (...gear: Gear[]) => side(FLAT, { arm: LOW }, [BENCH, ...gear])
const tucked = (...gear: Gear[]) => side({ ...FLAT, arm: [180, 180, 4, 4] }, { arm: TUCK }, [BENCH, ...gear])
const INCLINE: Frame = { at: ['pelvis', 0, 53], lean: -58, head: 2, arm: [178, 180, 14, 14], leg: { to: [40, 8], depth: [15, 0] } }
const SLOPE = [pad([-6, 41], [20, 41]), pad([-13, 47], [-62, 78]), post([4, 37], [4, 2]), post([-44, 62], [-44, 2])]
const inclinePress = (...gear: Gear[]) => side(INCLINE, { arm: [35, 180, 55, 0] }, [...SLOPE, ...gear])
const DECLINE: Frame = { at: ['pelvis', 0, 62], lean: -104, head: -4, arm: [184, 180, 14, 14], leg: { to: [58, 47] }, foot: 30 }
const SLANT = [pad([20, 58], [-82, 35]), post([-60, 34], [-60, 2]), post([8, 50], [8, 2]), post([8, 48], [46, 60]), rail([54, 60])]
const declinePress = (...gear: Gear[]) => side(DECLINE, { arm: [62, 180, 44, 0] }, [...SLANT, ...gear])
const FLOOR: Frame = { at: ['pelvis', 0, 10], lean: -90, head: 0, arm: [180, 180, 14, 14], leg: { to: [46, 8] } }
/** One arm works while the other stays where it is. */
const oneArm = (m: Move, still: Limb, gear = m.gear): Move => ({ ...m, gear, frames: m.frames.map(f => ({ ...f, arm2: still })) })

/* ---------- Seats ---------- */
const SIT: Limb = [90, 0]
const seated = (arm: [Limb, Limb], gear: Gear[], start: Partial<Frame> = {}, end: Partial<Frame> = {}, rest: Rest = {}): Move =>
  side({ at: ['pelvis', 0, 51], lean: -4, head: 2, leg: SIT, foot: 0, arm: arm[0], ...start }, { arm: arm[1], ...end }, gear, rest)
/** The forearms rest on the thighs and only the hands move. */
const wristCurl = (low: number, high: number, gear: Gear[]): Move => seated([[14, 82], [14, 82]], [bench(-60, 30, 43), ...gear], { lean: 40, head: -8, hand: low, at: ['pelvis', 0, 53] }, { hand: high })
const CHAIR = [pad([-14, 39], [30, 39]), pad([-19, 50], [-24, 104]), post([4, 36], [4, 2])]
const STOOL = [pad([-14, 39], [30, 39]), post([8, 36], [8, 2])]

/* ---------- Standing, seen from the side ---------- */
const standing = (arm: [Limb, Limb], gear: Gear[], start: Partial<Frame> = {}, end: Partial<Frame> = {}, rest: Rest = {}): Move =>
  side({ at: FEET, lean: 1, head: 0, leg: STAND, arm: arm[0], ...start }, { arm: arm[1], ...end }, gear, rest)
const CURL: [Limb, Limb] = [[1, 5], [12, 152]]
const PREACH = [pad([12, 86], [40, 56]), post([28, 66], [28, 2]), pad([-26, 39], [2, 39]), post([-12, 36], [-12, 2])]
const preacher = (...gear: Gear[]) => seated([[43, 48], [43, 158]], [...PREACH, ...gear], { at: ['pelvis', -12, 51], lean: 12, leg: { to: [32, 8] }, foot: 0 })

/* ---------- Standing, seen from the front ---------- */
const FRONT: Frame = { at: ['ankles', 0, 8], leg: [2, 2], arm: [6, 5] }
const wide = (start: Partial<Frame>, end: Partial<Frame>, gear: Gear[], rest: Rest = {}) => front({ ...FRONT, ...start }, end, gear, rest)
const FSIT: Frame = { at: ['pelvis', 0, 53], leg: [88, 0, 70, 0], arm: [6, 5] }
const FBENCH = [pad([-24, 40], [24, 40]), post([-16, 36], [-16, 2]), post([16, 36], [16, 2])]
const OUT: Limb = [88, 84]
const RACKED: Limb = [42, 176], LOCKED: Limb = [171, 178]
const pressUp = (gear: Gear[], start: Partial<Frame> = {}, end: Partial<Frame> = {}) => wide({ arm: RACKED, ...start }, { arm: LOCKED, ...end }, gear)
const UPROW: [Limb, Limb] = [[4, -4], [96, -66]]

/* ---------- On the hands ---------- */
const HANDS = 127
const pushUp = (o: { hands?: P; top?: number; low?: number; flare?: number; feet?: number } = {}): Move => {
  const { hands = [HANDS, 5], top = 70, low = 86, flare = 42, feet = 0 } = o
  return side(
    { at: ['ball', 0, 1 + feet], lean: top, head: -8, leg: [-top, -top], foot: -top, arm: { to: hands, depth: [flare / 3, 4] }, flat: true },
    { lean: low, leg: [-low, -low], foot: -low, arm: { to: hands, depth: [flare, 4] } })
}
const kneePushUp = side(
  { at: ['knee', 0, 5], lean: 57, head: -8, leg: [-57, -128], arm: { to: [79, 5], depth: [14, 4] }, flat: true }, { lean: 80, leg: [-80, -128], arm: { to: [79, 5], depth: [42, 4] } })
const PLANK: Frame = { at: ['ball', 0, 1], lean: 70, head: -8, leg: [-70, -70], foot: -70, arm: { to: [127, 5] }, hand: 0 }
const FOURS: Frame = { at: ['knee', 0, 5], lean: 84, head: -10, leg: [0, -90], foot: -160, arm: { to: [48, 5] }, flat: true }
const HANDSTAND: Frame = { at: ['pelvis', 0, 107], lean: 178, head: -6, leg: [178, 178], foot: 178, arm: { to: [-1, 5], depth: [16, 0] }, flat: true }

/* ---------- Hanging and pulling, seen from the back ---------- */
const deg = (sin: number) => (Math.asin(Math.min(1, Math.max(-1, sin))) * 180) / Math.PI
/** An arm pulling down from overhead, with the hand always over the same x. Close grips bring the elbows forward. */
const pull = (x: number, from: number, to: number): Limb[] => [0, 0.25, 0.5, 0.75, 1].map(k => {
  const a = from + (to - from) * k, sin = Math.sin((a * Math.PI) / 180), out = (x < 10 ? 76 : x < 20 ? 62 : 14) * sin
  const elbow = 30 * Math.cos((out * Math.PI) / 180) * sin
  return [a, 180 - deg((x - 17 - elbow) / (26 * Math.cos((out * Math.PI) / 360))), out, out / 2]
})
const GRIPS: Record<number, Limb[]> = { 7: pull(7, 176, 20), 15: pull(15, 176, 20), 18: pull(18, 176, 18), 32: pull(32, 166, 38), 36: pull(36, 164, 42) }
const FRAME = [crossbar(220, 74), post([-74, 226], [-74, 0]), post([74, 226], [74, 0])]
const pullUp = (grip = 32, change: Partial<Frame> = {}, gear: Gear[] = []): Move =>
  ({ view: 'back', gear: [...FRAME, ...gear], frames: GRIPS[grip].map(arm => ({ at: ['grip', 0, 217], leg: [3, 1], arm, ...change })) })
const BARLINE = (half: number): Gear => moving(j => [[-half, j.near.wrist[1] + 3], [half, j.near.wrist[1] + 3]], 'fm-rod', 'top')
const pulldown = (grip: number, half: number): Move => ({
  view: 'back', frames: GRIPS[grip].map(arm => ({ ...FSIT, arm })),
  gear: [cable([0, 214], j => [0, j.near.wrist[1] + 3], false), post([-60, 218], [60, 218]), post([-60, 218], [-60, 0]), post([60, 218], [60, 0]), ...FBENCH, BARLINE(half)],
})
const underBar = (gear: Gear[], start: Partial<Frame> = {}, end: Partial<Frame> = {}): Move => side(
  { at: ['ankle', 86, 10], lean: -73, head: 4, leg: [73, 73], foot: 60, arm: { to: [-46, 104], bend: 1 }, ...start }, { lean: -59, leg: [59, 59], foot: 48, ...end }, gear)

/* ---------- Rows ---------- */
const BENT: Partial<Frame> = { leg: [30, -12], lean: 52, head: -12 }
const row = (gear: Gear[], start: Partial<Frame> = {}, end: Partial<Frame> = {}): Move => side({ at: FEET, leg: STAND, arm: [0, 0], ...BENT, ...start }, { arm: [-82, 20, 28, 0], ...end }, gear)
const braced = (gear: Gear[], end: Limb = [-88, 4]): Move => side(
  { at: ['pelvis', 0, 86], lean: 76, head: -10, leg: { to: [-6, 8] }, leg2: { to: [-34, 50] }, foot: 0, foot2: -90, arm: [0, 0], arm2: { to: [50, 48] } }, { arm: end }, [bench(-48, 72, 43), ...gear])
const PRONE = [pad([-8, 57], [44, 92]), post([24, 76], [24, 2]), post([-2, 58], [-14, 2])]
const onIncline = (arms: [Limb, Limb], gear: Gear[]): Move => side({ at: ['pelvis', -9, 71], lean: 56, head: -12, leg: { ball: [-38, 1] }, foot: -30, arm: arms[0] }, { arm: arms[1] }, [...PRONE, ...gear])
const FACEDOWN: Frame = { at: ['pelvis', 0, 70], lean: 90, head: -6, leg: [-90, -92], arm: [0, 0] }
const HIGHBENCH = [pad([-60, 57], [56, 57]), post([-40, 54], [-40, 2]), post([26, 54], [26, 2])]

/* ---------- On the back or front, on the floor ---------- */
const BACKFLAT: Frame = { at: ['pelvis', 0, 10], lean: -90, head: 0, arm: [92, 92], leg: { to: [40, 8] } }
const BYEARS: Limb = { on: [59, 9], bend: -1, depth: [60, 36] }
const curlUp = (start: Partial<Frame>, end: Partial<Frame>, gear: Gear[] = [], rest: Rest = {}): Move => side({ ...BACKFLAT, arm: BYEARS, head: 4, ...start }, { lean: -86, curl: 48, head: 10, ...end }, gear, rest)
const bridge = (start: Partial<Frame> = {}, end: Partial<Frame> = {}, gear: Gear[] = []): Move => side(
  { at: ['shoulder', -48, 11], lean: -90, head: 0, arm: [88, 90], leg: { to: [38, 8] }, ...start }, { lean: -118, head: 28, arm: [88, 92], ...end }, gear)
const thrust = (start: Partial<Frame> = {}, end: Partial<Frame> = {}, gear: Gear[] = []): Move => side(
  { at: ['shoulder', -48, 50], lean: -50, head: 16, arm: { on: [6, 16] }, leg: { to: [26, 8] }, foot: 0, ...start }, { lean: -87, head: 40, ...end }, [bench(-92, -40, 41), ...gear])
const ONHIPS = (j: { spine: (p: P) => P }) => j.spine([2, 15])
const BELLY: Frame = { at: ['pelvis', 0, 12], lean: 90, head: -10, leg: [-90, -90], foot: -150, arm: [88, 90] }

/* ---------- On one side, seen from the front ---------- */
const ONSIDE: Frame = { at: ['pelvis', 0, 18], lean: -86, leg: [90, 90], arm: [6, -10, 60, 54], arm2: [102, 92], leg2: [-90, -90] }

/* ---------- Walking ---------- */
const STRIDE: [Limb, number][] = [[[24, 8], 12], [[8, 0], 0], [[-8, -12], 0], [[-18, -38], -36], [[6, -56], -50], [[30, -10], 4], [[24, 8], 12]]
const walk = (arm: Limb, gear: Gear[], arm2: Limb = arm, change: Partial<Frame> = {}): Move => steps(STRIDE.map(([leg, foot], i) => {
  const [leg2, foot2] = STRIDE[(i + 3) % 6]
  return { at: ['floor', 0, 8], lean: 2, arm, arm2, leg, leg2, foot, foot2, ...change }
}), gear, { loop: true, tempo: [0, 1.7, 0, 0] })

/** One knee from behind the body to under the chest. */
const CLIMB: [Limb, number][] = [[[-70, -70], -70], [[-30, -112], -96], [[34, -98], -84], [[68, -76], -52], [[80, -55], -30]]

const flyer = (gear: Gear[], start: Partial<Frame> = {}, end: Partial<Frame> = {}) => wide({ arm: [20, -10, 78, 62], ...start }, { arm: [80, 86, 8, 14], ...end }, gear)
/** The open position first for a fly: arms wide, then together. */
const turned = (m: Move): Move => ({ ...m, frames: [...m.frames].reverse() })
const rear = (gear: Gear[], start: Partial<Frame> = {}, end: Partial<Frame> = {}) => back({ ...FRONT, arm: [16, -4, 74, 74], ...start }, { arm: [84, 88, 6, 6], ...end }, gear, { armsBehind: true })
/** On a bench, seen from above. */
const ONTOP: Partial<Frame> = { leg: [16, 4, 50, 0] }
const ABOVE = ['dumbbell-fly', 'flat-bench-cable-fly', 'incline-cable-fly', 'tate-press', 'lying-rear-delt-raise', 'prone-ytw-raise']
const BENCHTOP = [moving(() => [[0, 22], [0, 168]], 'fm-slab')]

const curlUpLegs: Limb = [180, 90]
const TABLE: Frame = { ...BACKFLAT, leg: curlUpLegs, foot: 90 }

const MOVES: Record<string, Move> = {
  /* squat */
  'back-squat': backSquat,
  'front-squat': squatWith([84, 254], [49, 10, 6], [barbell(RACK), barEnd(RACK)]),
  'leg-press': side({ at: ['pelvis', 0, 44], lean: -48, head: 8, arm: [30, 60], leg: [124, 128], foot: 36 }, { leg: [168, 90], foot: 36 },
    [pad([-6, 33], [12, 30]), pad([-10, 36], [-50, 72]), post([-20, 40], [-20, 2]), post([16, 28], [92, 122]), moving(j => [add(j.near.ankle, [-12, 24]), add(j.near.ankle, [22, -22])], 'fm-pad')]),
  'hack-squat': side({ at: ['ankle', 34, 12], lean: -24, head: 6, leg: [16, 22], foot: 18, arm: { on: [42, 14] } }, { leg: [92, -14], arm: { on: [42, 14] } },
    [post([-52, 176], [16, 4]), moving(j => [j.spine([-2, -14]), j.spine([56, -14])]), pad([20, 1], [56, 12])]),
  'goblet-squat': goblet,
  'kettlebell-goblet-squat': using(goblet, kettlebell('hang', undefined, 'hand')),
  'smith-squat': squatWith(onBack, [51, -9, -6], [guide(-6), barbell(BACKBAR, 16), barEnd(BACKBAR)], { leg: [94, -12, 21, 10] }, { leg: [-4, 6, 5, 5] }),
  'dumbbell-squat': dbSquat,
  'dumbbell-squat-to-bench': using(squatWith([0, 4], [46, 0, 4], [], { leg: [88, -14, 10, 10], arm: [0, 0] }), box(-72, -18, 37), ...DBS),
  'plie-dumbbell-squat': front(PLIE, { leg: [66, 4, 8, 0], arm: [-14, -14] }, [upright('hands', 0, 12)]),
  'heel-elevated-goblet-squat': side({ at: ['ankle', 0, 13], over: [38, 10, 9], leg: [-1, -8, 5, 5], arm: atChest, foot: -14 }, { leg: [102, -42, 21, 10], head: -10 }, [box(-14, 4, 5), upright('hand', 0, 2)]),
  'dumbbell-front-squat': squatWith([70, 238], [48, 8, 6], [dumbbell(true)]),
  'bodyweight-squat': airSquat,

  /* lunge */
  'bodyweight-lunge': stepOut([2, 4], []),
  'step-up-knee-raise': stepUp([10, 40], [], true),
  'split-squat': split,
  'bodyweight-bulgarian-split-squat': bulgarian([20, 100], []),
  'bulgarian-split-squat': bulgarian([0, 2], DBS),
  'walking-lunge': walkingLunge([0, 2], DBS),
  'reverse-lunge': stepOut([0, 2], DBS, -1),
  'step-up': stepUp([0, 2], DBS),
  'barbell-lunge': stepOut(onBack, BARBACK),
  'barbell-walking-lunge': walkingLunge(onBack, BARBACK),
  'barbell-step-up': stepUp(onBack, BARBACK),
  'split-squat-dumbbells': using(split, ...DBS),
  'dumbbell-lateral-lunge': front({ at: ['pelvis', 0, 94], leg: { to: [9, 8] }, leg2: { to: [9, 8] }, arm: [2, 2] }, { at: ['pelvis', 56, 60], lean: 10, leg: { to: [74, 8], depth: [34, 20] }, leg2: { to: [9, 8] }, arm: [-4, -4], arm2: [10, 10] }, DB),
  'dumbbell-curtsy-lunge': back({ at: ['pelvis', 0, 94], leg: { to: [9, 8] }, leg2: { to: [9, 8] }, arm: [8, 8] }, { at: ['pelvis', -2, 62], leg: { to: [9, 8], depth: [36, 24] }, leg2: { to: [-36, 14], bend: 1, depth: [30, 26] } }, DB),
  'skater-squat': oneLeg({ leg: [78, -30], leg2: [-14, -100], foot2: -110, over: [44, 0, 14] }, { leg2: [-6, -60], foot2: -60 }),
  'box-pistol-squat': oneLeg({ leg: [88, -20], leg2: [76, 84], foot2: 76, over: [44, 0, 8] }, { leg2: [24, 20], foot2: 16 }, [box(-72, -20, 40)]),
  'shrimp-squat': side({ at: FEET, over: [44, 0, 5], leg: [-1, -4], leg2: [-6, -152], foot: 0, foot2: -180, arm: [70, 80], arm2: [-24, -12] }, { leg: [80, -34], leg2: [-16, -122], foot2: -150, over: [44, 0, 16], arm: [84, 88], arm2: [-42, -30] }),
  'pistol-squat': oneLeg({ leg: [112, -34], leg2: [88, 92], foot2: 80, over: [44, 0, 10] }, { leg2: [20, 16], foot2: 10 }),
  'cossack-squat': front({ at: ['pelvis', 0, 80], leg: { to: [46, 8] }, leg2: { to: [46, 8] }, arm: { on: [36, 5], depth: [30, 40] } }, { at: ['pelvis', 38, 42], lean: 6, leg: { to: [46, 8], depth: [40, 34] }, leg2: { to: [46, 8] } }),

  /* hinge */
  'romanian-deadlift': rdl,
  'dumbbell-romanian-deadlift': using(rdl, ...DB),
  'good-morning': hinge([onBack, onBack], BARBACK, { lean: 80 }),
  'stiff-leg-barbell-deadlift': hinge([[6, 8], [-2, -2]], BAR, { leg: [22, -1], lean: 88 }),
  'stiff-leg-dumbbell-deadlift': hinge([[6, 8], [-2, -2]], DB, { leg: [22, -1], lean: 88 }),
  'smith-stiff-leg-deadlift': hinge([[12, 12], [-16, -16]], SMITH(13), { leg: [26, -1], lean: 74 }),
  'kettlebell-single-leg-deadlift': balanceHinge([[4, 6], [0, 0]], [kettlebell('hang', 'near')]),
  'dumbbell-single-leg-rdl': balanceHinge([[4, 6], [0, 0]], DB),
  'bodyweight-good-morning': hinge([BYEARS, BYEARS], [], { lean: 80 }),
  'kickstand-rdl': hinge([[4, 6], [0, 0]], [], { leg: [32, -4], lean: 76, leg2: [10, -44], foot2: -44 }, { leg: [0, -5], leg2: [-14, -40], foot2: -40 }),
  'bodyweight-single-leg-rdl': balanceHinge([[4, 6], [0, 0]], []),
  'deadlift': steps([
    { at: FEET, lean: 60, head: -20, leg: [80, -15], arm: [-5, -5] }, { at: FEET, lean: 54, head: -18, leg: [40, -5], arm: [-8, -8] }, { at: FEET, lean: -2, head: 2, leg: [-2, -3], arm: [9, 9] }], BAR),
  'dumbbell-sumo-deadlift': back({ at: ['ankles', 0, 8], leg: [64, 4, 6, 0], arm: [-15, -15] }, { leg: [18, 18], arm: [-14, -14] }, [behind(upright('hands', 0, 12))], { armsBehind: true }),
  'kettlebell-swing': swing([kettlebell('along')]),
  'one-arm-kettlebell-swing': { ...swing([kettlebell('along', 'near')]), frames: swing([]).frames.map((f, i) => ({ ...f, arm2: i ? [-30, -10] : [-50, -40] })) as Frame[] },

  /* lying and incline presses */
  'barbell-bench-press': press(...BAR),
  'dumbbell-bench-press': press(...DB),
  'smith-bench-press': using(side(FLAT, { arm: [40, 184, 54, 0] }, []), BENCH, ...SMITH(-47)),
  'dumbbell-floor-press': side(FLOOR, { arm: [74, 180, 50, 0] }, DB),
  'close-grip-bench': tucked(...BAR),
  'alternating-floor-press': oneArm(side(FLOOR, { arm: [74, 180, 50, 0] }, []), [176, 176], [kettlebell('rack')]),
  'decline-barbell-bench-press': declinePress(...BAR),
  'wide-grip-barbell-bench-press': side({ ...FLAT, arm: [178, 180, 30, 24] }, { arm: [46, 178, 60, 0] }, [BENCH, ...BAR]),
  'wide-grip-decline-barbell-bench-press': side({ ...DECLINE, arm: [184, 180, 30, 24] }, { arm: [58, 180, 56, 0] }, [...SLANT, ...BAR]),
  'neutral-grip-dumbbell-bench': tucked(...DBS),
  'smith-decline-press': side(DECLINE, { arm: [48, 186, 50, 0] }, [...SLANT, ...SMITH(-49)]),
  'smith-close-grip-bench': side({ ...FLAT, arm: [180, 180, 4, 4] }, { arm: [58, 236 - 44, 14, 0] }, [BENCH, ...SMITH(-46)]),
  'single-arm-dumbbell-bench-press': oneArm(press(), [92, 60], [BENCH, dumbbell(false, 'near')]),
  'dumbbell-squeeze-press': tucked(...DBS),
  'decline-dumbbell-press': declinePress(...DB),
  'close-grip-dumbbell-press': tucked(...DBS),
  'machine-chest-press': seated([[-16, 84, 46, 0], [80, 84, 10, 8]], [...CHAIR, lever([-34, 150], 'hand', 3)]),
  'incline-dumbbell-press': inclinePress(...DB),
  'incline-barbell-press': inclinePress(...BAR),
  'incline-machine-press': seated([[-4, 118, 46, 0], [122, 126, 8, 8]], [...CHAIR, lever([-40, 116], 'hand', 3)], { lean: -14 }),
  'smith-incline-press': side(INCLINE, { arm: [27, 189, 56, 0] }, [...SLOPE, ...SMITH(-39)]),
  'dip': side({ at: ['pelvis', -12, 98], lean: 18, head: -8, leg: [-6, -76], arm: { to: [5, 113] } }, { at: ['pelvis', -16, 78], lean: 34, head: -14, arm: { to: [5, 113] } }, [post([5, 106], [5, 0]), rail([5, 109])]),

  /* on the hands */
  'push-up': pushUp(),
  'incline-push-up': using(pushUp({ hands: [113, 45], top: 51, low: 70 }), box(98, 134, 41)),
  'push-up-wide': pushUp({ flare: 58, hands: [HANDS + 3, 5], top: 72 }),
  'incline-push-up-wide': using(pushUp({ hands: [115, 45], top: 53, low: 70, flare: 58 }), box(98, 134, 41)),
  'wall-push-up': side({ at: FEET, lean: 12, head: -4, leg: [-12, -12], arm: { to: [78, 128], depth: [14, 6] }, foot: 0 }, { lean: 24, leg: [-24, -24], foot: -12, arm: { to: [78, 128], depth: [44, 6] } }, [wall(84)]),
  'knee-push-up': kneePushUp,
  'decline-push-up': using(pushUp({ hands: [128, 5], top: 89, low: 103, feet: 43 }), bench(-34, 22, 43)),
  'archer-push-up': front({ at: ['pelvis', 0, 100], leg: [4, 4], arm: { to: [54, 146], bend: -1, depth: [48, 48] } }, { at: ['pelvis', 18, 100], arm: { to: [54, 146], bend: 1, depth: [40, 74] }, arm2: { to: [54, 146], bend: -1, depth: [4, 4] } }, [], { above: true }),
  'pseudo-planche-push-up': pushUp({ hands: [106, 5], top: 72, flare: 12, low: 84 }),
  'diamond-push-up': pushUp({ hands: [123, 5], flare: 14 }),
  'incline-push-up-close': using(pushUp({ hands: [111, 45], top: 51, low: 70, flare: 12 }), box(98, 134, 41)),
  'pike-push-up': side({ at: ['ball', 0, 1], lean: 131, head: 14, leg: [-31, -31], foot: -31, arm: { to: [96, 5], depth: [6, 0] }, flat: true }, { lean: 138, leg: [-46, -46], foot: -46, head: 16, arm: { to: [96, 5], depth: [36, 0] } }),
  'elevated-pike-push-up': side({ at: ['ball', 0, 44], lean: 166, head: 8, leg: [-56, -56], foot: -56, arm: { to: [88, 5] }, flat: true }, { lean: 160, leg: [-68, -68], foot: -68, head: 14, arm: { to: [88, 5], depth: [36, 0] } }, [box(-30, 22, 43)]),
  'wall-handstand-push-up': side(HANDSTAND, { at: ['pelvis', 0, 82], head: 6, arm: { to: [-1, 5], depth: [44, 0] } }, [wall(17, 215)]),
  'wall-handstand-push-up-negative': side(HANDSTAND, { at: ['pelvis', 0, 82], head: 6, arm: { to: [-1, 5], depth: [44, 0] } }, [wall(17, 215)], DROP),
  'body-tricep-press': side({ at: ['ball', 0, 1], lean: 47, head: -4, leg: [-47, -47], foot: -47, arm: { to: [130, 79], bend: -1 } }, { lean: 63, leg: [-63, -63], foot: -63, head: 8, arm: { to: [130, 79], bend: -1 } }, [box(126, 176, 75)]),
  'triceps-dip': side({ at: ['pelvis', 2, 101], lean: 2, head: 0, leg: [4, -76], arm: { to: [5, 113] } }, { at: ['pelvis', 0, 80], lean: 8, arm: { to: [5, 113] } }, [post([5, 106], [5, 0]), rail([5, 109])]),
  'bench-dip': side({ at: ['pelvis', 15, 51], lean: -4, leg: { to: [66, 8] }, arm: { to: [-2, 47] } }, { at: ['pelvis', 17, 26], arm: { to: [-2, 47] } }, [bench(-54, 4, 43)]),
  'box-dip': side({ at: ['pelvis', 15, 51], lean: -4, leg: { to: [52, 8] }, arm: { to: [-2, 47] } }, { at: ['pelvis', 17, 27], arm: { to: [-2, 47] } }, [box(-46, 4, 43)]),
  'feet-elevated-bench-dip': side({ at: ['pelvis', 15, 51], lean: -4, leg: { to: [98, 52] }, foot: 70, arm: { to: [-2, 47] } }, { at: ['pelvis', 17, 27], arm: { to: [-2, 47] } }, [bench(-54, 4, 43), box(88, 132, 43)]),

  /* flies and pullovers, seen from above or in front */
  'cable-fly': turned(flyer([cable([112, 176], j => j.near.wrist), cable([-112, 176], j => j.far.wrist), handle(5)], { leg: [5, 5] })),
  'dumbbell-fly': turned(flyer([...BENCHTOP, dumbbell()], ONTOP)),
  'pec-deck': turned(flyer([...FBENCH, lever([14, 192], j => j.near.wrist, 6), lever([-14, 192], j => j.far.wrist, 6)], { ...FSIT, arm: [44, 170, 66, 34] }, { arm: [88, 178, 8, 4] })),
  'flat-bench-cable-fly': turned(flyer([...BENCHTOP, cable([112, 128], j => j.near.wrist, false), cable([-112, 128], j => j.far.wrist, false), handle(5)], ONTOP)),
  'incline-cable-fly': turned(flyer([...BENCHTOP, cable([112, 70], j => j.near.wrist, false), cable([-112, 70], j => j.far.wrist, false), handle(5)], { ...ONTOP, arm: [100, 170, 78, 62] })),
  'dumbbell-pullover': side({ ...FLAT, arm: [176, 196] }, { arm: [262, 300] }, [BENCH, upright('hand', 90, 0)]),
  'barbell-pullover': side({ ...FLAT, arm: [176, 196] }, { arm: [262, 300] }, [BENCH, barbell('hand', 14), barEnd()]),
  'dumbbell-lat-pullover': side({ ...FLAT, arm: [176, 184] }, { arm: [264, 278] }, [BENCH, upright('hand', 90, 0)]),
  'dumbbell-floor-pullover': side({ ...FLOOR, arm: [176, 184] }, { arm: [258, 268] }, [upright('hand', 90, 0)]),

  /* overhead */
  'overhead-press': standing([[36, 172], [178, 180]], BAR, { lean: -5 }, { lean: 2 }),
  'dumbbell-shoulder-press': pressUp(DBS),
  'machine-shoulder-press': pressUp([...FBENCH, moving(j => [[70, 140], [60, 200], add(j.near.wrist, [0, 3])], 'fm-post'), moving(j => [[-70, 140], [-60, 200], add(j.far.wrist, [0, 3])], 'fm-post'), handle(8)], { ...FSIT, arm: RACKED }),
  'arnold-press': pressUp(DBS, { arm: [-8, 172, 62, 10] }),
  'kettlebell-press': { ...pressUp([kettlebell('rack', 'near')], { arm: [10, 176, 30, 10] }), frames: pressUp([], { arm: [10, 176, 30, 10] }).frames.map(f => ({ ...f, arm2: [30, 8] })) as Frame[] },
  'alternating-cable-shoulder-press': { ...pressUp([]), gear: [cable([64, 10], j => j.near.wrist, false), cable([-64, 10], j => j.far.wrist, false), handle(6)], frames: [{ ...FRONT, arm: RACKED, arm2: RACKED }, { ...FRONT, arm: LOCKED, arm2: RACKED }] },
  'seated-military-press': seated([[36, 172], [178, 180]], [...CHAIR, ...BAR]),
  'cable-shoulder-press': pressUp([cable([64, 10], j => j.near.wrist, false), cable([-64, 10], j => j.far.wrist, false), handle(6)]),
  'kettlebell-arnold-press': pressUp([kettlebell('rack')], { arm: [-8, 172, 62, 10] }),
  'smith-overhead-press': seated([[36, 176], [170, 176]], [...CHAIR, ...SMITH(15)], {}, { lean: 2 }),
  'leverage-shoulder-press': pressUp([...FBENCH, moving(j => [[76, 60], add(j.near.wrist, [0, 3])], 'fm-post'), moving(j => [[-76, 60], add(j.far.wrist, [0, 3])], 'fm-post'), handle(8)], { ...FSIT, arm: RACKED }),
  'kettlebell-military-press': pressUp([kettlebell('rack')], { arm: [14, 176, 26, 10] }),
  'dumbbell-one-arm-shoulder-press': { ...pressUp([dumbbell(true, 'near')]), frames: pressUp([]).frames.map(f => ({ ...f, arm2: [38, -60] })) as Frame[] },
  'dumbbell-z-press': side({ at: ['pelvis', 0, 10], lean: 0, leg: [88, 90], foot: 88, arm: [24, 172] }, { arm: [178, 180] }, DBS),
  'dumbbell-push-press': steps([
    { at: FEET, lean: 0, leg: [-1, -4], arm: [36, 172] }, { at: FEET, lean: 2, leg: [26, -22], arm: [36, 172] }, { at: FEET, lean: 0, leg: [-1, -4], arm: [80, 176] }, { at: FEET, lean: 1, leg: [-1, -4], arm: [178, 180] }], DBS),
  'kettlebell-push-press': steps([
    { at: FEET, lean: 0, leg: [-1, -4], arm: [36, 172] }, { at: FEET, lean: 2, leg: [26, -22], arm: [36, 172] }, { at: FEET, lean: 0, leg: [-1, -4], arm: [80, 176] }, { at: FEET, lean: 1, leg: [-1, -4], arm: [178, 180] }], [kettlebell('rack')]),
  'one-arm-kettlebell-push-press': steps([
    { at: FEET, lean: 0, leg: [-1, -4], arm: [36, 172], arm2: [-14, 4] }, { at: FEET, lean: 2, leg: [26, -22], arm: [36, 172], arm2: [-14, 4] }, { at: FEET, lean: 0, leg: [-1, -4], arm: [80, 176], arm2: [-14, 4] }, { at: FEET, lean: 1, leg: [-1, -4], arm: [178, 180], arm2: [-14, 4] }], [kettlebell('rack', 'near')]),

  /* raises, rows to the chin, shrugs */
  'dumbbell-lateral-raise': wide({}, { arm: OUT }, DB),
  'cable-lateral-raise': { ...wide({ arm: [-6, -16], arm2: [28, -30] }, { arm: OUT }, [cable([-74, 10], j => j.near.wrist), handle(4, 'near')]) },
  'machine-lateral-raise': wide({ ...FSIT, arm: [10, 24, 0, 70] }, { arm: [88, 88, 0, 70] }, [...FBENCH, lever([17, 98], j => add(j.near.elbow, [0, -6]), 5), lever([-17, 98], j => add(j.far.elbow, [0, -6]), 5)]),
  'seated-lateral-raise': wide(FSIT, { arm: OUT }, [...FBENCH, ...DB]),
  'laterals-to-front-raise': { view: 'front', gear: DB, tempo: [0.4, 2.6, 0.2, 1.2], frames: [{ ...FRONT, arm: [6, 5, 0, 0] }, { ...FRONT, arm: [88, 84, 0, 0] }, { ...FRONT, arm: [88, 84, 82, 82] }] },
  'dumbbell-y-raise': onIncline([[0, 0], [128, 130, 24, 24]], DBS),
  'dumbbell-front-raise': standing([[4, 6], [86, 90]], DBS),
  'seated-dumbbell-front-raise': seated([[-8, -4], [86, 90]], [bench(-60, 30, 43), ...DBS], { lean: 0 }),
  'upright-row-barbell': wide({ arm: UPROW[0] }, { arm: UPROW[1] }, [longBar()]),
  'upright-barbell-row': wide({ arm: UPROW[0] }, { arm: UPROW[1] }, [longBar()]),
  'upright-dumbbell-row': wide({ arm: UPROW[0] }, { arm: UPROW[1] }, DBS),
  'upright-cable-row': wide({ arm: UPROW[0] }, { arm: UPROW[1] }, [cable([0, 6], 'hands', false), moving(j => [add(j.far.wrist, [-8, -3]), add(j.near.wrist, [8, -3])], 'fm-rod', 'top')]),
  'smith-upright-row': wide({ arm: UPROW[0] }, { arm: UPROW[1] }, [guide(-66), guide(66), longBar()]),
  'barbell-shrug': wide({ arm: [5, 3] }, { shrug: 7 }, [longBar()]),
  'dumbbell-shrug': wide({ arm: [6, 3] }, { shrug: 7 }, DB),
  'cable-shrug': wide({ arm: [10, 8] }, { shrug: 7 }, [cable([62, 6], j => j.near.wrist), cable([-62, 6], j => j.far.wrist), handle(5)]),
  'smith-shrug': wide({ arm: [5, 3] }, { shrug: 7 }, [guide(-66), guide(66), longBar()]),
  'kettlebell-shrug': wide({ arm: [7, 3] }, { shrug: 7 }, [kettlebell()]),

  /* rear delts */
  'face-pull': standing([[84, 90], [92, 122, 62, 34]], [cable([112, 142]), handle(7)], { lean: -2 }),
  'reverse-pec-deck': rear([...FBENCH, lever([14, 186], j => j.near.wrist, 5), lever([-14, 186], j => j.far.wrist, 5)], { ...FSIT, arm: [16, -4, 74, 74] }),
  'dumbbell-rear-delt-fly': row(DB, { lean: 74, leg: [32, -10], arm: [4, 0] }, { arm: [86, 60, 78, 78] }),
  'cable-rear-delt-fly': rear([cable([112, 142], j => j.far.wrist), cable([-112, 142], j => j.near.wrist), handle(5)], { arm: [40, 20, 70, 70] }),
  'barbell-rear-delt-row': row(BAR, { lean: 70, leg: [32, -10], arm: [4, 4, 24, 12] }, { arm: [-30, 4, 76, 0] }),
  'lying-rear-delt-raise': rear([...BENCHTOP, ...DB]),
  'seated-rear-delt-raise': seated([[2, 0], [80, 50, 78, 78]], [bench(-60, 30, 43), ...DB], { lean: 66, head: -8 }),
  'head-on-bench-rear-delt-raise': row([pad([58, 94], [78, 106]), post([72, 98], [72, 2]), ...DB], { lean: 78, leg: [32, -10], arm: [2, 0], head: 4 }, { arm: [86, 60, 78, 78] }),
  'lying-rear-lateral-raise': { ...back({ ...ONSIDE, arm: [58, 40, 40, 40] }, { arm: [176, 176] }, [dumbbell(false, 'near')]) },
  'reverse-fly-external-rotation': { ...rear([]), gear: [...BENCHTOP, ...DB], above: true, frames: [{ ...FRONT, arm: [16, -4, 74, 74] }, { ...FRONT, arm: [84, 60, 6, 40] }, { ...FRONT, arm: [88, 178, 6, 6] }] },
  'prone-ytw-raise': { view: 'back', loop: true, tempo: [0, 6, 0, 0], gear: [], frames: [{ ...FRONT, arm: [150, 152] }, { ...FRONT, arm: [92, 92] }, { ...FRONT, arm: [62, 160] }, { ...FRONT, arm: [92, 92] }, { ...FRONT, arm: [150, 152] }] },
  'prone-y-raise': side(BELLY, { arm: [108, 112, 20, 20], head: -14, curl: -14 }),

  /* rows */
  'barbell-row': row(BAR),
  'dumbbell-row': braced([dumbbell(true, 'near')]),
  'seated-cable-row': side({ at: ['pelvis', 0, 24], lean: 14, head: -8, leg: { to: [72, 30] }, foot: 84, arm: [80, 82] }, { lean: -4, head: 0, arm: [-42, 74] }, [pad([-18, 12], [22, 12]), cable([128, 58], 'hand'), handle(6), pad([86, 14], [82, 44])]),
  'machine-row': seated([[80, 84], [-52, 84, 24, 0]], [...STOOL, pad([15, 70], [15, 100]), post([15, 68], [15, 2]), lever([64, 20], 'hand', 3)], { lean: 4 }),
  'chest-supported-dumbbell-row': onIncline([[0, 0], [-74, 14, 24, 0]], DBS),
  'kettlebell-row': braced([kettlebell('hang', 'near')]),
  'renegade-row': side({ ...PLANK, arm: { to: [122, 24] }, arm2: { to: [122, 24] }, lean: 62, leg: [-62, -62], foot: -62 }, { arm: { to: [98, 56] } }, [kettlebell()]),
  'two-arm-kettlebell-row': row([kettlebell()], {}, { arm: [-80, 8, 10, 0] }),
  't-bar-row': row([moving(j => [add(j.near.wrist, [34, -8]), [-78, 6]], 'fm-post'), barbell(j => add(j.near.wrist, [36, -8]), 18), handle(6)], {}, { arm: [-78, 14, 10, 0] }),
  'lying-barbell-row': side(FACEDOWN, { arm: [-84, 6, 30, 0] }, [...HIGHBENCH, barbell('hand', 20), barEnd()]),
  'dumbbell-seal-row': side(FACEDOWN, { arm: [-84, 4, 12, 0] }, [...HIGHBENCH, ...DBS]),
  'kneeling-high-pulley-row': side({ at: ['knee', 0, 5], lean: 4, head: -4, leg: [0, -92], foot: -150, arm: [140, 142] }, { lean: -6, arm: [-24, 128, 20, 0] }, [cable([92, 196]), handle(8)]),
  'kroc-row': row([dumbbell(true, 'near')], { arm2: { to: [8, 74] } }, { arm: [-84, 4], lean: 48 }),
  'dumbbell-renegade-row': side({ ...PLANK, arm: { to: [124, 14] }, arm2: { to: [124, 14] }, lean: 66, leg: [-66, -66], foot: -66 }, { arm: { to: [102, 46] } }, DBS),
  'inverted-row': underBar([rail([-47, 108]), post([-47, 106], [-47, 0])]),
  'door-frame-row': side({ at: FEET, lean: -15, head: 6, leg: [15, 15], foot: 0, arm: { to: [20, 122] } }, { lean: 0, leg: [0, 0], head: 0, arm: { to: [20, 122] } }, [wall(25)]),
  'under-table-row': underBar([pad([-52, 106], [44, 106]), post([36, 104], [36, 0]), post([-46, 104], [-46, 0])]),

  /* pull-ups and pulldowns */
  'pull-up': pullUp(),
  'chin-up': pullUp(18),
  'v-bar-pull-up': pullUp(7),
  'scapular-pull-up': { ...pullUp(), frames: [8, -3].map(shrug => ({ at: ['grip', 0, 217], leg: [3, 1], arm: GRIPS[32][0], shrug })) },
  'chin-up-negative': { ...turned(pullUp(18)), ...DROP },
  'pull-up-negative': { ...turned(pullUp()), ...DROP },
  'lat-pulldown': pulldown(36, 52),
  'neutral-grip-pulldown': pulldown(15, 20),
  'v-bar-pulldown': pulldown(7, 11),
  'one-arm-lat-pulldown': { ...pulldown(18, 0), gear: [cable([18, 214], j => add(j.near.wrist, [0, 3]), false), post([-20, 218], [50, 218]), ...FBENCH, moving(j => [add(j.near.wrist, [-6, 3]), add(j.near.wrist, [6, 3])], 'fm-rod', 'top')], frames: GRIPS[18].map(arm => ({ ...FSIT, arm, arm2: [16, -20, 0, 30] })) },
  'assisted-pull-up': pullUp(32, { leg: [6, 0, 0, 74] }, [moving(j => [add(j.far.knee, [-14, -9]), add(j.near.knee, [14, -9])], 'fm-pad')]),
  'straight-arm-pulldown': standing([[128, 124], [8, 14]], [cable([92, 196]), handle(4)], { lean: 20, leg: [12, -6], head: -8 }, { lean: 14 }),

  /* arms */
  'dumbbell-curl': standing(CURL, DBS),
  'barbell-curl': standing(CURL, [barbell('hand', 18), barEnd()]),
  'incline-dumbbell-curl': side({ ...INCLINE, arm: [0, 4], lean: -44, at: ['pelvis', 0, 53] }, { arm: [6, 146] }, [pad([-6, 41], [20, 41]), pad([-12, 48], [-49, 86]), post([4, 37], [4, 2]), post([-36, 70], [-36, 2]), ...DB]),
  'cable-curl': standing(CURL, [cable([72, 8]), handle(4)]),
  'preacher-curl-machine': preacher(lever([44, 58], 'hand', 3)),
  'concentration-curl': seated([[14, 6], [14, 142]], [bench(-60, 30, 43), dumbbell(false, 'near')], { lean: 48, head: 8, leg: [90, -2], arm2: { to: [40, 58] } }),
  'prone-incline-curl': onIncline([[0, 4], [4, 142]], DB),
  'cable-preacher-curl': preacher(cable([92, 14]), handle(4)),
  'overhead-cable-curl': wide({ arm: [90, 92] }, { arm: [92, 214] }, [cable([112, 146], j => j.near.wrist), cable([-112, 146], j => j.far.wrist), handle(5)]),
  'close-grip-ez-curl': standing(CURL, [barbell('hand', 14), barEnd()]),
  'drag-curl': standing([[1, 5], [-46, 124]], [barbell('hand', 18), barEnd()]),
  'preacher-curl': preacher(barbell('hand', 16), barEnd()),
  'lying-cable-curl': side({ ...BACKFLAT, arm: [84, 90] }, { arm: [84, 214] }, [cable([118, 12]), handle(4)]),
  'zottman-curl': standing(CURL, DBS, {}, {}, { tempo: [0.4, 1.2, 0.5, 2.6] }),
  'hammer-curl': standing(CURL, DBS),
  'cross-body-hammer-curl': wide({ arm: [6, 4], arm2: [6, 4] }, { arm: [6, 200, 0, 40] }, DBS),
  'reverse-cable-curl': standing(CURL, [cable([72, 8]), handle(4)]),
  'isometric-towel-curl': standing([[1, 20], [2, 90]], [moving(j => [j.near.wrist, [6, 3]], 'fm-cable', 'top')], {}, {}, HOLD),
  'door-frame-curl': side({ at: FEET, lean: -20, leg: [20, 20], foot: 0, head: 4, arm: [66, 78], arm2: [-20, 0] }, { lean: -5, leg: [5, 5], arm: [44, 128] }, [wall(38)]),
  'dumbbell-kickback': braced([dumbbell(true, 'near')]),
  'skull-crusher': side({ ...FLAT, arm: [184, 184] }, { arm: [190, 292] }, [BENCH, barbell('hand', 16), barEnd()]),
  'cable-lying-triceps-extension': side({ ...FLAT, arm: [184, 184] }, { arm: [190, 292] }, [BENCH, cable([-128, 12]), handle(4)]),
  'incline-barbell-triceps-extension': side({ ...INCLINE, arm: [196, 196] }, { arm: [212, 326] }, [...SLOPE, barbell('hand', 16), barEnd()]),
  'lying-dumbbell-triceps-extension': side({ ...FLAT, arm: [182, 182] }, { arm: [186, 296] }, [BENCH, ...DBS]),
  'decline-dumbbell-triceps-extension': side({ ...DECLINE, arm: [184, 184] }, { arm: [188, 290] }, [...SLANT, ...DBS]),
  'tate-press': front({ at: ['pelvis', 0, 96], leg: [16, 4, 50, 0], arm: [70, -86, 66, 80] }, { arm: [76, -86, 50, 20] }, [...BENCHTOP, dumbbell(true)]),
  'overhead-cable-extension': standing([[172, 268], [166, 160]], [cable([-84, 40]), handle(5)], { lean: 14, leg: [16, -12], leg2: [-16, -28], foot2: -28 }),
  'dumbbell-overhead-extension': standing([[176, 180], [180, 296]], [upright('hand', 0, 8)]),
  'cable-incline-triceps-extension': side({ ...INCLINE, arm: [206, 316] }, { arm: [196, 196] }, [...SLOPE, cable([-128, 12]), handle(4)]),
  'low-cable-triceps-extension': standing([[176, 292], [178, 180]], [cable([-84, 12]), handle(5)]),
  'pronated-dumbbell-triceps-extension': standing([[176, 180], [180, 292]], DB),
  'kettlebell-overhead-triceps-extension': standing([[176, 180], [180, 296]], [kettlebell('hang', undefined, 'hand')]),
  'triceps-pushdown': standing([[4, 112], [2, 6]], [cable([58, 196]), handle(4)], { lean: 8 }),
  'one-arm-cable-triceps-extension': standing([[4, 112], [2, 6]], [cable([58, 196]), handle(4, 'near')], { lean: 8, arm2: [-34, 40] }),
  'dumbbell-wrist-curl': wristCurl(-58, 62, DB),
  'barbell-wrist-curl': wristCurl(-58, 62, [barbell('hand', 14), barEnd()]),
  'cable-wrist-curl': wristCurl(-58, 62, [cable([100, 8]), handle(4)]),
  'reverse-wrist-curl': wristCurl(-62, 44, DB),

  /* knees */
  'leg-extension': seated([[4, 24], [4, 24]], [...CHAIR, lever([42, 52], 'ankle', 5, [6, 4])], { leg: [88, -6], foot: -6 }, { leg: [88, 82], foot: 78 }),
  'single-leg-leg-extension': seated([[4, 24], [4, 24]], [...CHAIR, lever([42, 52], 'ankle', 5, [6, 4])], { leg: [88, -6], foot: -6, leg2: [88, -6], foot2: -6 }, { leg: [88, 82], foot: 78 }),
  'dumbbell-leg-extension': seated([[-14, -14], [-14, -14]], [bench(-60, 34, 43), upright(j => add(j.near.ankle, [8, -2]), 0, 0)], { leg: [88, -6], foot: -6, at: ['pelvis', 0, 53] }, { leg: [88, 80], foot: 74 }),
  'reverse-nordic': side({ at: ['knee', 0, 5], lean: 0, leg: [0, -90], foot: -150, arm: atChest }, { lean: -44, leg: [44, -90], arm: atChest }),
  'sissy-squat': side({ at: ['ball', 0, 1], lean: 0, leg: [0, -4], foot: -6, arm: [40, 70] }, { lean: -34, leg: [34, -58], foot: -46, arm: [66, 96] }, [wall(52)]),
  'wall-sit': side({ at: ['pelvis', -29, 79], lean: 0, leg: { to: [12, 8] }, arm: [4, 6] }, { at: ['pelvis', -29, 51] }, [wall(-41)], HOLD),
  'leg-curl': seated([[4, 24], [4, 24]], [...CHAIR, lever([42, 52], 'ankle', 5, [-7, -2])], { leg: [88, 80], foot: 76 }, { leg: [88, -26], foot: -8 }),
  'lying-leg-curl': side({ ...FACEDOWN, at: ['pelvis', 0, 68], arm: [30, 60], leg: [-88, -88] }, { leg: [-88, -190], foot: -190 }, [pad([-34, 55], [56, 55]), post([-20, 52], [-20, 2]), post([36, 52], [36, 2]), lever([-42, 58], 'ankle', 5, [0, 7])]),
  'standing-leg-curl': side({ at: ['pelvis', 0, 93], lean: 12, head: -6, leg: STAND, leg2: { to: [0, 8] }, arm: { to: [28, 112] }, foot: 0, foot2: 0 }, { leg: [-2, -112], foot: -112 }, [pad([18, 104], [22, 84]), post([22, 110], [30, 2]), lever([4, 52], j => add(j.near.ankle, [-6, 2]), 5)]),
  'dumbbell-lying-leg-curl': side({ ...FACEDOWN, at: ['pelvis', 0, 55], arm: [34, 52], leg: [-90, -92] }, { leg: [-90, -178], foot: -178 }, [bench(-56, 62, 43), upright(j => add(j.near.ankle, j.near.ankle[1] > 70 ? [0, 14] : [-12, 0]), 0, 0)]),
  'nordic-curl': side({ at: ['knee', 0, 5], lean: 2, leg: [-2, -92], foot: -150, arm: [20, 80] }, { lean: 62, leg: [-62, -92], arm: [40, 100] }, [moving(j => [add(j.near.ankle, [-5, 11]), add(j.near.ankle, [7, 11])], 'fm-pad', 'top')], DROP),
  'hamstring-walkout': bridge({ lean: -118, head: 28, leg: { to: [38, 8] } }, { lean: -102, head: 12, leg: { to: [72, 8] }, foot: 34 }),
  'sliding-leg-curl': bridge({ lean: -105, head: 15, leg: { to: [78, 8] }, foot: 30 }, { lean: -120, head: 30, leg: { to: [34, 8] } }, [moving(j => [add(j.near.ankle, [-9, -8]), add(j.near.ankle, [9, -8])], 'fm-cable', 'top')]),
  'single-leg-sliding-leg-curl': bridge({ lean: -105, head: 15, leg: { to: [78, 8] }, foot: 30, leg2: [150, 150], foot2: 150 }, { lean: -120, head: 30, leg: { to: [34, 8] }, leg2: [156, 156], foot2: 156 }, [moving(j => [add(j.near.ankle, [-9, -8]), add(j.near.ankle, [9, -8])], 'fm-cable', 'top')]),

  /* hips */
  'glute-bridge': bridge(),
  'single-leg-glute-bridge': bridge({ leg2: [118, 118], foot2: 118 }, { leg2: [122, 122], foot2: 122 }),
  'frog-pump': bridge({ leg: { to: [26, 10], depth: [52, 48] } }, {}),
  'single-leg-hip-thrust': thrust({ leg2: [130, 80], foot2: 70 }, { leg2: [150, 80], foot2: 70 }),
  'hip-thrust': thrust({}, {}, [barbell(ONHIPS), barEnd(ONHIPS)]),
  'dumbbell-hip-thrust': thrust({}, {}, [barbell(ONHIPS, 8), barEnd(ONHIPS)]),
  'dumbbell-glute-bridge': bridge({ arm: { on: [6, 14] } }, { arm: { on: [6, 14] } }, [barbell(ONHIPS, 8), barEnd(ONHIPS)]),
  'cable-kickback': side({ at: ['pelvis', 0, 93], lean: 28, head: -10, leg: [16, 0], leg2: { to: [0, 8] }, arm: { to: [58, 104] }, foot: 0, foot2: 0 }, { leg: [-34, -40], foot: -40 }, [post([62, 120], [62, 0]), cable([70, 8], j => j.near.ankle, false)]),
  'one-legged-cable-kickback': side({ at: ['pelvis', 0, 93], lean: 28, head: -10, leg: [16, 0], leg2: { to: [0, 8] }, arm: { to: [58, 104] }, foot: 0, foot2: 0 }, { leg: [-34, -36], foot: -36 }, [post([62, 120], [62, 0]), cable([70, 8], j => j.near.ankle, false)]),
  'glute-kickback': side({ ...FOURS, at: ['wrist', 48, 5], arm: [0, 0], leg2: [0, -90], foot2: -160 }, { leg: [-88, -178], foot: -178 }),
  'prone-back-extension': side({ ...BELLY, arm: BYEARS, head: -4 }, { curl: -30, lean: 86, leg: [-98, -100], head: 0 }),
  'abductor-machine': front({ ...FSIT, leg: [88, 0, 80, 0] }, { leg: [88, 0, 40, 0] }, [...FBENCH, moving(j => [add(j.near.knee, [8, 10]), add(j.near.knee, [8, -12])], 'fm-pad', 'top'), moving(j => [add(j.far.knee, [-8, 10]), add(j.far.knee, [-8, -12])], 'fm-pad', 'top')]),
  'adductor-machine': front({ ...FSIT, leg: [88, 0, 40, 0] }, { leg: [88, 0, 80, 0] }, [...FBENCH, moving(j => [add(j.near.knee, [-8, 10]), add(j.near.knee, [-8, -12])], 'fm-pad', 'top'), moving(j => [add(j.far.knee, [8, 10]), add(j.far.knee, [8, -12])], 'fm-pad', 'top')]),
  'cable-hip-abduction': front({ at: ['pelvis', 0, 94], leg: [-4, -4], leg2: [0, 0], arm: [40, -40], arm2: [50, 80] }, { leg: [36, 36], lean: -4 }, [cable([-76, 10], j => j.near.ankle), post([-52, 108], [-52, 0])]),
  'cable-hip-adduction': front({ at: ['pelvis', 0, 94], leg: [26, 26], leg2: [0, 0], arm: [40, -40], arm2: [50, 80] }, { leg: [-22, -22] }, [cable([84, 10], j => j.near.ankle), post([-52, 108], [-52, 0])]),
  'fire-hydrant': side({ ...FOURS, at: ['wrist', 48, 5], arm: [0, 0], leg2: [0, -90], foot2: -160 }, { leg: [-14, -90, 72, 8], foot: -100 }),
  'side-lying-hip-abduction': front(ONSIDE, { leg: [126, 126] }),
  'dumbbell-side-lying-abduction': front({ ...ONSIDE, arm: [80, 88, 34, 10] }, { leg: [122, 122], arm: [92, 106, 34, 10] }, [upright(j => add(j.near.wrist, [6, 4]), 90, 0)]),
  'side-lying-adduction': front({ ...ONSIDE, leg: [125, 20, 40, 25], leg2: [-90, -90] }, { leg2: [-107, -107] }),
  'copenhagen-plank': front({ at: ['pelvis', 0, 18], lean: -47, head: -10, leg: [104, 104], leg2: [-88, -88], arm: [70, 80, 20, 10], arm2: [0, 88] }, { at: ['pelvis', 0, 38], lean: -74, leg: [91, 91], leg2: [-88, -88] }, [bench(56, 116, 38)], HOLD),

  /* core */
  'crunch': curlUp({}, {}),
  'cable-crunch': side({ at: ['knee', 0, 5], lean: 18, head: 4, leg: [30, -90], foot: -150, arm: { on: [60, 13], bend: 1 } }, { lean: 48, curl: 66, head: 18, leg: [36, -90], arm: { on: [60, 13], bend: 1 } }, [cable([86, 200]), handle(6)]),
  'cable-seated-crunch': seated([{ on: [60, 13], bend: 1 }, { on: [60, 13], bend: 1 }], [...STOOL, cable([-52, 200]), handle(6)], { lean: 0 }, { lean: 14, curl: 58, head: 12 }),
  'cable-reverse-crunch': side({ ...TABLE, at: ['shoulder', -48, 11], arm: [184, 214] }, { lean: -124, curl: 36, leg: [222, 136], foot: 130 }, [cable([132, 14], j => j.near.ankle)]),
  'three-quarter-sit-up': curlUp({}, { lean: -36, curl: 24, head: 4 }),
  'cross-body-crunch': curlUp({ leg2: [135, 43], foot2: 40 }, { curl: 52, leg2: [168, 70], foot2: 60 }),
  'crunch-hands-overhead': curlUp({ arm: [268, 270] }, { arm: [226, 228], curl: 44 }),
  'dumbbell-weighted-crunch': curlUp({ arm: { on: [38, 17], bend: -1 } }, { arm: { on: [38, 17], bend: -1 } }, [upright(j => j.spine([38, 19]), 90, 0)]),
  'bicycle-crunch': steps([
    { ...BACKFLAT, lean: -84, curl: 44, head: 8, arm: BYEARS, leg: [164, 70], leg2: [104, 104], foot: 60, foot2: 96 }, { ...BACKFLAT, lean: -84, curl: 44, head: 8, arm: BYEARS, leg: [104, 104], leg2: [164, 70], foot: 96, foot2: 60 }], [], { tempo: [0.15, 0.9, 0.15, 0.9] }),
  'hanging-leg-raise': side({ at: ['wrist', 0, 214], lean: 0, leg: [2, -2], foot: -30, arm: [180, 180] }, { lean: -26, curl: 20, leg: [92, 92], foot: 70, arm: [174, 174] }, [rail([0, 218]), post([-3, 218], [-46, 218], [-46, 0])]),
  'reverse-crunch': side({ ...TABLE, at: ['shoulder', -48, 11] }, { lean: -128, curl: 40, leg: [226, 140], foot: 130 }),
  'lying-leg-raise': side({ ...BACKFLAT, leg: [98, 98], foot: 88 }, { leg: [180, 180], foot: 172 }),
  'v-up': side({ ...BACKFLAT, arm: [270, 270], leg: [90, 90], foot: 60 }, { lean: -44, curl: 26, head: 4, arm: [118, 122], leg: [136, 136], foot: 112 }),
  'dumbbell-side-bend': wide({ arm: [4, 2], arm2: [30, -30] }, { curl: 34, arm: [-8, -8], arm2: [62, -40] }, [dumbbell(false, 'near')]),
  'seated-dumbbell-side-bend': wide({ ...FSIT, arm: [4, 2], arm2: [30, -30] }, { curl: 34, arm: [-8, -8], arm2: [62, -40] }, [...FBENCH, dumbbell(false, 'near')]),
  'russian-twist': front({ at: ['pelvis', 0, 18], lean: -6, leg: [158, 12, 45, 24], arm: { to: [-30, 34], depth: [20, 20] }, arm2: { to: [40, 30], depth: [20, 20] } }, { lean: 6, arm: { to: [40, 30], depth: [20, 20] }, arm2: { to: [-30, 34], depth: [20, 20] } }),
  'dumbbell-woodchop': front({ at: ['ankles', 0, 8], leg: [12, 10], lean: -6, arm: { to: [-24, 170], bend: -1 }, arm2: { to: [28, 168], bend: -1 } }, { lean: 14, leg: [18, 8], arm: { to: [28, 98] }, arm2: { to: [-24, 98] } }, [dumbbell(true, 'near')]),
  'bird-dog': side({ ...FOURS, at: ['pelvis', 0, 48], arm: { to: [48, 5] }, arm2: { to: [48, 5] }, leg2: [0, -90], foot2: -160 }, { arm2: { to: [102, 62] }, leg: [-92, -92], foot: -92 }),
  'dead-bug': side({ ...TABLE, arm: [180, 180], arm2: [180, 180], leg2: curlUpLegs, foot2: 90 }, { arm2: [262, 264], leg: [100, 98], foot: 90 }),
  'hollow-hold': side({ ...BACKFLAT, arm: [268, 270], leg: [90, 90], foot: 60 }, { lean: -84, curl: 24, head: 6, arm: [250, 252], leg: [104, 104], foot: 76 }, [], HOLD),
  'l-sit': side({ at: ['pelvis', 0, 103], lean: 0, leg: [10, -4], foot: -20, arm: { to: [3, 102] } }, { at: ['pelvis', 0, 107], lean: 2, leg: [92, 92], foot: 72, arm: { to: [3, 102] } }, [post([3, 95], [3, 0]), rail([3, 98])], HOLD),
  'plank': side({ at: ['pelvis', 86, 20], lean: 73, curl: 4, head: -8, leg: { ball: [0, 1] }, foot: -78, arm: { to: [158, 5] } }, { at: ['pelvis', 84, 33], lean: 88, curl: 0, foot: -74, arm: { to: [158, 5] } }, [], HOLD),
  'side-plank': front({ at: ['pelvis', 0, 17], lean: -47, head: -10, leg: [84, 84], leg2: [-88, -88], arm: [70, 80, 20, 10], arm2: [0, 88] }, { at: ['pelvis', 0, 36], lean: -72, leg: [70, 70], leg2: [-75, -75] }, [], HOLD),
  'ab-wheel': side({ at: ['knee', 0, 5], lean: 78, curl: 20, head: -8, leg: [-14, -92], foot: -150, arm: { to: [54, 12] } }, { lean: 78, curl: 6, leg: [-52, -92], arm: { to: [128, 12] } }, [wheel(11)]),

  /* carries and conditioning */
  'farmer-carry': walk([0, 2], DBS),
  'kettlebell-farmer-carry': walk([0, 2], [kettlebell()]),
  'overhead-carry': walk([178, 180], [dumbbell(false, 'near')], [-14, 10]),
  'suitcase-carry': walk([0, 2], [dumbbell(true, 'near')], [-14, 12]),
  'burpee': steps([
    { at: ['pelvis', 0, 93], lean: 2, head: 0, arm: { to: [4, 88] }, leg: { ball: [12, 1] }, foot: 0 },
    { at: ['pelvis', -10, 62], lean: 34, head: -8, arm: { to: [24, 56] }, leg: { ball: [12, 1] }, foot: -14 },
    { at: ['pelvis', -14, 35], lean: 62, head: -20, arm: { to: [36, 5] }, leg: { ball: [12, 1] }, foot: -38 },
    { at: ['pelvis', -12, 44], lean: 68, head: -12, arm: { to: [37, 5] }, leg: { ball: [-40, 10] }, foot: -64 },
    { at: ['pelvis', -8, 42], lean: 72, head: -8, arm: { to: [38, 5] }, leg: { ball: [-92, 1] }, foot: -70 },
    { at: ['pelvis', -1, 20], lean: 87, head: -10, arm: { to: [38, 5] }, leg: { ball: [-92, 1] }, foot: -84 },
    { at: ['pelvis', -8, 42], lean: 72, head: -8, arm: { to: [38, 5] }, leg: { ball: [-92, 1] }, foot: -70 },
    { at: ['pelvis', -12, 44], lean: 68, head: -12, arm: { to: [37, 5] }, leg: { ball: [-40, 10] }, foot: -64 },
    { at: ['pelvis', -14, 35], lean: 62, head: -20, arm: { to: [36, 5] }, leg: { ball: [12, 1] }, foot: -38 },
    { at: ['pelvis', -6, 78], lean: 24, head: -4, arm: { to: [48, 96] }, leg: { ball: [12, 1] }, foot: 0 },
    { at: ['pelvis', 0, 114], lean: 0, head: 0, arm: { to: [10, 214] }, leg: { ball: [14, 22] }, foot: -42 },
    { at: ['pelvis', 0, 93], lean: 2, head: 0, arm: { to: [4, 88] }, leg: { ball: [12, 1] }, foot: 0 },
  ], [], { loop: true, tempo: [0, 5.2, 0, 0] }),
  'mountain-climber': steps(CLIMB.map(([leg, foot], i) => ({
    at: ['pelvis', 0, 44], lean: 70, head: -8, arm: { to: [47, 5] }, flat: true, leg, foot, leg2: CLIMB[4 - i][0], foot2: CLIMB[4 - i][1],
  })), [], QUICK),
  'jumping-jack': front({ at: ['floor', 0, 8], leg: [2, 2], arm: [8, 6] }, { leg: [22, 22], arm: [164, 170] }, [], { tempo: [0.05, 0.5, 0.05, 0.5] }),
  'squat-jump': steps([
    { at: ['pelvis', 0, 93], lean: 3, arm: [4, 10], leg: { ball: [12, 1] }, foot: 0 }, { at: ['pelvis', -30, 46], lean: 40, arm: [-36, -20], leg: { ball: [12, 1] }, foot: 0 },
    { at: ['pelvis', 0, 117], lean: 0, arm: [150, 160], leg: { ball: [14, 26] }, foot: -44 }, { at: ['pelvis', 0, 93], lean: 3, arm: [4, 10], leg: { ball: [12, 1] }, foot: 0 }], [], { loop: true, tempo: [0, 2.4, 0, 0] }),
  'dumbbell-thruster': steps([
    { at: FEET, over: [44, 0, 5], leg: DEEP, arm: [40, 172], head: -14 }, { at: FEET, over: [44, 0, 4], leg: [-1, -5, 5, 5], arm: [70, 176], head: 0 }, { at: FEET, over: [44, 0, 4], leg: [-1, -5, 5, 5], arm: [178, 180], head: 0 }], DBS),
  'kettlebell-thruster': steps([
    { at: FEET, over: [44, 0, 5], leg: DEEP, arm: [40, 172], head: -14 }, { at: FEET, over: [44, 0, 4], leg: [-1, -5, 5, 5], arm: [70, 176], head: 0 }, { at: FEET, over: [44, 0, 4], leg: [-1, -5, 5, 5], arm: [178, 180], head: 0 }], [kettlebell('rack')]),

  /* calves */
  'bodyweight-calf-raise': side({ at: ['ball', 12, 1], lean: 0, leg: [1, -1], foot: 0, leg2: [-4, -70], foot2: -70, arm: { to: [44, 112] } }, { foot: -40 }, [wall(50)]),
  'double-leg-calf-raise': side({ at: ['ball', 12, 1], lean: 0, leg: [1, -1], foot: 0, arm: { to: [44, 112] }, arm2: [0, 4] }, { foot: -40 }, [wall(50)]),
  'single-leg-deficit-calf-raise': side({ at: ['ball', 12, 21], lean: 0, leg: [1, -1], foot: 18, leg2: [-4, -70], foot2: -70, arm: { to: [44, 128] } }, { foot: -36 }, [wall(50), box(6, 46, 20)]),
  'standing-calf-raise': side({ at: ['ball', 12, 11], lean: 0, leg: [1, -1], foot: 18, arm: { on: [44, 16] } }, { foot: -36 }, [box(6, 34, 10), moving(j => [j.spine([57, -11]), j.spine([57, 14])], 'fm-pad', 'top'), post([40, 200], [40, 0]), moving(j => [j.spine([57, 12]), [40, j.spine([57, 12])[1]]], 'fm-post')]),
  'dumbbell-calf-raise': side({ at: ['ball', 12, 11], lean: 0, leg: [1, -1], foot: 18, arm: [0, 2] }, { foot: -36 }, [box(6, 34, 10), ...DBS]),
  'standing-barbell-calf-raise': side({ at: ['ball', 12, 1], lean: 2, leg: [1, -1], foot: 0, arm: onBack }, { foot: -38 }, BARBACK),
  'rocking-standing-calf-raise': side({ at: ['ball', 12, 3], lean: 0, leg: [-2, -4], foot: 14, arm: onBack }, { lean: 4, leg: [2, 0], foot: -38 }, BARBACK),
  'smith-calf-raise': side({ at: ['ball', 12, 7], lean: 0, leg: [1, -1], foot: 14, arm: onBack }, { foot: -36 }, [box(6, 30, 6), guide(-10), barbell(BACKBAR, 16), barEnd(BACKBAR)]),
  'leg-press-calf-raise': side({ at: ['pelvis', 0, 44], lean: -48, head: 8, arm: [30, 60], leg: [126, 126], foot: 52 }, { foot: 8 },
    [pad([-6, 33], [12, 30]), pad([-10, 36], [-50, 72]), post([-20, 40], [-20, 2]), post([16, 28], [92, 122]), moving(j => [add(j.near.ankle, add([-2, 26], [j.near.foot < 30 ? 2 : -2, 0])), add(j.near.ankle, [28, -8])], 'fm-pad')]),
  'seated-calf-raise': seated([[26, 70], [26, 74]], [...STOOL, box(42, 62, 7), moving(j => [add(j.near.knee, [-9, 9]), add(j.near.knee, [6, 9])], 'fm-pad', 'top')], { at: ['pelvis', 0, 51], leg: { ball: [50, 8] }, foot: 18 }, { leg: { ball: [50, 8] }, foot: -26 }),
  'barbell-seated-calf-raise': seated([[26, 62], [26, 66]], [bench(-60, 30, 43), barbell(j => add(j.near.knee, [-4, 11]), 18), barEnd(j => add(j.near.knee, [-4, 11]))], { at: ['pelvis', 0, 53], leg: { ball: [50, 1] }, foot: 0 }, { leg: { ball: [50, 1] }, foot: -30 }),
  'seated-one-leg-dumbbell-calf-raise': seated([[26, 70], [26, 74]], [bench(-60, 30, 43), upright(j => add(j.near.knee, [-4, 24]), 0, 0)], { at: ['pelvis', 0, 53], leg: { ball: [50, 1] }, foot: 0, leg2: { ball: [50, 1] }, foot2: 0 }, { leg: { ball: [50, 1] }, foot: -30 }),
}
MOVES['goblet-cossack-squat'] = { ...MOVES['cossack-squat'], gear: [upright('hands', 0, 4)] }
MOVES['dumbbell-kickback'] = { ...MOVES['dumbbell-kickback'], frames: MOVES['dumbbell-kickback'].frames.map((f, i) => ({ ...f, arm: i ? [-84, -80] : [-84, 6] })) as Frame[] }

for (const id of ABOVE) MOVES[id] = { ...MOVES[id], above: true }

export const moveOf = (id: string): Move | undefined => {
  const m = MOVES[id]
  return m && { ...m, frames: even(m.frames) }
}
