import { useEffect } from 'react'

type Sentinel = { release(): Promise<void> }
type WakeNav = Navigator & { wakeLock?: { request(type: 'screen'): Promise<Sentinel> } }

/** Keeps the screen on while `active`, so a rest timer is still on screen between sets. A no-op where the browser has no Wake Lock API. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    const api = (navigator as WakeNav).wakeLock
    if (!active || !api) return
    let sentinel: Sentinel | null = null, stopped = false
    const take = () => { api.request('screen').then(s => { if (stopped) void s.release(); else sentinel = s }, () => { /* refused (low battery, hidden tab): keep going */ }) }
    // The browser drops the lock whenever the page is hidden; take it again on return.
    const onVisible = () => { if (!document.hidden && !stopped) take() }
    take()
    document.addEventListener('visibilitychange', onVisible)
    return () => { stopped = true; document.removeEventListener('visibilitychange', onVisible); void sentinel?.release() }
  }, [active])
}
