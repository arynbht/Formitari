import { useSyncExternalStore } from 'react'
import type { AppState } from '../types'
import { authClient, expiryOf, forgetExpiry, localOwner, ownsLocal, rememberExpiry, setLocalOwner, unreachable } from './auth'
import { mergeStates } from './merge'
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
  return json
}

const snapshot = (s: AppState): AppState => ({ ...s, current: null })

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
      if (!remote.data) {
        if (local.profile) { const at = local.updatedAt || Date.now(); await call(t, 'PUT', { data: snapshot(local), updatedAt: at }); lastSeen = at }
      } else {
        const merged = mergeStates(local, remote.data)
        const sameAsRemote = JSON.stringify(merged.history.map(h => h.id)) === JSON.stringify(remote.data.history.map(h => h.id)) && merged.cursor === remote.data.cursor && (merged.bodyLog?.length ?? 0) === (remote.data.bodyLog?.length ?? 0)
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
    if (!active() || at === lastSeen || !getState().profile) return
    lastSeen = at
    clearTimeout(timer)
    timer = setTimeout(async () => {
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
  // If the session check hangs, a stored key still syncs (key path, no cookies) after 3 seconds.
  setTimeout(() => { if (!seen && hasSyncKey()) void syncNow() }, 3000)
}
