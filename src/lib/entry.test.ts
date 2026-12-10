// T-0039: which screen opens, and what sign-in does to the data on the device.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppState, Profile } from '../types'

const mem = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) })

// A stand-in for Better Auth's session atom; the device helpers in ./auth stay real.
type SessionValue = { data: { user: { id: string }; session: { expiresAt: Date } } | null; error: unknown; isPending: boolean }
const atom = vi.hoisted(() => {
  let value: unknown = { data: null, error: null, isPending: true }
  const subs = new Set<(v: unknown) => void>()
  return {
    get: () => value,
    subscribe: (cb: (v: unknown) => void) => { subs.add(cb); cb(value); return () => { subs.delete(cb) } },
    set: (v: unknown) => { value = v; subs.forEach(s => s(v)) },
    reset: () => { value = { data: null, error: null, isPending: true }; subs.clear() },
  }
})
vi.mock('./auth', async () => ({ ...(await vi.importActual<typeof import('./auth')>('./auth')), authClient: { $store: { atoms: { session: atom } } } }))

const { entryScreen } = await import('./entry')
type Input = Parameters<typeof entryScreen>[0]
const NOW = 1_800_000_000_000
const base: Input = { session: 'ok', expiresAt: NOW + 3_600_000, storedExpiry: NOW + 3_600_000, pull: 'ok', hasProfile: true, now: NOW }

describe('entryScreen', () => {
  it('waits while the session check runs', () => expect(entryScreen({ ...base, session: 'pending' })).toBe('loading'))
  it('opens on sign-in when signed out, even with a profile on the device', () => {
    expect(entryScreen({ ...base, session: 'none' })).toBe('auth')
    expect(entryScreen({ ...base, session: 'none', hasProfile: false })).toBe('auth')
  })
  it('opens the app for a signed-in device that has a profile, before the pull ends', () => {
    expect(entryScreen({ ...base, pull: 'pending' })).toBe('app')
    expect(entryScreen(base)).toBe('app')
  })
  it('runs setup only once the account is known to have no profile', () => {
    expect(entryScreen({ ...base, hasProfile: false, pull: 'pending' })).toBe('loading')
    expect(entryScreen({ ...base, hasProfile: false, pull: 'ok' })).toBe('onboarding')
    expect(entryScreen({ ...base, hasProfile: false, pull: 'failed' })).toBe('loading')
  })
  it('sends an expired session back to sign-in', () => {
    expect(entryScreen({ ...base, expiresAt: NOW })).toBe('auth')
    expect(entryScreen({ ...base, expiresAt: NOW - 1 })).toBe('auth')
  })
  it('opens offline from the device until the remembered session ends', () => {
    const off = { ...base, session: 'unreachable' as const, expiresAt: null }
    expect(entryScreen(off)).toBe('app')
    expect(entryScreen({ ...off, storedExpiry: NOW - 1 })).toBe('auth')
    expect(entryScreen({ ...off, storedExpiry: null })).toBe('auth')
    expect(entryScreen({ ...off, hasProfile: false })).toBe('auth')
  })
})

const profile = (name: string): Profile => ({
  name, goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 3, sessionMinutes: 45, unit: 'kg', bodyweightKg: 80,
  equipment: ['Barbell'], support: [], dumbbells: [], exclusions: [], prefs: {}, weekdays: [0, 2, 4], startedOn: '2026-01-05',
})
const record = (id: string, at: number) => ({ id, date: '2026-01-05', slotSeq: 0, name: 'Upper A', status: 'completed', setup: 'gym', minutes: 45, deload: false, startedAt: at, endedAt: at + 1, exercises: [] })
const stateOf = (name: string, ids: string[], updatedAt: number): AppState => ({ profile: profile(name), history: ids.map((id, i) => record(id, updatedAt - i)), current: null, cursor: 0, updatedAt } as unknown as AppState)

/** Loads the store and sync fresh, with the account endpoint answering `remote`; returns what was PUT. */
async function boot(remote: AppState | null) {
  vi.resetModules(); atom.reset()
  const puts: AppState[] = []
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    if (init.method === 'PUT') { puts.push(JSON.parse(String(init.body)).data); return new Response('{"ok":true}') }
    return new Response(JSON.stringify(remote ? { data: remote, updatedAt: remote.updatedAt } : { data: null, updatedAt: 0 }))
  })
  const store = await import('./store'), sync = await import('./sync')
  sync.startSync()
  return { store, sync, puts }
}
const signIn = (id: string, expiresAt = new Date(NOW)) => atom.set({ data: { user: { id }, session: { expiresAt } }, error: null, isPending: false } satisfies SessionValue)

describe('sign-in and the data on the device', () => {
  beforeEach(() => { mem.clear() })

  it('replaces another account’s data instead of merging it (A6)', async () => {
    mem.set('workstep-v1', JSON.stringify(stateOf('A', ['a1', 'a2'], 2000))); mem.set('workstep-owner', 'A')
    const { store } = await boot(stateOf('B', ['b1'], 1000))
    signIn('B')
    await vi.waitFor(() => expect(store.getState().profile?.name).toBe('B'))
    expect(store.getState().history.map(h => h.id)).toEqual(['b1'])
    expect(mem.get('workstep-owner')).toBe('B')
  })

  it('loads the account’s profile onto an empty device without setup (A3)', async () => {
    const { store } = await boot(stateOf('Saved', ['s1'], 1000))
    signIn('U')
    await vi.waitFor(() => expect(store.getState().profile?.name).toBe('Saved'))
    expect(mem.get('workstep-owner')).toBe('U')
  })

  it('lets the first account claim unowned local data and uploads it (A5)', async () => {
    mem.set('workstep-v1', JSON.stringify(stateOf('Local', ['l1'], 2000)))
    const { store, puts } = await boot(null)
    signIn('N')
    await vi.waitFor(() => expect(puts.length).toBe(1))
    expect(puts[0].profile?.name).toBe('Local')
    expect(store.getState().history.map(h => h.id)).toEqual(['l1'])
    expect(mem.get('workstep-owner')).toBe('N')
  })

  it('sends a settings-only edit the server missed, instead of only keeping it on the device (A4)', async () => {
    const edited = stateOf('Me', ['s1'], 2000); edited.profile!.daysPerWeek = 5
    mem.set('workstep-v1', JSON.stringify(edited)); mem.set('workstep-owner', 'U')
    const { puts } = await boot(stateOf('Me', ['s1'], 1000))
    signIn('U')
    await vi.waitFor(() => expect(puts.length).toBe(1))
    expect(puts[0].profile?.daysPerWeek).toBe(5)
  })

  it('does not write back when the device holds nothing the account lacks', async () => {
    mem.set('workstep-v1', JSON.stringify(stateOf('Me', ['s1'], 500))); mem.set('workstep-owner', 'U')
    const { store, puts } = await boot(stateOf('Me', ['s1'], 1000))
    signIn('U')
    await vi.waitFor(() => expect(store.getState().updatedAt).toBe(1000))
    await new Promise(r => setTimeout(r, 50))
    expect(puts.length).toBe(0)
  })

  it('syncs again when the device comes back online (an edit made offline is not left waiting)', async () => {
    const target = new EventTarget()
    vi.stubGlobal('window', target)
    mem.set('workstep-owner', 'U')
    const { store, puts } = await boot(stateOf('Me', ['s1'], 1000))
    signIn('U')
    await vi.waitFor(() => expect(store.getState().profile?.name).toBe('Me'))
    const edited: AppState = { ...store.getState(), profile: { ...store.getState().profile!, daysPerWeek: 6 }, updatedAt: 3000 }
    store.applyRemote(edited) // an offline edit whose push failed: on the device, newer than the server
    target.dispatchEvent(new Event('online'))
    await vi.waitFor(() => expect(puts.some(p => p.profile?.daysPerWeek === 6)).toBe(true))
    vi.unstubAllGlobals()
    vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) })
  })

  it('remembers the session end, keeps it when the server is unreachable, and forgets it on sign-out (A9)', async () => {
    await boot(null)
    signIn('U', new Date(NOW + 5000))
    expect(mem.get('workstep-session-expires')).toBe(String(NOW + 5000))
    atom.set({ data: null, error: new TypeError('Failed to fetch'), isPending: false })
    expect(mem.get('workstep-session-expires')).toBe(String(NOW + 5000))
    atom.set({ data: null, error: { status: 401 }, isPending: false })
    expect(mem.has('workstep-session-expires')).toBe(false)
    expect(mem.get('workstep-owner')).toBe('U') // data stays with its owner after sign-out
  })
})
