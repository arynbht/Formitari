import { useSyncExternalStore } from 'react'

// "Machines busy" is a short-lived fact about the gym floor, so it lives in memory only:
// keyed by workout id, gone on reload, never written to history or storage.
const busy = new Set<string>()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(l => l())
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

export function setMachinesBusy(workoutId: string, on: boolean) {
  if (busy.has(workoutId) === on) return
  if (on) busy.add(workoutId)
  else busy.delete(workoutId)
  emit()
}

export function useMachinesBusy(workoutId: string): boolean {
  return useSyncExternalStore(subscribe, () => busy.has(workoutId), () => false)
}
