import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppState, CustomWeek, Profile, WorkoutRecord } from '../types'
import { demoState } from './demo'
import { importCsv } from './importCsv'
import { mergeStates } from './merge'
import { checkSaved, readSaved } from './saved'

const mem = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) })
async function open(saved?: string) {
  vi.resetModules()
  if (saved !== undefined) mem.set('workstep-v1', saved)
  return await import('./store')
}

const demo = demoState(true)
const plain = JSON.parse(JSON.stringify(demo)) as AppState
const week = (editedAt: number, name = 'Arms'): CustomWeek => ({
  editedAt,
  days: [{ kind: 'workout', name, exercises: [{ exerciseId: 'barbell-bench-press', sets: 4, reps: 8 }] }, { kind: 'stretch' }, ...Array.from({ length: 5 }, () => ({ kind: 'rest' as const }))],
})
const withProfile = (patch: Partial<Profile>, updatedAt: number): AppState => ({ ...plain, current: null, profile: { ...plain.profile!, ...patch }, updatedAt })

describe('reading saved data', () => {
  beforeEach(() => mem.clear())

  it('takes data saved before there was a version, with a workout open, and loses nothing', async () => {
    const { version: _, ...old } = plain
    const s = (await open(JSON.stringify(old))).getState()
    expect(s).toMatchObject(old)
  })
  it('takes a history brought in from a CSV file', () => {
    const { records } = importCsv('Date,Exercise Name,Weight (kg),Reps\n2026-01-05,Barbell Bench Press,60,8', 'kg')
    expect(records.length).toBe(1)
    expect(checkSaved({ ...plain, history: records })).toBe(true)
  })
  it.each([
    ['cut off half way', JSON.stringify(plain).slice(0, 400)],
    ['no history', JSON.stringify({ ...plain, history: 5 })],
    ['a workout without sets', JSON.stringify({ ...plain, history: [{ ...plain.history[0], exercises: [{ exerciseId: 'squat' }] }] })],
    ['a custom week of three days', JSON.stringify(withProfile({ custom: { ...week(1), days: week(1).days.slice(0, 3) } }, 1))],
    ['a saved day without exercises', JSON.stringify(withProfile({ custom: { ...week(1), saved: [{ id: 'a', name: 'Arms' }] as CustomWeek['saved'] } }, 1))],
    ['a later version than this app knows', JSON.stringify({ ...plain, version: 99 })],
  ])('sets damaged data aside instead of replacing it: %s', async (_name, raw) => {
    const store = await open(raw)
    expect(store.getState().history).toEqual([])
    store.actions.skipDay()
    expect(store.damagedData()).toBe(raw)
    expect((await open()).damagedData()).toBe(raw)
    store.dropDamagedData()
    expect(store.damagedData()).toBeNull()
  })
  it('refuses a damaged backup and changes nothing', async () => {
    const store = await open(JSON.stringify(plain))
    const before = store.getState()
    expect(store.actions.importJSON(JSON.stringify({ history: [{}] }))).toBe(false)
    expect(store.getState()).toBe(before)
  })
  it('carries a custom week through a backup', async () => {
    const store = await open(JSON.stringify(withProfile({ custom: week(5), follow: 'custom' }, 9)))
    const read = readSaved(store.actions.exportJSON())
    expect(read.ok && read.state.profile).toMatchObject({ custom: week(5), follow: 'custom' })
  })
})

describe('saved days', () => {
  beforeEach(() => mem.clear())
  const kept: CustomWeek = { ...week(5), saved: [{ id: 'a', name: 'Arms', exercises: [{ exerciseId: 'plank', sets: 3, reps: 30 }] }] }

  it('opens data without them, and data with them, and loses nothing', async () => {
    for (const custom of [week(5), kept]) {
      const s = (await open(JSON.stringify(withProfile({ custom }, 9)))).getState()
      expect(s.profile!.custom).toEqual(custom)
      mem.clear()
    }
  })
  it('go with their week when a copy that has never seen it is newer', () => {
    const m = mergeStates(withProfile({ custom: kept, follow: 'custom' }, 100), withProfile({ goal: 'Lose Fat' }, 200))
    expect(m.profile!.custom).toEqual(kept)
  })
})

describe('a custom week on two phones', () => {
  it('survives a newer copy that has never seen it', () => {
    const m = mergeStates(withProfile({ custom: week(5), follow: 'custom' }, 100), withProfile({ goal: 'Lose Fat' }, 200))
    expect(m.profile).toMatchObject({ goal: 'Lose Fat', custom: week(5), follow: 'custom' })
  })
  it('keeps the week edited last, whichever phone changed a setting last', () => {
    const a = withProfile({ custom: week(50, 'Later'), follow: 'custom' }, 100), b = withProfile({ custom: week(5, 'Earlier'), follow: 'auto' }, 200)
    for (const m of [mergeStates(a, b), mergeStates(b, a)]) expect(m.profile).toMatchObject({ custom: week(50, 'Later'), follow: 'auto' })
  })
})

describe('finishing a custom workout', () => {
  beforeEach(() => mem.clear())
  it('is saved in history and leaves the automatic plan where it was', async () => {
    const store = await open(JSON.stringify({ ...plain, current: null, cursor: 3 }))
    const gen = await import('./generator')
    const g = gen.generateWorkout({ profile: plain.profile!, history: [], seq: 0, today: '2026-01-20' })
    const last = (): WorkoutRecord => store.getState().history[0]
    store.actions.start({ ...g, custom: true }, 'home', 45); store.actions.toggleDone(0, 0); store.actions.finish()
    expect(store.getState().cursor).toBe(3); expect(last().custom).toBe(true)
    store.actions.start(g, 'home', 45); store.actions.toggleDone(0, 0); store.actions.finish()
    expect(store.getState().cursor).toBe(4); expect(last().custom).toBeUndefined()
  })
})
