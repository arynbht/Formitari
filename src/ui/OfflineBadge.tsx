import { useSyncExternalStore } from 'react'
import { WifiOff } from 'lucide-react'

const subscribe = (cb: () => void) => { window.addEventListener('online', cb); window.addEventListener('offline', cb); return () => { window.removeEventListener('online', cb); window.removeEventListener('offline', cb) } }

/** A small pill while the phone has no connection: the workout still works and saves on the device. */
export function OfflineBadge() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true)
  if (online) return null
  return <div className="offline-badge" role="status"><WifiOff size={14} aria-hidden="true" />Offline · saved on this phone</div>
}
