/**
 * The lifter's joints. Lengths are centimetres, y is up and the floor is 0. Seen from the side the lifter faces
 * +x; seen from the front or the back, x is across the body. A limb's angle is measured from hanging straight
 * down: 90 is level, forward (or out to the side), and 180 is overhead. Bones never change length: a limb that
 * also points towards the viewer (`depth`) only looks shorter.
 */
export type P = readonly [number, number]
type Bones = readonly [number, number]

export const ARM: Bones = [30, 26]
export const LEG: Bones = [43, 43]
export const SPINE = 50
/** The ankle above the sole, and the ball of the foot from the ankle. */
const BALL: P = [12, -7]
/** Half the width between the shoulders and between the hips, seen from the front. */
export const SHOULDERS = 17
export const HIPS = 9

const rad = (d: number) => (d * Math.PI) / 180
export const mix = (a: number, b: number, k: number) => a + (b - a) * k
export const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k]
/** `d` degrees from hanging straight down. */
export const down = (d: number): P => [Math.sin(rad(d)), -Math.cos(rad(d))]
export const turn = ([x, y]: P, d: number): P => [x * Math.cos(rad(d)) - y * Math.sin(rad(d)), x * Math.sin(rad(d)) + y * Math.cos(rad(d))]
const cos = (d: number) => Math.cos(rad(d))

/** Two angles, and how far each bone points at the viewer. */
export type Angles = readonly [number, number] | readonly [number, number, number, number]
/** Where the hand or ankle is: a point in the room, or `on` the body as [along the spine, out from it]. */
export interface Reach { to?: P; on?: P; ball?: P; bend?: number; depth?: P }
export type Limb = Angles | Reach

export interface Frame {
  /** The joint that stays put, and where. `floor` puts the lower foot down, and `grip` the hands, with the pelvis over an x. */
  at: readonly [string, number, number]
  /** Leans the body so that this point, [up the spine, out from it], is over an x. Used in place of `lean`. */
  over?: readonly [number, number, number]
  /** The pelvis from upright: forward from the side, to the figure's left (+x) from the front. */
  lean?: number
  /** How far the spine rounds between the pelvis and the shoulders. */
  curl?: number
  /** The head against the shoulders, forward. */
  head?: number
  /** Shoulders lifted towards the ears. */
  shrug?: number
  arm: Limb; arm2?: Limb
  leg: Limb; leg2?: Limb
  /** The palm bent forward at the wrist. `flat` lays both palms on the ground instead. */
  hand?: number; flat?: boolean
  /** The sole against the floor: heel up is negative. Left out, a free foot stays square to its shin. */
  foot?: number; foot2?: number
}

export interface Side { shoulder: P; elbow: P; wrist: P; hip: P; knee: P; ankle: P; foot: number; hand: number }
export interface Joints {
  spine: (p: P) => P
  /** The angle of the spine at the shoulders. */
  chest: number
  head: number
  near: Side; far: Side
  /** The largest distance between a hand or foot and the point it had to reach. */
  miss: number
}

const isAngles = (l: Limb): l is Angles => Array.isArray(l)

/** Gives every frame of a move the same shape, so any two can be mixed: what one leaves out is taken from its neighbours or is 0. */
export function even(frames: Frame[]): Frame[] {
  const limb = (l: Limb, all: Limb[]): Limb => {
    if (isAngles(l)) return [l[0], l[1], l[2] ?? 0, l[3] ?? 0]
    const bend = l.bend ?? (all.find(x => !isAngles(x) && x.bend !== undefined) as Reach | undefined)?.bend
    return { ...l, depth: l.depth ?? [0, 0], ...(bend === undefined ? {} : { bend }) }
  }
  const has = (k: keyof Frame) => frames.some(f => f[k] !== undefined)
  const arms = frames.flatMap(f => [f.arm, f.arm2 ?? f.arm]), legs = frames.flatMap(f => [f.leg, f.leg2 ?? f.leg])
  return frames.map(f => ({
    ...f, lean: f.lean ?? 0, curl: f.curl ?? 0, head: f.head ?? 0, shrug: f.shrug ?? 0, hand: f.hand ?? 0,
    arm: limb(f.arm, arms), leg: limb(f.leg, legs),
    ...(has('arm2') && { arm2: limb(f.arm2 ?? f.arm, arms) }), ...(has('leg2') && { leg2: limb(f.leg2 ?? f.leg, legs) }),
    ...(has('foot') && { foot: f.foot ?? 0 }), ...(has('foot2') && { foot2: f.foot2 ?? f.foot ?? 0 }),
  }))
}

/** Numbers between two frames of the same shape. `k` runs 0 to 1. */
function blend<T>(frames: T[], s: number, loop: boolean): T {
  if (typeof frames[0] === 'number') return curve(frames as number[], s, loop) as T
  if (Array.isArray(frames[0])) return (frames as unknown[][])[0].map((_, i) => blend((frames as unknown[][]).map(f => f[i]), s, loop)) as T
  if (frames[0] && typeof frames[0] === 'object') {
    const keys = Object.keys(frames[0]) as (keyof T)[]
    return Object.fromEntries(keys.map(k => [k, blend(frames.map(f => f[k]), s, loop)])) as T
  }
  return frames[0]
}
/** A smooth line through the values that never overshoots one, so a planted foot stays planted. */
function curve(v: number[], s: number, loop: boolean): number {
  const n = v.length - 1
  if (n < 1) return v[0]
  const x = Math.min(Math.max(s, 0), 1) * n, i = Math.min(Math.floor(x), n - 1), t = x - i
  if (n === 1) return mix(v[0], v[1], t)
  const step = (j: number) => v[j + 1] - v[j]
  const slope = (j: number) => {
    if (!loop && (j === 0 || j === n)) return 0
    const a = step((j - 1 + n) % n), b = step(j % n)
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  }
  const t2 = t * t, t3 = t2 * t
  return (2 * t3 - 3 * t2 + 1) * v[i] + (t3 - 2 * t2 + t) * slope(i) + (3 * t2 - 2 * t3) * v[i + 1] + (t3 - t2) * slope(i + 1)
}
/** The frame at a point in the rep. In a loop the last frame is the first one again. */
export const between = (frames: Frame[], s: number, loop = false): Frame => blend(frames, s, loop)

/** A point `u` up a rounding spine and `v` in front of it. */
function spineOf(root: P, lean: number, curl: number, shrug: number) {
  return ([u, v]: P): P => {
    const from = 4, k = Math.min(Math.max((u - from) / (SPINE - from), 0), 1), angle = lean + curl * k
    let p = root
    const start: P = [Math.sin(rad(lean)), Math.cos(rad(lean))]
    p = add(p, start, Math.min(u, from))
    if (u > from) {
      const len = SPINE - from, c = rad(curl)
      const run = (a: number): P => (Math.abs(c) < 1e-4
        ? [Math.sin(rad(lean)) * len * a, Math.cos(rad(lean)) * len * a]
        : [(len / c) * (Math.cos(rad(lean)) - Math.cos(rad(lean) + c * a)), (len / c) * (Math.sin(rad(lean) + c * a) - Math.sin(rad(lean)))])
      p = add(p, run(k))
      const over = Math.max(u - SPINE, 0) + (u > 40 ? shrug * Math.min((u - 40) / 10, 1) : 0)
      p = add(p, [Math.sin(rad(angle)), Math.cos(rad(angle))], over)
    }
    return add(p, [Math.cos(rad(angle)), -Math.sin(rad(angle))], v)
  }
}

/** The middle joint of a limb between two points, on the side `bend` says, and how far short the limb falls. */
function solve(a: P, b: P, [l1, l2]: Bones, bend: number): { mid: P; end: P; miss: number } {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1e-6
  const reach = Math.min(Math.max(d, Math.abs(l1 - l2) + 1e-6), l1 + l2 - 1e-6), n: P = [dx / d, dy / d]
  const along = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach), off = Math.sqrt(Math.max(0, l1 * l1 - along * along))
  return { mid: add(add(a, n, along), [-n[1], n[0]], off * bend), end: add(a, n, reach), miss: Math.abs(d - reach) }
}
const seen = (bones: Bones, d: P): Bones => [bones[0] * cos(d[0]), bones[1] * cos(d[1])]

/** Every joint of one frame. `front` puts the two sides of the body next to each other. */
export function joints(f: Frame, front: boolean): Joints {
  if (f.over) return balanced(f, f.over, front)
  const lean = f.lean ?? 0, curl = f.curl ?? 0, shrug = f.shrug ?? 0
  const out = (side: number, of: number): P => (front ? [0, side * of] : [0, 0])
  const angled = (from: P, l: Angles, bones: Bones, side: number): [P, P] => {
    const [a, b, da = 0, db = 0] = l, [l1, l2] = seen(bones, [da, db]), m = front ? side : 1
    const flip = (d: P): P => [d[0] * m, d[1]]
    const mid = add(from, flip(down(a)), l1)
    return [mid, add(mid, flip(down(b)), l2)]
  }
  const footOf = (l: Limb, foot: number | undefined, fixed: boolean) => foot ?? (isAngles(l) && !fixed && !front ? l[1] : 0)

  const build = (root: P) => {
    const spine = spineOf(root, lean, curl, shrug)
    let miss = 0
    const side = (m: number, arm: Limb, leg: Limb, foot: number | undefined): Side => {
      const shoulder = spine(add([SPINE - 2, 0], out(m, SHOULDERS))), hip = spine(out(m, HIPS))
      const limb = (from: P, l: Limb, bones: Bones, bend: number): [P, P] => {
        if (isAngles(l)) return angled(from, l, bones, m)
        const mirror = front ? m : 1
        const point: P = l.ball ? add([l.ball[0] * mirror, l.ball[1]], turn(BALL, foot ?? 0), -1) : l.on ? spine([l.on[0], l.on[1] * mirror]) : [(l.to as P)[0] * mirror, (l.to as P)[1]]
        const r = solve(from, point, seen(bones, l.depth ?? [0, 0]), (l.bend ?? bend) * mirror)
        miss = Math.max(miss, r.miss)
        return [r.mid, r.end]
      }
      const [elbow, wrist] = limb(shoulder, arm, ARM, front ? 1 : -1), [knee, ankle] = limb(hip, leg, LEG, 1)
      const fore = (Math.atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]) * 180) / Math.PI
      return { shoulder, elbow, wrist, hip, knee, ankle, hand: f.flat ? -4 - fore : f.hand ?? 0, foot: footOf(leg, foot, f.at[0] === 'ankle' || f.at[0] === 'ball') }
    }
    const near = side(1, f.arm, f.leg, f.foot), far = side(-1, f.arm2 ?? f.arm, f.leg2 ?? f.leg, f.foot2 ?? f.foot)
    return { spine, near, far, miss }
  }

  const [name, x, y] = f.at
  const spot = (b: ReturnType<typeof build>): P => {
    if (name === 'pelvis') return b.spine([0, 0])
    if (name === 'ball') return add(b.near.ankle, turn(BALL, b.near.foot))
    if (name === 'floor') return [b.spine([0, 0])[0], Math.min(b.near.ankle[1], b.far.ankle[1])]
    if (name === 'grip') return [b.spine([0, 0])[0], b.near.wrist[1]]
    if (name === 'ankles') return [(b.near.ankle[0] + b.far.ankle[0]) / 2, b.near.ankle[1]]
    return b.near[name as 'wrist']
  }
  // The fixed joint hangs off limbs given as angles, so one pass finds where the pelvis has to be.
  const first = spot(build([0, 0])), b = build([x - first[0], y - first[1]])
  return { ...b, chest: lean + curl, head: lean + curl + (f.head ?? 0) }
}
function balanced(f: Frame, [u, v, x]: readonly [number, number, number], front: boolean): Joints {
  const at = (lean: number) => joints({ ...f, over: undefined, lean }, front)
  let lo = -40, hi = 95
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (at(m).spine([u, v])[0] > x) hi = m; else lo = m }
  return at((lo + hi) / 2)
}
export const ball = (s: Side): P => add(s.ankle, turn(BALL, s.foot))
