/** The skin and the muscles, drawn on the joints. Every point is [how far along its bone, how far out from it]. */
import type { Muscle } from '../../types'
import { add, ARM, ball, down, LEG, mix, turn, type Joints, type P, type Side } from './rig'

export type View = 'side' | 'front' | 'back'
/** One closed outline. `far` is a limb on the other side of the body. */
export interface Shape { points: P[]; muscle?: Muscle; far?: boolean; cut?: boolean }

type Bone = 'spine' | 'thigh' | 'shank' | 'upper' | 'fore'
type Outline = { front: P[]; back: P[] }
type Placed = readonly [Muscle, Bone, P[]]

/** A bone's own axes: the first number runs along it, the second out to the front of the body. */
function along(from: P, to: P, rest: number) {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1e-6, d: P = [(to[0] - from[0]) / len, (to[1] - from[1]) / len], k = len / rest
  return ([u, v]: P): P => [from[0] + d[0] * u * k - d[1] * v, from[1] + d[1] * u * k + d[0] * v]
}
const outline = (o: Outline): P[] => [...o.front, ...o.back.map(([u, v]): P => [u, -v]).reverse()]

const THIGH: Outline = {
  front: [[-5, 7.6], [2, 9.1], [12, 10], [22, 9.3], [32, 7.3], [39, 5.9], [44, 5.9], [48, 3.4]],
  back: [[-6, 2], [1, 7.4], [12, 9], [22, 7.9], [32, 6.2], [39, 5.3], [44, 4.9], [48, 2.8]],
}
const SHANK: Outline = {
  front: [[-5, 3.4], [-1, 5.7], [5, 5.3], [14, 4.5], [26, 3.7], [36, 3.1], [43, 3.4], [47, 3]],
  back: [[-5, 2.8], [0, 4.7], [6, 6.3], [13, 7.6], [20, 6.8], [28, 4.6], [35, 3.1], [41, 3], [47, 4]],
}
const TORSO: Outline = {
  front: [[-7, 4.5], [-2, 8.4], [5, 9.6], [14, 9.2], [22, 9.7], [30, 11.6], [37, 12.7], [44, 11.3], [50, 7.6], [55, 4.4]],
  back: [[-8, 1], [-3, 6.6], [3, 9.6], [9, 9.2], [15, 7.6], [22, 8.2], [31, 10.6], [40, 11.6], [47, 10], [53, 6.6], [57, 5]],
}
const UPPER: Outline = {
  front: [[-6, 2.5], [-3, 5.4], [3, 6.1], [10, 5.2], [18, 5.3], [25, 4.5], [31, 3.9], [34, 2]],
  back: [[-6, 2.5], [-3, 5.6], [3, 6.4], [10, 5.9], [18, 5.5], [25, 4.5], [31, 4], [34, 2]],
}
const FORE: Outline = {
  front: [[-4, 2.2], [0, 4], [6, 4.8], [13, 4], [20, 2.9], [26, 2.6], [30, 3.4], [34, 2.6]],
  back: [[-4, 2.2], [0, 4], [6, 4.4], [13, 3.7], [20, 2.7], [26, 2.4], [30, 3], [34, 2.2]],
}
const HEAD: P[] = [[-9.5, 2], [-9.8, 6.4], [-6, 8.2], [-3, 8.5], [-1, 9.9], [2, 8.9], [7, 8.7], [11.4, 5], [12.6, -1], [10.6, -6.6], [5, -9.4], [-1, -9], [-5.5, -6.6], [-8, -3]]
const FOOT: P[] = [[-6.2, -6.8], [-6.4, -3.6], [-4, 0.4], [-0.5, 2.5], [3.2, 1.8], [6.4, -1], [12, -3.4], [17.6, -4.5], [19.6, -6.2], [18.6, -7.9], [6, -8], [-4.6, -8]]

const SIDE_TORSO: Placed[] = [
  ['Core', 'spine', [[2, 8], [12, 8.3], [21, 8.8], [25, 9], [24.4, 5.2], [16, 4.6], [5, 4.2]]],
  ['Core', 'spine', [[4, 2.6], [14, 3], [24, 3.8], [26, 0.4], [20, -2], [10, -3], [4, -1.4]]],
  ['Back', 'spine', [[46, -6.8], [40, -10.6], [31, -9.7], [22, -7.4], [14, -6.6], [15, -4.4], [24, -2.6], [33, -2.2], [42, -2.4]]],
  ['Back', 'spine', [[13, -6.7], [8, -8.8], [5, -8.4], [6, -5], [12, -4.4]]],
  ['Traps', 'spine', [[56, -4], [52, -6.4], [48, -8.6], [48, -5], [52, -1.4]]],
  ['Chest', 'spine', [[47.5, 8], [43, 10.8], [37, 11.8], [31, 10.9], [27.5, 8.4], [28.5, 3.6], [34, 0.8], [41, 0.6], [47, 3]]],
]
const SIDE_THIGH: Placed[] = [
  ['Quads', 'thigh', [[3, 7.9], [12, 9], [22, 8.4], [31, 6.6], [37, 4.9], [36, 1.6], [28, 0.9], [14, 1.2], [4, 3.6]]],
  ['Hamstrings', 'thigh', [[9.4, -7.6], [15, -7.9], [22, -7], [31, -5.4], [39, -4.5], [38, -1.8], [28, -0.7], [17, -0.6], [10, -2.4]]],
]
const SIDE_SHANK: Placed[] = [
  ['Calves', 'shank', [[1, -3.6], [7, -5.5], [13, -6.7], [20, -5.8], [27, -3.5], [25, -1.4], [15, -0.6], [5, -0.8]]],
]
const SIDE_ARM: Placed[] = [
  ['Forearms', 'fore', [[1, 2.6], [6, 3.7], [13, 2.9], [21, 1.6], [20, -1.5], [13, -2.6], [6, -3.2], [1, -2.4]]],
  ['Triceps', 'upper', [[7, -4.9], [14, -4.8], [21, -4.2], [28, -3.1], [26, -0.9], [17, -0.5], [10, -0.9]]],
  ['Biceps', 'upper', [[9, 4.2], [17, 4.5], [25, 3.5], [27, 1.4], [18, 0.5], [11, 0.9]]],
  ['Rear Delts', 'upper', [[-4.4, -1.6], [-3, -4.5], [3, -5.4], [8, -4], [12, -0.8], [5, -1.7]]],
  ['Shoulders', 'upper', [[-4.4, 1.6], [-3, 4.3], [3, 5.1], [8, 3.3], [12, 0.8], [5, 1.7]]],
  ['Side Delts', 'upper', [[-4.8, 0], [-3, 1.4], [4, 1.3], [12.4, 0], [4, -1.3], [-3, -1.4]]],
]

/* Seen from the front or the back. A torso point is [up the spine, across]; a limb point is [along, towards the outside]. */
const WIDE: P[] = [[-8, 6], [-4, 14.4], [3, 16.6], [11, 14.8], [19, 13.6], [28, 15.4], [37, 17.6], [44, 18], [49, 14.6], [53, 7.4], [57, 5.4]]
const F_THIGH: Outline = { front: [[-6, 5], [1, 8.4], [12, 9.4], [24, 8.2], [35, 6.2], [42, 5.6], [47, 4]], back: [[2, 5], [8, 7.6], [18, 7.6], [29, 6.2], [38, 5.4], [43, 5.2], [47, 3.6]] }
const F_SHANK: Outline = { front: [[-4, 4], [1, 5.4], [9, 6.6], [18, 5.9], [29, 4.1], [38, 3.2], [43, 3.6], [47, 3]], back: [[-4, 4], [1, 5.2], [8, 6.3], [16, 6], [27, 4], [37, 3.1], [43, 3.6], [47, 3]] }
const F_HEAD: P[] = [[-9, 3.6], [-6, 6.4], [0, 8], [6, 7.8], [11, 4.8], [12.6, 0], [11, -4.8], [6, -7.8], [0, -8], [-6, -6.4], [-9, -3.6]]
const F_FOOT: P[] = [[3, 3.4], [-3, 4.6], [-6.6, 8], [-8, 7], [-8, -2.6], [-6, -4], [3, -3.6]]

const both = (list: [Muscle, P[]][]): Placed[] => list.flatMap(([m, p]) => [[m, 'spine', p], [m, 'spine', p.map(([u, v]): P => [u, -v])]] as Placed[])
const FRONT_TORSO: Placed[] = both([
  ['Traps', [[55.5, 5], [52.6, 8.6], [49.6, 14], [48.6, 9], [50, 4]]],
  ['Chest', [[47, 2], [47.6, 8], [45, 14], [39, 15], [33, 12.4], [30.4, 6.6], [31.4, 1]]],
  ['Core', [[28.6, 0.7], [28.4, 5.4], [20, 5.8], [11, 5.4], [2, 3.4], [0, 0.7]]],
  ['Core', [[28, 8], [30, 13.4], [21, 12.2], [12, 13], [6, 14], [8, 8.6], [18, 7.6]]],
  ['Abductors', [[4.6, 14.6], [1, 15.6], [-3.4, 14], [-1, 11.4], [3, 11.4]]],
])
const BACK_TORSO: Placed[] = both([
  ['Traps', [[57, 0.6], [55, 5], [51, 11.6], [48, 13.4], [44, 7.6], [34, 0.6]]],
  ['Back', [[45, 9.4], [44, 16], [37, 16.4], [28, 14], [18, 10.6], [13, 5], [22, 3.6], [32, 3.2]]],
  ['Back', [[31, 0.8], [22, 2.6], [12, 4.2], [7, 4], [8, 0.8]]],
  ['Glutes', [[5.6, 1], [6, 8], [3, 13.6], [-3, 14.6], [-8, 11.4], [-10, 5], [-7, 1]]],
])
const FRONT_LIMBS: Placed[] = [
  ['Quads', 'thigh', [[4, 6], [14, 7.8], [25, 6.9], [35, 4.8], [38, 0], [34, -3.6], [24, -3], [12, 0]]],
  ['Adductors', 'thigh', [[4, -2], [5, -4.6], [12, -6.4], [22, -6], [28, -4.8], [20, -3.6], [10, -0.8]]],
  ['Calves', 'shank', [[3, 4], [10, 5.4], [18, 4.6], [24, 2.6], [16, 2.2], [8, 2.6]]],
  ['Calves', 'shank', [[3, -4], [9, -5.2], [17, -4.8], [24, -2.6], [16, -2.2], [8, -2.6]]],
]
const BACK_LIMBS: Placed[] = [
  ['Hamstrings', 'thigh', [[10, 6.4], [20, 7], [32, 5], [40, 3.8], [38, 1.2], [26, 0.6], [12, 0.8]]],
  ['Hamstrings', 'thigh', [[10, -5.6], [20, -6.2], [32, -4.6], [40, -3.6], [38, -1.2], [26, -0.6], [12, -0.6]]],
  ['Calves', 'shank', [[2, 3.8], [9, 5.4], [17, 4.8], [24, 2.2], [20, 0.5], [6, 0.5]]],
  ['Calves', 'shank', [[2, -3.8], [9, -5.2], [17, -4.8], [24, -2.2], [20, -0.5], [6, -0.5]]],
]
const FRONT_ARM: Placed[] = [
  ['Forearms', 'fore', [[1, 3], [7, 3.9], [14, 3], [21, 1.6], [20, -1.6], [13, -2.8], [6, -3.4], [1, -2.6]]],
  ['Triceps', 'upper', [[8, -4.6], [16, -5.3], [25, -4.2], [28, -2.8], [25, -1.8], [17, -2.4], [10, -2.2]]],
  ['Biceps', 'upper', [[9, 3], [17, 3.8], [25, 3], [27, 0], [25, -1], [17, -1.6], [10, -1.2]]],
  ['Shoulders', 'upper', [[-4.6, -1], [-2, -4.6], [4, -5], [11, -2.6], [14, 0.2], [6, 0.8]]],
  ['Side Delts', 'upper', [[-4.8, 0.4], [-2, 4.6], [4, 5.4], [11, 3.4], [15, 0.8], [6, 1.6]]],
]
const BACK_ARM: Placed[] = [
  FRONT_ARM[0],
  ['Triceps', 'upper', [[9, 3.4], [17, 4], [25, 2.8], [28, 0], [25, -2.6], [17, -3.8], [10, -2.6]]],
  ['Rear Delts', 'upper', [[-4.6, -1], [-2, -4.6], [4, -5], [11, -2.6], [14, 0.2], [6, 0.8]]],
  FRONT_ARM[4],
]

const near = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5
/** Whether the far side would only hide behind the near one. */
const same = (a: Side, b: Side, which: 'arm' | 'leg') => (which === 'arm' ? near(a.elbow, b.elbow) && near(a.wrist, b.wrist) : near(a.knee, b.knee) && near(a.ankle, b.ankle))

/** The glutes roll round the hip from the back of the pelvis to the back of the thigh, so they stay round at any bend. */
function seat(spine: (p: P) => P, thigh: (p: P) => P, hip: P, r: number, from: P, to: P): P[] {
  const angle = (p: P) => Math.atan2(p[1] - hip[1], p[0] - hip[0]), a = angle(spine(from))
  let b = angle(thigh(to))
  while (b < a - 1) b += 2 * Math.PI
  const at = (k: number, d: number): P => [hip[0] + Math.cos(mix(a, b, k)) * d, hip[1] + Math.sin(mix(a, b, k)) * d]
  return [at(0, r), at(0.25, r), at(0.5, r), at(0.75, r), at(1, r), at(0.9, r * 0.45), at(0.5, r * 0.16), at(0.1, r * 0.45)]
}

function sideBody(j: Joints): Shape[][] {
  const place = (s: Side) => ({ thigh: along(s.hip, s.knee, LEG[0]), shank: along(s.knee, s.ankle, LEG[1]), upper: along(s.shoulder, s.elbow, ARM[0]), fore: along(s.elbow, s.wrist, ARM[1]), spine: j.spine })
  const put = (s: Side, list: Placed[]): Shape[] => list.map(([muscle, bone, p]) => ({ muscle, points: p.map(place(s)[bone]) }))
  // The palm turns about the wrist, and the skin over the wrist follows part of the way.
  const palm = (s: Side, fore: (p: P) => P) => ([u, v]: P): P => (u < 21 ? fore([u, v]) : add(s.wrist, turn(add(fore([u, v]), s.wrist, -1), s.hand * Math.min((u - 20) / 8, 1))))
  // With the heel up on the ground, the toes stay flat and the rest of the foot turns over them.
  const foot = (s: Side): Shape => {
    const b = ball(s), flat = s.foot < 0 && s.foot > -95 ? Math.min(Math.max((8 - b[1]) / 5, 0), 1) : 0
    return { points: FOOT.map(p => (p[0] > 12.5 ? add(b, turn(turn(add(p, [12, -7], -1), s.foot), -s.foot * flat)) : add(s.ankle, turn(p, s.foot)))) }
  }
  const leg = (s: Side): Shape[] => {
    const b = place(s)
    return [{ points: outline(SHANK).map(b.shank) }, ...put(s, SIDE_SHANK), foot(s), { points: seat(j.spine, b.thigh, s.hip, 12, [11, -8], [12, -9]) },
      { points: outline(THIGH).map(b.thigh) }, ...put(s, SIDE_THIGH), { muscle: 'Glutes', points: seat(j.spine, b.thigh, s.hip, 10.7, [8, -7.6], [7.6, -8]) },
      { muscle: 'Abductors', points: [j.spine([9, -4.4]), j.spine([9.6, 2.4]), b.thigh([-1, 4]), b.thigh([4, 0]), j.spine([4, -4.6])] }]
  }
  const arm = (s: Side): Shape[] => {
    const b = place(s)
    return [{ points: outline(FORE).map(palm(s, b.fore)) }, { points: outline(UPPER).map(b.upper) }, ...put(s, SIDE_ARM)]
  }
  const behind = (list: Shape[]): Shape[] => list.filter(s => !s.muscle).map(s => ({ ...s, far: true }))

  const h = down(180 - j.head), f: P = [h[1], -h[0]]
  const mid = add(add(j.spine([52, -0.6]), h, 17.5), f, 1.6)
  const at = ([a, b]: P): P => [mid[0] + h[0] * a + f[0] * b, mid[1] + h[1] * a + f[1] * b]
  const neck = [j.spine([49, 6]), at([-8.4, 2.4]), at([-4, 1]), at([-3.6, -7.2]), j.spine([53, -6.2]), j.spine([46, -5]), j.spine([44, 3])]
  const body: Shape[] = [{ points: neck }, { points: HEAD.map(at) }, { points: outline(TORSO).map(j.spine) }, ...put(j.near, SIDE_TORSO)]
  const farArm = same(j.near, j.far, 'arm') ? [] : behind(arm(j.far)), farLeg = same(j.near, j.far, 'leg') ? [] : behind(leg(j.far))
  return [[...farArm, ...farLeg], [...body, ...leg(j.near)], arm(j.near).map(s => ({ ...s, cut: !s.muscle }))]
}

function wideBody(j: Joints, back: boolean): Shape[][] {
  const limbs = (s: Side, m: number) => {
    const flip = (f: (p: P) => P) => ([u, v]: P): P => f([u, v * m])
    return { thigh: flip(along(s.hip, s.knee, LEG[0])), shank: flip(along(s.knee, s.ankle, LEG[1])), upper: flip(along(s.shoulder, s.elbow, ARM[0])), fore: flip(along(s.elbow, s.wrist, ARM[1])), spine: j.spine }
  }
  const put = (s: Side, m: number, list: Placed[]): Shape[] => list.map(([muscle, bone, p]) => ({ muscle, points: p.map(limbs(s, m)[bone]) }))
  const leg = (s: Side, m: number): Shape[] => {
    const b = limbs(s, m), foot = F_FOOT.map(([u, v]): P => add(s.ankle, turn([v * m, u], s.foot * m)))
    return [{ points: foot }, { points: outline(F_SHANK).map(b.shank) }, { points: outline(F_THIGH).map(b.thigh) }, ...put(s, m, back ? BACK_LIMBS : FRONT_LIMBS)]
  }
  const arm = (s: Side, m: number): Shape[] => {
    const b = limbs(s, m)
    const list: Shape[] = [{ points: outline(FORE).map(b.fore) }, { points: outline(UPPER).map(b.upper) }, ...put(s, m, back ? BACK_ARM : FRONT_ARM)]
    return list.map(x => ({ ...x, cut: !x.muscle }))
  }
  const h = down(180 - j.head), f: P = [h[1], -h[0]], mid = add(j.spine([53, 0]), h, 17)
  const at = ([a, b]: P): P => [mid[0] + h[0] * a + f[0] * b, mid[1] + h[1] * a + f[1] * b]
  const torso = [...WIDE, ...WIDE.map(([u, v]): P => [u, -v]).reverse()].map(j.spine)
  const body: Shape[] = [{ points: [j.spine([50, 6]), at([-7, 4.6]), at([0, 4]), at([0, -4]), at([-7, -4.6]), j.spine([50, -6])] }, { points: F_HEAD.map(at) }, { points: torso }, ...put(j.near, 1, back ? BACK_TORSO : FRONT_TORSO)]
  return [[], [...leg(j.near, 1), ...leg(j.far, -1), ...body], [...arm(j.near, 1), ...arm(j.far, -1)]]
}

/** The body for one pose, back to front: the far limbs, the body, then the arms. Always the same shapes in the same order. */
export const bodyShapes = (j: Joints, view: View): Shape[][] => (view === 'side' ? sideBody(j) : wideBody(j, view === 'back'))

const round = (v: number) => Math.round(v * 10) / 10
/** One smooth closed line through the points. */
export function smooth(p: readonly P[]): string {
  const n = p.length
  let d = `M${round(p[0][0])} ${round(p[0][1])}`
  for (let i = 0; i < n; i++) {
    const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n], e = p[(i + 2) % n]
    d += `C${round(b[0] + (c[0] - a[0]) / 6)} ${round(b[1] + (c[1] - a[1]) / 6)} ${round(c[0] - (e[0] - b[0]) / 6)} ${round(c[1] - (e[1] - b[1]) / 6)} ${round(c[0])} ${round(c[1])}`
  }
  return d + 'Z'
}
