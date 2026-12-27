import { describe, expect, it, vi } from 'vitest'
import type { Profile } from '../types'

const mem = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) })

const profile: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 3, sessionMinutes: 45, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'], support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'],
  dumbbells: [], exclusions: [], prefs: {}, weekdays: [0, 2, 4], startedOn: '2026-01-05',
}
const T0 = 1_000_000

/** A store with a workout under way, and a fresh rest timer. */
async function training() {
  vi.resetModules(); mem.clear()
  const { actions } = await import('./store'); const { generateWorkout } = await import('./generator')
  const rest = await import('./rest')
  actions.saveProfile(profile)
  const g = generateWorkout({ profile, history: [], seq: 0, today: '2026-01-20' })
  actions.start(g, 'home', 45)
  return { ...rest, actions, start: () => actions.start(g, 'home', 45) }
}

describe('restView', () => {
  it('counts down to the end time, however long nothing was looking', async () => {
    const { startRest, getRest, restView } = await training()
    startRest(120, T0)
    expect(restView(getRest(), T0)).toEqual({ remaining: 120, percent: 0 })
    expect(restView(getRest(), T0 + 90_000)).toEqual({ remaining: 30, percent: 75 })
  })

  it('shows zero for four seconds after the end, then nothing', async () => {
    const { startRest, getRest, restView } = await training()
    startRest(60, T0)
    expect(restView(getRest(), T0 + 63_999)).toEqual({ remaining: 0, percent: 100 })
    expect(restView(getRest(), T0 + 64_000)).toBeNull()
    expect(restView(getRest(), T0 + 3_600_000)).toBeNull()
  })

  it('takes more time on the end and on the total', async () => {
    const { startRest, addRest, getRest, restView } = await training()
    startRest(60, T0); addRest(30)
    expect(getRest()).toMatchObject({ end: T0 + 90_000, total: 90 })
    expect(restView(getRest(), T0)?.remaining).toBe(90)
  })
})

describe('the rest timer outside the screen', () => {
  it('can be dismissed', async () => {
    const { startRest, clearRest, getRest } = await training()
    startRest(60); clearRest()
    expect(getRest()).toBeNull()
  })

  it('tells listeners when it changes', async () => {
    const { startRest, clearRest, subscribeRest } = await training()
    const heard = vi.fn()
    const stop = subscribeRest(heard)
    startRest(60); clearRest(); clearRest()
    stop(); startRest(60)
    expect(heard).toHaveBeenCalledTimes(2)
  })

  it('stays while the workout is being logged', async () => {
    const { startRest, getRest, actions } = await training()
    startRest(60)
    actions.toggleDone(0, 0)
    expect(getRest()).not.toBeNull()
  })

  it.each(['finish', 'cancel', 'expireStale'] as const)('is cleared when the workout ends by %s', async end => {
    const { startRest, getRest, actions } = await training()
    startRest(60); actions.toggleDone(0, 0)
    if (end === 'expireStale') actions.expireStale(Date.now() + 7 * 3_600_000)
    else actions[end]()
    expect(getRest()).toBeNull()
  })

  it('does not start without a workout, so none carries into the next', async () => {
    const { startRest, getRest, actions, start } = await training()
    actions.cancel()
    startRest(60)
    expect(getRest()).toBeNull()
    start()
    expect(getRest()).toBeNull()
  })
})
