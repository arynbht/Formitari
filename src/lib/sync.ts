import { useSyncExternalStore } from 'react'
import type { AppState } from '../types'
import { authClient, expiryOf, forgetExpiry, localOwner, ownsLocal, rememberExpiry, setLocalOwner, unreachable } from './auth'
import { mergeStates } from './merge'
import { checkSaved } from './saved'
import { actions, applyRemote, getState, subscribe } from './store'

const KEY = 'workstep-sync-key'
export type SyncStatus = { phase: 'off' | 'syncing' | 'synced' | 'error'; message?: string; at?: number }

let status: SyncStatus = { phase: localStorage.getItem(KEY) ? 'syncing' : 'off' }
const listeners = new Set<() => void>()
const setStatus = (s: SyncStatus) => { status = s; listeners.forEach(l => l()) }
export const useSyncStatus = () => useSyncExternalStore(cb => { listeners.add(cb); return () => { listeners.delete(cb) } }, () => status)
export const hasSyncKey = () => !!localStorage.getItem(KEY)

/** The first pull after sign-in, for the account it ran for. Until it ends, a device with no profile can't tell setup from Today. */
export type Pull = 'pending' | 'ok' | 'failed'
let pull: { id: string | null; phase: Pull } = { id: null, phase: 'pending' }
const pullListeners = new Set<() => void>()
const setPull = (p: typeof pull) => { pull = p; pullListeners.forEach(l => l()) }
export const usePull = () => useSyncExternalStore(cb => { pullListeners.add(cb); return () => { pullListeners.delete(cb) } }, () => pull)

/** True while a Better Auth session is present. A signed-in account wins over a sync key. */
let account = false
const active = () => account || hasSyncKey()

let timer: ReturnType<typeof setTimeout> | undefined
let lastSeen = getState().updatedAt ?? 0
/** The phone holds no plan, or was set up again since it held one: the server's copy may have workouts it has never seen, so it is pulled and merged before anything is sent. */
let pullFirst = !getState().profile

type Target = 'account' | 'key'
/** The account endpoint answers 409 when its row is newer than the one sent: pull, merge and send again. */
class Conflict extends Error {}
const target = (): Target => account ? 'account' : 'key'

/** The target is fixed per run by the caller. The key path never carries cookies; the account path never carries the key. */
async function call(t: Target, method: 'GET' | 'PUT', body?: unknown): Promise<{ data: AppState | null; updatedAt: number }> {
  const res = await fetch(t === 'account' ? '/api/state' : '/api/sync', {
    method, headers: { ...(t === 'account' ? {} : { 'x-sync-key': localStorage.getItem(KEY) ?? '' }), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined,
    credentials: t === 'account' ? 'same-origin' : 'omit',
  })
  const json = await res.json().catch(() => ({}))
  if (t === 'account' && method === 'PUT' && res.status === 409) throw new Conflict()
  if (t === 'account' && res.status === 401) throw new Error('Sign in again to keep syncing.')
  if (!res.ok) throw new Error(json.error ?? `Sync failed (${res.status})`)
  // Merging a damaged copy could lose what is on this phone, so nothing is changed on either side.
  if (json.data && !checkSaved(json.data)) throw new Error('Your synced copy can’t be read. Nothing on this phone was changed.')
  return json
}

const snapshot = (s: AppState): AppState => ({ ...s, current: null })
/** The synced content of a state, key order ignored and an empty list the same as none: equal means the server already has everything the device has. */
const content = (s: AppState) => JSON.stringify({ ...s, current: null, updatedAt: 0 }, (_k, v) =>
  Array.isArray(v) ? (v.length ? v : undefined) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)

export async function syncNow() {
  if (!active()) return
  const t = target()
  setStatus({ phase: 'syncing' })
  // At most one retry per run, and only for a 409 on the account path.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const remote = await call(t, 'GET')
      if (t !== target()) return // sign-in or sign-out during the request: the session subscriber has started a fresh run
      const local = getState()
      pullFirst = false
      if (!remote.data) {
        if (local.profile) { const at = local.updatedAt || Date.now(); await call(t, 'PUT', { data: snapshot(local), updatedAt: at }); lastSeen = at }
      } else {
        const merged = mergeStates(local, remote.data)
        // Whole content, not just history: a settings-only edit the server missed (offline, or the app closed inside
        // the push debounce) must be sent, not restamped as the server's copy and kept only here.
        const sameAsRemote = content(merged) === content(remote.data)
        const at = sameAsRemote ? remote.updatedAt : Math.max(Date.now(), remote.updatedAt) // never older than the row we pulled, or a fast clock elsewhere would 409 the retry too
        applyRemote({ ...merged, updatedAt: at }); lastSeen = at
        if (!sameAsRemote) await call(t, 'PUT', { data: snapshot({ ...merged, updatedAt: at }), updatedAt: at })
      }
      setStatus({ phase: 'synced', at: Date.now() })
      return
    } catch (e) {
      if (t !== target()) return
      if (e instanceof Conflict && attempt === 0) continue
      setStatus({ phase: 'error', message: e instanceof Conflict ? 'Another device saved first. Try again.' : e instanceof Error ? e.message : 'Sync failed' })
      return
    }
  }
}

export async function connect(key: string): Promise<void> {
  localStorage.setItem(KEY, key.trim())
  await syncNow()
  if (status.phase === 'error') localStorage.removeItem(KEY)
}
/** Runs the account pull and records how it ended. Also the "Try again" on the loading screen. */
export async function pullAccount(id: string) {
  setPull({ id, phase: 'pending' })
  await syncNow()
  if (account && authClient.$store.atoms.session.get()?.data?.user?.id === id) setPull({ id, phase: status.phase === 'error' ? 'failed' : 'ok' })
}

export function disconnect() { localStorage.removeItem(KEY); clearTimeout(timer); setStatus({ phase: 'off' }) }

/** Call once at startup: pulls the cloud copy, then pushes local changes shortly after each edit. */
export function startSync() {
  subscribe(() => {
    const at = getState().updatedAt ?? 0
    if (!getState().profile) { pullFirst = true; clearTimeout(timer); return } // a waiting send would send the emptied state
    if (!active() || at === lastSeen) return
    lastSeen = at
    clearTimeout(timer)
    timer = setTimeout(async () => {
      if (pullFirst) return void syncNow()
      const t = target()
      try { setStatus({ phase: 'syncing' }); await call(t, 'PUT', { data: snapshot(getState()), updatedAt: at }); if (t === target()) setStatus({ phase: 'synced', at: Date.now() }) }
      catch (e) { if (t !== target()) return; if (e instanceof Conflict) return void syncNow(); setStatus({ phase: 'error', message: e instanceof Error ? e.message : 'Sync failed' }) }
    }, 1500)
  })
  // Follow the account: sign-in pulls and merges (or fills an empty row); sign-out falls back to the sync key, if any.
  let who: string | null = null, seen = false
  authClient.$store.atoms.session.subscribe((v: { data?: { user?: { id?: string }; session?: { expiresAt?: unknown } } | null; error?: unknown; isPending?: boolean }) => {
    if (v.isPending) return
    const id = v.data?.user?.id ?? null
    const at = expiryOf(v.data?.session?.expiresAt)
    if (id && at !== null) rememberExpiry(at)
    else if (!id && !unreachable(v.error)) forgetExpiry() // signed out or expired; offline keeps the remembered end
    if (seen && id === who) return
    seen = true; who = id; account = !!id
    clearTimeout(timer)
    if (id) {
      // Another account's data never merges into this one: clear the device first (reset drops an open workout,
      // then applyRemote drops reset's fresh timestamp so the account's copy wins the merge).
      if (!ownsLocal(localOwner(), id)) { actions.reset(); applyRemote({ profile: null, history: [], current: null, cursor: 0 }) }
      setLocalOwner(id)
      void pullAccount(id)
    } else if (active()) void syncNow(); else setStatus({ phase: 'off' })
  })
  // Back online: a push that failed offline is sent now, not at the next edit.
  if (typeof window !== 'undefined') window.addEventListener('online', () => { if (active()) void syncNow() })
  // If the session check hangs, a stored key still syncs (key path, no cookies) after 3 seconds.
  setTimeout(() => { if (!seen && hasSyncKey()) void syncNow() }, 3000)
}
