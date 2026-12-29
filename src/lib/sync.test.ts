import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppState, Profile, WorkoutRecord } from '../types'

const mem = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) })

const profile: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 3, sessionMinutes: 45, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell', 'Bodyweight'], support: ['Bench', 'Rack'], dumbbells: [], exclusions: [], prefs: {}, weekdays: [0, 2, 4], startedOn: '2026-01-05',
}
const workout = (id: string): WorkoutRecord => ({ id, date: '2026-01-20', slotSeq: 0, name: 'Full Body A', status: 'completed', setup: 'home', minutes: 45, deload: false, exercises: [], startedAt: 1000, endedAt: 2000 })

/** One row, as api/sync.ts keeps it: an older write is ignored. */
let row: { data: AppState | null; updatedAt: number }
let down = false
const server = vi.fn(async (init: { method: string; body?: string }) => {
  if (down) throw new TypeError('Failed to fetch')
  if (init.method === 'GET') return new Response(JSON.stringify(row))
  const sent = JSON.parse(init.body ?? '')
  if (sent.updatedAt >= row.updatedAt) row = sent
  return new Response('{"ok":true}')
})
// Signed out: only the sync key's calls reach the server.
vi.stubGlobal('fetch', async (url: unknown, init: { method: string; body?: string }) => url === '/api/sync' ? server(init) : new Response('null'))

/** A phone whose workout and weigh-in are on the server. */
async function synced() {
  vi.resetModules()
  mem.clear(); mem.set('workstep-sync-key', 'a-long-sync-key-1234')
  const { actions, getState } = await import('./store')
  const { startSync, syncNow } = await import('./sync')
  actions.saveProfile(profile)
  actions.importHistory([workout('one')])
  startSync()
  await syncNow()
  await vi.advanceTimersByTimeAsync(10_000)
  expect(row.data?.history.map(h => h.id)).toEqual(['one'])
  return { actions, getState }
}
const setUpAgain = (actions: Awaited<ReturnType<typeof synced>>['actions']) => actions.saveProfile({ ...profile, name: 'Again', daysPerWeek: 4 })

describe('sync after Reset everything', () => {
  beforeEach(() => { vi.useFakeTimers(); row = { data: null, updatedAt: 0 }; down = false; server.mockClear() })

  it('setting up again keeps the workouts the server has, and brings them back', async () => {
    const { actions, getState } = await synced()
    actions.reset()
    expect(getState().history).toEqual([])
    await vi.advanceTimersByTimeAsync(10_000)
    setUpAgain(actions)
    await vi.advanceTimersByTimeAsync(10_000)
    for (const copy of [row.data, getState()]) {
      expect(copy?.history.map(h => h.id)).toEqual(['one'])
      expect(copy?.profile?.name).toBe('Again')
    }
  })

  it('an edit still waiting to be sent does not send the emptied phone', async () => {
    const { actions } = await synced()
    actions.saveProfile({ ...profile, name: 'Edited' })
    actions.reset()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(row.data?.history.map(h => h.id)).toEqual(['one'])
  })

  it('a failed first try does not let the next edit overwrite the server', async () => {
    const { actions } = await synced()
    actions.reset()
    down = true
    setUpAgain(actions)
    await vi.advanceTimersByTimeAsync(10_000)
    down = false
    actions.saveProfile({ ...profile, name: 'Later' })
    await vi.advanceTimersByTimeAsync(10_000)
    expect(row.data?.history.map(h => h.id)).toEqual(['one'])
    expect(row.data?.profile?.name).toBe('Later')
  })

  it('an ordinary edit is still sent without a pull', async () => {
    const { actions } = await synced()
    server.mockClear()
    actions.saveProfile({ ...profile, name: 'Edited' })
    await vi.advanceTimersByTimeAsync(10_000)
    expect(server.mock.calls.map(([init]) => init.method)).toEqual(['PUT'])
    expect(row.data?.profile?.name).toBe('Edited')
  })
})
