/** The equipment, drawn from the joints it is held by. A `line` is stroked, a `block` is filled. */
import { bodyShapes, smooth, type View } from './body'
import { add, ball, between, joints, turn, type Frame, type Joints, type P, type Side } from './rig'
import type { Muscle } from '../../types'

export interface Line { d: string; className: string; muscle?: Muscle }
interface Piece { points: P[]; className: string; closed?: boolean }
/** Drawn behind the body, between the body and the arms, or in front of everything. */
export type Layer = 'back' | 'mid' | 'top'
export type Gear = (j: Joints) => { layer: Layer; pieces: Piece[] }

const round = (v: number) => Math.round(v * 10) / 10
const path = (p: Piece) => (p.closed && p.points.length > 8 ? smooth(p.points) : `M${p.points.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}${p.closed ? 'Z' : ''}`)
const circle = ([x, y]: P, r: number, className: string): Piece => ({ className, closed: true, points: Array.from({ length: 12 }, (_, i): P => add([x, y], turn([r, 0], i * 30))) })
const line = (className: string, ...points: P[]): Piece => ({ className, points })
/** A box `w` by `h` round a point, turned by `deg`. */
const block = (at: P, w: number, h: number, deg: number, className = 'fm-iron'): Piece =>
  ({ className, closed: true, points: ([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as P[]).map(p => add(at, turn(p, deg))) })
const angle = (a: P, b: P) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
const midway = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
/** The palm, a little past the wrist. */
const palm = (s: Side): P => add(s.wrist, turn([5, 0], angle(s.elbow, s.wrist) + s.hand))
const apart = (j: Joints) => Math.hypot(j.near.wrist[0] - j.far.wrist[0], j.near.wrist[1] - j.far.wrist[1]) > 0.5
const hands = (j: Joints, only?: 'near' | 'far'): Side[] => (only ? [j[only]] : apart(j) ? [j.far, j.near] : [j.near])

type Spot = P | 'hand' | 'hands' | 'foot' | 'ankle' | 'knee' | ((j: Joints) => P)
const spot = (s: Spot, j: Joints): P => (typeof s === 'function' ? s(j) : typeof s !== 'string' ? s
  : s === 'hand' ? palm(j.near) : s === 'hands' ? midway(palm(j.near), palm(j.far)) : s === 'foot' ? ball(j.near) : j.near[s])

const plates = (at: P, r: number): Piece[] => [circle(at, r, 'fm-plate'), circle(at, r * 0.72, 'fm-ring')]
/** A barbell seen end on, in the hands or at a point. */
export const barbell = (at: Spot = 'hand', r = 22.5): Gear => j => ({ layer: 'back', pieces: plates(spot(at, j), r) })
export const barEnd = (at: Spot = 'hand'): Gear => j => ({ layer: 'top', pieces: [circle(spot(at, j), 2.4, 'fm-bar')] })
/** A barbell seen from the front, through both hands or across the body at a point. */
export const longBar = (at: Spot = 'hands', layer: Layer = 'top', half = 62): Gear => j => {
  const [x, y] = spot(at, j)
  return { layer, pieces: [line('fm-rod', [x - half, y], [x + half, y]), ...[-1, 1].flatMap(m => [block([x + m * (half - 8), y], 5, 38, 0), block([x + m * (half - 2), y], 4, 26, 0)])] }
}
/** A dumbbell: its handle runs across the forearm (`flat`), or points at the viewer. */
export const dumbbell = (flat = false, only?: 'near' | 'far', tilt = 0): Gear => j => ({
  layer: 'top',
  pieces: hands(j, only).flatMap(s => {
    const p = palm(s), a = angle(s.elbow, s.wrist) + 90 + tilt
    return flat ? [line('fm-rod', add(p, turn([-8, 0], a)), add(p, turn([8, 0], a))), ...[-9, 9].map(o => block(add(p, turn([o, 0], a)), 6.5, 13, a))] : [circle(p, 7.4, 'fm-iron'), circle(p, 2.2, 'fm-bar')]
  }),
})
/** One dumbbell held upright by its top end, or at a point. */
export const upright = (at: Spot = 'hands', deg = 0, drop = 8): Gear => j => {
  const p = add(spot(at, j), turn([0, -drop], deg)), end = (o: number) => block(add(p, turn([0, o], deg)), 17, 8, deg)
  return { layer: 'top', pieces: [line('fm-rod', add(p, turn([0, -9], deg)), add(p, turn([0, 9], deg))), end(-10), end(10)] }
}
/** A kettlebell: hanging, or `along` the forearm for a swing or a rack. */
export const kettlebell = (how: 'hang' | 'along' | 'rack' = 'hang', only?: 'near' | 'far', at?: Spot): Gear => j => ({
  layer: 'top',
  pieces: (at ? [j.near] : hands(j, only)).flatMap(s => {
    const p = at ? spot(at, j) : palm(s), a = angle(s.elbow, s.wrist)
    const d: P = how === 'hang' ? [0, -1] : how === 'along' ? turn([1, 0], a) : turn([1, 0], a + 205)
    const c = add(p, d, 12.5), n: P = [-d[1], d[0]]
    return [line('fm-loop', add(add(p, d, 7), n, -5), add(p, n, -5), add(p, n, 5), add(add(p, d, 7), n, 5)), circle(c, 9, 'fm-iron')]
  }),
})
/** A cable from its pulley to the hand, foot or a point, with the post the pulley sits on. */
export const cable = (from: P, to: Spot = 'hand', post = true): Gear => j => ({
  layer: 'back',
  pieces: [...(post ? [line('fm-post', [from[0], 0], [from[0], Math.max(from[1] + 6, 60)])] : []), circle(from, 4, 'fm-iron'), line('fm-cable', from, spot(to, j))],
})
/** The bar or rope end on a cable, across the hand. */
export const handle = (long = 9, only?: 'near' | 'far'): Gear => j => ({ layer: 'top', pieces: hands(j, only).map(s => { const p = palm(s), a = angle(s.elbow, s.wrist) + 90; return line('fm-rod', add(p, turn([-long, 0], a)), add(p, turn([long, 0], a))) }) })
/** A pad from one point to another. */
export const pad = (a: P, b: P, layer: Layer = 'back'): Gear => () => ({ layer, pieces: [line('fm-pad', a, b)] })
export const post = (...points: P[]): Gear => () => ({ layer: 'back', pieces: [line('fm-post', ...points)] })
/** A flat bench from `x0` to `x1`, its top at `y`. */
export const bench = (x0: number, x1: number, y = 43): Gear => () => ({ layer: 'back', pieces: [line('fm-post', [x0 + 12, y - 5], [x0 + 12, 2]), line('fm-post', [x1 - 12, y - 5], [x1 - 12, 2]), line('fm-pad', [x0 + 3, y - 3.5], [x1 - 3, y - 3.5])] })
export const box = (x0: number, x1: number, h: number): Gear => () => ({ layer: 'back', pieces: [{ className: 'fm-block', closed: true, points: [[x0, 0], [x1, 0], [x1, h], [x0, h]] }] })
export const wall = (x: number, h = 190): Gear => () => ({ layer: 'back', pieces: [line('fm-wall', [x, 0], [x, h])] })
/** A fixed bar seen end on. */
export const rail = (at: P): Gear => () => ({ layer: 'top', pieces: [circle(at, 2.4, 'fm-bar')] })
/** A fixed bar seen from the front. */
export const crossbar = (y: number, half: number, layer: Layer = 'back'): Gear => () => ({ layer, pieces: [line('fm-rod', [-half, y], [half, y])] })
/** The upright a Smith machine's bar runs on. */
export const guide = (x: number, top = 200): Gear => () => ({ layer: 'back', pieces: [line('fm-wall', [x, 0], [x, top])] })
/** A machine's arm from its pivot to whatever it carries, with a padded roller at the end. */
export const lever = (pivot: P, to: Spot, roller = 4.5, off: P = [0, 0]): Gear => j => { const p = add(spot(to, j), off); return { layer: 'back', pieces: [line('fm-post', pivot, p), circle(pivot, 4, 'fm-iron'), ...(roller ? [circle(p, roller, 'fm-iron')] : [])] } }
/** A thing that moves with the body: a pad, a sled or a rope, given from the joints. */
export const moving = (make: (j: Joints) => P[], className = 'fm-pad', layer: Layer = 'back'): Gear => j => ({ layer, pieces: [line(className, ...make(j))] })
/** Held on the far side of the body. */
export const behind = (g: Gear): Gear => j => ({ ...g(j), layer: 'back' })
export const wheel = (r: number): Gear => j => ({ layer: 'top', pieces: [circle(j.near.wrist, r, 'fm-plate'), circle(j.near.wrist, 2.4, 'fm-bar')] })

/** An exercise's animation. */
export interface Move {
  view: View
  /** Two or more positions, from the start of a rep to its far end. */
  frames: Frame[]
  gear?: Gear[]
  /** Seconds: at the start, going out, at the far end, coming back. */
  tempo?: readonly [number, number, number, number]
  /** Goes round and round instead of out and back. */
  loop?: boolean
  /** Seen from above, so there is no floor line. */
  above?: boolean
  /** The arms are drawn behind the body. */
  armsBehind?: boolean
}

/** Every line of a move at a point in the rep, back to front. The same lines come back in the same order each time. */
export function draw(move: Move, s: number): Line[] {
  const j = joints(between(move.frames, s, move.loop), move.view !== 'side'), [far, body, arms] = bodyShapes(j, move.view)
  const gear = (move.gear ?? []).map(g => g(j)), on = (layer: Layer): Line[] => gear.filter(g => g.layer === layer).flatMap(g => g.pieces.map(p => ({ d: path(p), className: p.className })))
  const skin = (list: typeof body): Line[] => list.map(x => ({ d: smooth(x.points), className: x.muscle ? 'fm-m' : x.far ? 'fm-far' : 'fm-skin', muscle: x.muscle }))
  // The arm crosses the body, so a thin gap in the ground's own colour keeps its outline.
  const front = [...arms.filter(x => x.cut).map(x => ({ d: smooth(x.points), className: 'fm-gap' })), ...skin(arms)]
  return [...on('back'), ...skin(far), ...(move.armsBehind ? [...skin(arms), ...skin(body)] : [...skin(body), ...on('mid'), ...front]), ...on('top')]
}

/** The smallest box that holds the whole rep: left, bottom, width, height. */
export function frameBox(move: Move): [number, number, number, number] {
  let x0 = Infinity, x1 = -Infinity, y0 = 0, y1 = -Infinity
  for (let i = 0; i <= 24; i++) {
    const j = joints(between(move.frames, i / 24, move.loop), move.view !== 'side')
    const points = [...bodyShapes(j, move.view).flat().flatMap(s => s.points), ...(move.gear ?? []).flatMap(g => g(j).pieces.flatMap(p => p.points))]
    for (const [x, y] of points) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  }
  return [x0 - 5, y0 - 4, x1 - x0 + 10, y1 - y0 + 9]
}
