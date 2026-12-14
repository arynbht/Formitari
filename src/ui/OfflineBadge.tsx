import { useSyncExternalStore } from 'react'

const subscribe = (cb: () => void) => { window.addEventListener('online', cb); window.addEventListener('offline', cb); return () => { window.removeEventListener('online', cb); window.removeEventListener('offline', cb) } }

/** A small pill while the phone has no connection: the workout still works and saves on the device. */
export function OfflineBadge() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true)
  if (online) return null
  return <div className="offline-badge" role="status">Offline · saved on this phone</div>
}
