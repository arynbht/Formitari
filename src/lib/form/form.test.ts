import { describe, expect, it } from 'vitest'
import { BY_ID } from '../../data/exercises'
import { bodyShapes } from './body'
import { draw, frameBox, type Move } from './gear'
import { moveOf } from './moves'
import { placeAt, repSeconds, secondsAt } from './play'
import { ARM, ball, between, joints, LEG } from './rig'

const all = Object.keys(BY_ID).map(id => ({ id, move: moveOf(id)! }))
const steps = Array.from({ length: 21 }, (_, i) => i / 20)
const pose = (m: Move, s: number) => joints(between(m.frames, s, m.loop), m.view !== 'side')
// Every moment of every exercise, worked out once.
const reps = all.map(({ id, move }) => ({ id, move, poses: steps.map(s => pose(move, s)) }))
const drawn = reps.map(r => ({ ...r, points: r.poses.map(j => bodyShapes(j, r.move.view).flat().flatMap(x => x.points)) }))

describe('how each exercise moves', () => {
  it('has a drawing for every exercise', () => {
    expect(Object.keys(BY_ID).filter(id => !moveOf(id))).toEqual([])
  })

  it('draws only real numbers, and never through the floor', () => {
    const wrong = drawn.flatMap(({ id, move, points }) => points.flatMap((all, i) => {
      const lowest = Math.min(...all.map(p => p[1]))
      const broken = !all.flat().every(Number.isFinite) || (i % 5 === 0 && draw(move, steps[i]).some(l => /NaN|undefined/.test(l.d)))
      return broken || (!move.above && lowest < -5) ? [`${id} at ${steps[i]}: ${broken ? 'broken' : lowest.toFixed(1)}`] : []
    }))
    expect(wrong).toEqual([])
  })

  it('reaches everything a hand or foot is on', () => {
    expect(reps.flatMap(({ id, poses }) => {
      const miss = Math.max(...poses.map(j => j.miss))
      return miss > 2.5 ? [`${id}: ${miss.toFixed(1)}`] : []
    })).toEqual([])
  })

  it('keeps every bone its length, or shorter when it points at the viewer', () => {
    const far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1])
    expect(reps.flatMap(({ id, poses }) => poses.flatMap((j, i) => {
      return [j.near, j.far].some(b => far(b.shoulder, b.elbow) > ARM[0] + 0.01 || far(b.elbow, b.wrist) > ARM[1] + 0.01 || far(b.hip, b.knee) > LEG[0] + 0.01 || far(b.knee, b.ankle) > LEG[1] + 0.01) ? [`${id} at ${steps[i]}`] : []
    }))).toEqual([])
  })

  it('moves, and lights a muscle the exercise is for', () => {
    expect(all.filter(({ move }) => draw(move, 0).every((l, i) => l.d === draw(move, move.loop ? 0.3 : 1)[i]?.d)).map(x => x.id)).toEqual([])
    expect(all.filter(({ id, move }) => !draw(move, 0).some(l => l.muscle === BY_ID[id].muscle)).map(x => x.id)).toEqual([])
  })

  it('holds the feet still through a squat and a deadlift', () => {
    for (const id of ['back-squat', 'romanian-deadlift', 'deadlift', 'overhead-press']) {
      const at = steps.map(s => ball(pose(moveOf(id)!, s).near))
      expect(Math.max(...at.map(p => Math.hypot(p[0] - at[0][0], p[1] - at[0][1])))).toBeLessThan(0.01)
    }
  })

  it('goes round without a jump', () => {
    for (const { id, move } of all.filter(x => x.move.loop)) expect(draw(move, 1).map(l => l.d), id).toEqual(draw(move, 0).map(l => l.d))
  })

  it('fits the whole rep in its box', () => {
    for (const { id, move, points } of drawn) {
      const [x, y, w, h] = frameBox(move)
      const out = points.flat().filter(([px, py]) => px < x || px > x + w || py < y || py > y + h)
      expect(out, id).toEqual([])
    }
  })
})

describe('the rep over time', () => {
  it('goes out, stops, and comes back', () => {
    const move = moveOf('back-squat')!, whole = repSeconds(move)
    expect(placeAt(move, 0)).toBe(0)
    expect(placeAt(move, 2.3)).toBe(1)
    expect(placeAt(move, whole)).toBe(0)
    expect(placeAt(move, 1)).toBeGreaterThan(0)
  })
  it('plays on from where it was left', () => {
    for (const id of ['back-squat', 'farmer-carry']) for (const at of [0.1, 0.5, 0.9]) expect(placeAt(moveOf(id)!, secondsAt(moveOf(id)!, at))).toBeCloseTo(at, 3)
  })
})
