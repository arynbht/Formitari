import { useSyncExternalStore } from 'react'
import type { AppState } from '../types'
import { mergeStates } from './merge'
import { applyRemote, getState, subscribe } from './store'

const KEY = 'workstep-sync-key'
export type SyncStatus = { phase: 'off' | 'syncing' | 'synced' | 'error'; message?: string; at?: number }

let status: SyncStatus = { phase: localStorage.getItem(KEY) ? 'syncing' : 'off' }
const listeners = new Set<() => void>()
const setStatus = (s: SyncStatus) => { status = s; listeners.forEach(l => l()) }
export const useSyncStatus = () => useSyncExternalStore(cb => { listeners.add(cb); return () => { listeners.delete(cb) } }, () => status)
export const hasSyncKey = () => !!localStorage.getItem(KEY)

let timer: ReturnType<typeof setTimeout> | undefined
let lastSeen = getState().updatedAt ?? 0

async function call(method: 'GET' | 'PUT', body?: unknown): Promise<{ data: AppState | null; updatedAt: number }> {
  const res = await fetch('/api/sync', {
    method, headers: { 'x-sync-key': localStorage.getItem(KEY) ?? '', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error ?? `Sync failed (${res.status})`)
  return json
}

const snapshot = (s: AppState): AppState => ({ ...s, current: null })

export async function syncNow() {
  if (!hasSyncKey()) return
  setStatus({ phase: 'syncing' })
  try {
    const remote = await call('GET')
    const local = getState()
    if (!remote.data) {
      if (local.profile) { const at = local.updatedAt || Date.now(); await call('PUT', { data: snapshot(local), updatedAt: at }); lastSeen = at }
    } else {
      const merged = mergeStates(local, remote.data)
      const sameAsRemote = JSON.stringify(merged.history.map(h => h.id)) === JSON.stringify(remote.data.history.map(h => h.id)) && merged.cursor === remote.data.cursor && (merged.bodyLog?.length ?? 0) === (remote.data.bodyLog?.length ?? 0)
      const at = sameAsRemote ? remote.updatedAt : Date.now()
      applyRemote({ ...merged, updatedAt: at }); lastSeen = at
      if (!sameAsRemote) await call('PUT', { data: snapshot({ ...merged, updatedAt: at }), updatedAt: at })
    }
    setStatus({ phase: 'synced', at: Date.now() })
  } catch (e) {
    setStatus({ phase: 'error', message: e instanceof Error ? e.message : 'Sync failed' })
  }
}

export async function connect(key: string): Promise<void> {
  localStorage.setItem(KEY, key.trim())
  await syncNow()
  if (status.phase === 'error') localStorage.removeItem(KEY)
}
export function disconnect() { localStorage.removeItem(KEY); clearTimeout(timer); setStatus({ phase: 'off' }) }

/** Call once at startup: pulls the cloud copy, then pushes local changes shortly after each edit. */
export function startSync() {
  subscribe(() => {
    const at = getState().updatedAt ?? 0
    if (!hasSyncKey() || at === lastSeen || !getState().profile) return
    lastSeen = at
    clearTimeout(timer)
    timer = setTimeout(async () => {
      try { setStatus({ phase: 'syncing' }); await call('PUT', { data: snapshot(getState()), updatedAt: at }); setStatus({ phase: 'synced', at: Date.now() }) }
      catch (e) { setStatus({ phase: 'error', message: e instanceof Error ? e.message : 'Sync failed' }) }
    }, 1500)
  })
  void syncNow()
}
