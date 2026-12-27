import { useSyncExternalStore } from 'react'
import { getState, subscribe } from './store'

// The rest timer lives outside the screen that shows it, as the time it ends, so it is still right when that
// screen comes back. In memory only: a reload drops it.
export interface Rest {
  workoutId: string
  /** When it ends, in ms. */
  end: number
  /** Its full length in seconds. */
  total: number
}

/** How long a finished timer stays up. */
const LINGER_MS = 4000

let rest: Rest | null = null
const listeners = new Set<() => void>()
function set(next: Rest | null) {
  rest = next
  listeners.forEach(l => l())
}

export const getRest = () => rest
export const subscribeRest = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
export const useRest = () => useSyncExternalStore(subscribeRest, getRest)

/** Starts resting in the open workout; does nothing without one. */
export function startRest(seconds: number, now = Date.now()) {
  const workoutId = getState().current?.id
  if (workoutId) set({ workoutId, end: now + seconds * 1000, total: seconds })
}
export function addRest(seconds: number) {
  if (rest) set({ ...rest, end: rest.end + seconds * 1000, total: rest.total + seconds })
}
export function clearRest() {
  if (rest) set(null)
}

/** What the timer shows at `now`, or null when there is nothing to show. */
export function restView(timer: Rest | null, now: number) {
  if (!timer || now >= timer.end + LINGER_MS) return null
  const remaining = Math.max(0, Math.ceil((timer.end - now) / 1000))
  return { remaining, percent: Math.min(100, (1 - remaining / Math.max(1, timer.total)) * 100) }
}

// However the workout ends (saved, thrown away, gone stale), its rest goes with it.
subscribe(() => { if (rest && rest.workoutId !== getState().current?.id) clearRest() })
