import { describe, expect, it } from 'vitest'
import { BY_ID, EXERCISES } from '../data/exercises'
import { STRETCHES } from '../data/stretches'
import { ladderOf } from './ladder'
import type { Capability } from '../types'

/** The exercise list's search: a part of the name. */
const search = (q: string) => EXERCISES.filter(e => e.name.toLowerCase().includes(q)).map(e => e.id)

describe('names, needs and tags', () => {
  it('finds the prone incline curl by "spider curl"', () => {
    expect(search('spider curl')).toContain('prone-incline-curl')
  })

  it('needs a bench for the Copenhagen plank', () => {
    expect(BY_ID['copenhagen-plank'].needs).toContain('bench')
  })

  it('lists the glutes on every figure-four stretch', () => {
    const fours = STRETCHES.filter(s => s.id.includes('figure-four'))
    expect(fours).toHaveLength(3)
    for (const s of fours) expect(s.regions, s.id).toContain('Glutes')
  })
})

describe('bodyweight ladders go from easier to harder', () => {
  const ladders = [...new Map(EXERCISES.map(e => ladderOf(e)).filter(l => l.length).map(l => [l[0].id, l])).values()]

  it('puts the incline push-up before the knee push-up', () => {
    expect(ladderOf(BY_ID['push-up']).map(e => e.id).slice(0, 3)).toEqual(['wall-push-up', 'incline-push-up', 'knee-push-up'])
  })

  it('gives every rung its own step', () => {
    expect(ladders.length).toBeGreaterThan(10)
    for (const l of ladders) expect(new Set(l.map(e => e.famRatio)).size, l.map(e => e.id).join(' < ')).toBe(l.length)
  })

  it('never steps down in level', () => {
    for (const l of ladders) {
      const levels = l.flatMap(e => e.level ?? [])
      expect(levels, l.map(e => e.id).join(' < ')).toEqual([...levels].sort())
    }
  })
})

/** Words in a cue that name gear, and the needs any one of which provides it. */
const GEAR: [RegExp, Capability[]][] = [
  [/\bbench\b/i, ['bench']],
  [/\bbox\b/i, ['box']],
  [/\bdumbbells?\b/i, ['dumbbell']],
  [/\bbells?\b/i, ['kettlebell']],
  [/\b(cables?|pulleys?)\b/i, ['cable']],
  [/\bbars?\b/i, ['barbell', 'pull-up bar', 'dip bars', 'rack', 'cable', 'machine']],
]

describe('every exercise', () => {
  it('has a cue', () => {
    expect(EXERCISES.filter(e => !e.cue.trim()).map(e => e.id)).toEqual([])
  })

  it('needs each piece of gear its cue names', () => {
    const missing = EXERCISES.flatMap(e => {
      const cue = e.cue.replace('on a bench or the floor', '')
      return GEAR.filter(([word, needs]) => word.test(cue) && !needs.some(n => e.needs.includes(n))).map(([word]) => `${e.id}: ${word.source}`)
    })
    expect(missing).toEqual([])
  })

  it('has a family with a reference (ratio 1) to compare with', () => {
    const referenced = new Set(EXERCISES.filter(e => e.famRatio === 1).map(e => e.family))
    expect([...new Set(EXERCISES.filter(e => !referenced.has(e.family)).map(e => e.family))]).toEqual([])
  })
})
