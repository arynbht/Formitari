import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Profile } from '../types'

const mem = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) })

const profile: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 3, sessionMinutes: 45, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'], support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'],
  dumbbells: [], exclusions: [], prefs: {}, weekdays: [0, 2, 4], startedOn: '2026-01-05',
}

async function fresh() {
  vi.resetModules(); mem.clear()
  const store = await import('./store'); const gen = await import('./generator')
  store.actions.saveProfile(profile)
  const g = gen.generateWorkout({ profile, history: [], seq: 0, today: '2026-01-20' })
  return { ...store, g, gen }
}

describe('store', () => {
  beforeEach(() => { mem.clear() })

  it('carries a changed load forward to untouched sets only', async () => {
    const { actions, getState, g } = await fresh()
    actions.start(g, 'home', 45)
    actions.logSet(0, 2, { weight: 99 }); actions.logSet(0, 0, { weight: 50 })
    const sets = getState().current!.exercises[0].performed
    expect(sets[0].weight).toBe(50); expect(sets[1].weight).toBe(50); expect(sets[2].weight).toBe(99)
  })

  it('finishing with a done set saves history and advances the cursor once; an empty workout does neither', async () => {
    const { actions, getState, g } = await fresh()
    actions.start(g, 'home', 45); actions.finish()
    expect(getState().history.length).toBe(0); expect(getState().cursor).toBe(0)
    actions.start(g, 'home', 45); actions.toggleDone(0, 0); actions.finish('about-right')
    expect(getState().history.length).toBe(1); expect(getState().cursor).toBe(1); expect(getState().current).toBeNull()
  })

  it('swap keeps done sets with the old exercise and owes the rest to the new one', async () => {
    const { actions, getState, g } = await fresh()
    actions.start(g, 'home', 45); actions.toggleDone(1, 0)
    const before = getState().current!.exercises.length
    const { rankedReplacements } = await import('./generator')
    const cur = getState().current!
    const alt = rankedReplacements(cur.exercises[1], cur.exercises, profile, 'home')[0]
    actions.swap(1, alt)
    const after = getState().current!
    expect(after.exercises.length).toBe(before + 1)
    expect(after.exercises[1].performed.every(s => s.done)).toBe(true)
    expect(after.exercises[2].exerciseId).toBe(alt.id); expect(after.exercises[2].swappedFrom).toBe(cur.exercises[1].exerciseId)
  })

  it('expires a workout idle for 6+ hours (saved if it has sets, plan not advanced) and keeps a recent one', async () => {
    // Local noon, so "an hour later" never crosses midnight (which expires a workout on its own)
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 0, 14, 12, 0, 0))
    try {
      const { actions, getState, g } = await fresh()
      actions.start(g, 'home', 45); actions.toggleDone(0, 0)
      const last = getState().current!.lastActiveAt!
      actions.expireStale(last + 3_600_000); expect(getState().current).not.toBeNull()
      actions.expireStale(last + 7 * 3_600_000)
      expect(getState().current).toBeNull(); expect(getState().history.length).toBe(1); expect(getState().cursor).toBe(0)
    } finally { vi.useRealTimers() }
  })

  it('expires an empty stale workout without saving it', async () => {
    const { actions, getState, g } = await fresh()
    actions.start(g, 'home', 45); actions.expireStale(Date.now() + 8 * 3_600_000)
    expect(getState().history.length).toBe(0); expect(getState().current).toBeNull()
  })

  it('changing days per week restarts the split; other edits keep your place', async () => {
    const { actions, getState } = await fresh()
    actions.jumpTo(2); actions.patchProfile({ sessionMinutes: 30 }); expect(getState().cursor).toBe(2)
    actions.patchProfile({ daysPerWeek: 4 }); expect(getState().cursor).toBe(0)
  })

  it('logging a weigh-in updates the bodyweight used for estimates, and a plan switches the goal to Lose Fat', async () => {
    const { actions, getState } = await fresh()
    actions.logBody(76.5, '2026-01-20'); expect(getState().profile!.bodyweightKg).toBe(76.5)
    actions.saveWeightPlan({ sex: 'male', age: 30, heightCm: 180, activity: 'light', startKg: 76.5, targetKg: 70, weeklyPct: 0.5, startDate: '2026-01-20' })
    expect(getState().profile!.goal).toBe('Lose Fat')
  })

  it('persists to localStorage and reloads the same state', async () => {
    const { actions } = await fresh(); actions.jumpTo(1)
    vi.resetModules(); const again = await import('./store')
    expect(again.getState().profile?.name).toBe('T'); expect(again.getState().cursor).toBe(1)
  })

  it('import/export round-trips and rejects junk', async () => {
    const { actions } = await fresh()
    const json = actions.exportJSON()
    expect(actions.importJSON('not json')).toBe(false); expect(actions.importJSON('{"history":5}')).toBe(false)
    expect(actions.importJSON(json)).toBe(true)
  })
})

describe('stretch sessions (T-0046)', () => {
  beforeEach(() => { mem.clear() })
  const stretches = async () => {
    const { generateMobility } = await import('./mobility')
    return generateMobility({ minutes: 10, areas: ['Hips'], history: [], today: '2026-01-20', now: Date.now(), ctx: { level: 3, gentle: false, caps: new Set() } })
  }

  it('saves a finished stretch session as kind mobility without moving the plan', async () => {
    const { actions, getState } = await fresh()
    actions.jumpTo(2)
    const xs = await stretches()
    actions.startStretch(xs, 10, 'home')
    expect(getState().current?.kind).toBe('mobility'); expect(getState().current?.exercises).toEqual([])
    actions.toggleExtra(0); actions.toggleExtra(1)
    expect(actions.finishStretch()).toBe(true)
    const s = getState()
    expect(s.current).toBeNull(); expect(s.cursor).toBe(2)
    expect(s.history).toHaveLength(1)
    expect(s.history[0]).toMatchObject({ kind: 'mobility', status: 'completed', name: 'Stretch', minutes: 10 })
    expect(s.history[0].extras!.filter(x => x.done).map(x => x.id)).toEqual([xs[0].id, xs[1].id])
  })

  it('drops a stretch session where nothing was done, and leaves a lift workout alone', async () => {
    const { actions, getState, g } = await fresh()
    actions.startStretch(await stretches(), 10, 'home')
    expect(actions.finishStretch()).toBe(false)
    expect(getState().history).toHaveLength(0); expect(getState().current).toBeNull(); expect(getState().cursor).toBe(0)
    actions.start(g, 'home', 45)
    actions.startStretch(await stretches(), 10, 'home')
    expect(getState().current?.kind).toBeUndefined()
    expect(actions.finishStretch()).toBe(false); expect(getState().current).not.toBeNull()
  })

  it('expires a stale stretch session with a held stretch as a saved mobility session, plan not advanced', async () => {
    // Local noon, so "an hour later" never crosses midnight
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 0, 14, 12, 0, 0))
    try {
      const { actions, getState } = await fresh()
      actions.jumpTo(1)
      actions.startStretch(await stretches(), 10, 'home'); actions.toggleExtra(0)
      const last = getState().current!.lastActiveAt!
      actions.expireStale(last + 3_600_000); expect(getState().current).not.toBeNull()
      actions.expireStale(last + 7 * 3_600_000)
      const s = getState()
      expect(s.current).toBeNull(); expect(s.cursor).toBe(1)
      expect(s.history).toHaveLength(1); expect(s.history[0]).toMatchObject({ kind: 'mobility', status: 'completed', endedAt: last })
    } finally { vi.useRealTimers() }
  })

  it('expires a stretch session past local midnight: saved with a held stretch, dropped with none', async () => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 0, 14, 23, 30, 0))
    try {
      const { actions, getState } = await fresh()
      const afterMidnight = new Date(2026, 0, 15, 0, 30, 0).getTime()
      actions.startStretch(await stretches(), 10, 'home'); actions.toggleExtra(2)
      actions.expireStale(afterMidnight)
      expect(getState().current).toBeNull(); expect(getState().history).toHaveLength(1); expect(getState().cursor).toBe(0)
      actions.startStretch(await stretches(), 10, 'home')
      actions.expireStale(afterMidnight)
      expect(getState().current).toBeNull(); expect(getState().history).toHaveLength(1)
    } finally { vi.useRealTimers() }
  })
})

describe('the user’s own day', () => {
  beforeEach(() => { mem.clear() })
  const ownDay = async (exerciseId: string, reps: number) => {
    const t = await fresh()
    const { customWorkout } = await import('./custom')
    const day = { kind: 'workout' as const, name: 'Mine', exercises: [{ exerciseId, sets: 4, reps }] }
    t.actions.start(customWorkout({ profile, history: [], day }), 'home', 45)
    return t
  }
  const swapToFirst = async (t: Awaited<ReturnType<typeof ownDay>>) => {
    const { rankedReplacements } = await import('./generator')
    const cur = t.getState().current!
    const alt = rankedReplacements(cur.exercises[0], cur.exercises, profile, 'home')[0]
    t.actions.swap(0, alt)
    return alt
  }

  it('keeps the chosen sets and reps through a swap', async () => {
    const t = await ownDay('barbell-bench-press', 3)
    const alt = await swapToFirst(t)
    const we = t.getState().current!.exercises[0]
    expect(we).toMatchObject({ exerciseId: alt.id, swappedFrom: 'barbell-bench-press' })
    expect(we.performed.map(s => s.reps)).toEqual([3, 3, 3, 3])
    expect(we.planned.map(s => s.reps)).toEqual([3, 3, 3, 3])
  })

  it('owes the sets not yet done, at the chosen reps', async () => {
    const t = await ownDay('barbell-bench-press', 3)
    t.actions.toggleDone(0, 0)
    await swapToFirst(t)
    expect(t.getState().current!.exercises.map(e => e.performed.map(s => s.reps))).toEqual([[3], [3, 3, 3]])
  })

  it('does not carry a hold’s seconds over as reps', async () => {
    const t = await ownDay('plank', 60)
    const alt = await swapToFirst(t)
    expect(t.getState().current!.exercises[0].performed[0].reps === 60).toBe(!!alt.hold)
  })

  it('finishes into History and leaves the automatic plan where it was', async () => {
    const t = await ownDay('barbell-bench-press', 3)
    t.actions.toggleDone(0, 0); t.actions.finish()
    expect(t.getState().history[0]).toMatchObject({ name: 'Mine', custom: true })
    expect(t.getState().cursor).toBe(0)
  })
})

describe('performance', () => {
  it('generates every day of every split quickly', async () => {
    const { generateWorkout } = await import('./generator')
    const t0 = performance.now(); let n = 0
    for (const d of [2, 3, 4, 5, 6] as const) for (let seq = 0; seq < d; seq++) for (const m of [20, 45, 90]) { generateWorkout({ profile: { ...profile, daysPerWeek: d }, history: [], seq, minutes: m, today: '2026-01-20' }); n++ }
    const per = (performance.now() - t0) / n
    console.log(`generation: ${per.toFixed(2)} ms per workout over ${n} workouts`)
    expect(per).toBeLessThan(25)
  })
})
