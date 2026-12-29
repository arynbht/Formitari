import { useEffect, useRef, useState } from 'react'
import { authClient, expiryOf, storedExpiry, unreachable } from './auth'
import { usePull, type Pull } from './sync'

/** The screen the app opens on. */
export type Screen = 'loading' | 'auth' | 'onboarding' | 'app'
/** The session check: still running, signed in, signed out, or the server could not be reached. */
export type SessionCheck = 'pending' | 'ok' | 'none' | 'unreachable'
export type EntryInput = {
  session: SessionCheck
  /** The live session's end (epoch ms), when signed in. */
  expiresAt: number | null
  /** The last session's end remembered on this device. */
  storedExpiry: number | null
  /** The first pull for the signed-in account. */
  pull: Pull
  hasProfile: boolean
  now: number
}

/**
 * Sign-in comes first. Setup runs only for a signed-in account with no profile on the device or in the
 * account. Offline, the device's own data opens until the remembered session would have ended.
 */
export function entryScreen(i: EntryInput): Screen {
  if (i.session === 'pending') return 'loading'
  if (i.session === 'none') return 'auth'
  if (i.session === 'unreachable') return i.hasProfile && i.storedExpiry !== null && i.storedExpiry > i.now ? 'app' : 'auth'
  if (i.expiresAt !== null && i.expiresAt <= i.now) return 'auth'
  if (i.hasProfile) return 'app'
  return i.pull === 'ok' ? 'onboarding' : 'loading'
}

/** A session check that hangs this long counts as unreachable, so a weak signal never blocks a workout. */
const SLOW_MS = 5000

export function useEntry(hasProfile: boolean) {
  const s = authClient.useSession()
  const pull = usePull()
  const [slow, setSlow] = useState(false)
  const [, tick] = useState(0)
  useEffect(() => {
    if (!s.isPending) return
    const t = setTimeout(() => setSlow(true), SLOW_MS)
    return () => clearTimeout(t)
  }, [s.isPending])
  const user = s.data?.user ?? null
  const expiresAt = expiryOf(s.data?.session?.expiresAt)
  // At the session's end, check with the server again; the hard 24 hours end even with the app open.
  const refetch = s.refetch
  useEffect(() => {
    if (expiresAt === null) return
    const t = setTimeout(() => { tick(n => n + 1); void refetch() }, Math.min(Math.max(0, expiresAt - Date.now()) + 1000, 2 ** 31 - 1))
    return () => clearTimeout(t)
  }, [expiresAt, refetch])
  let session: SessionCheck = user ? 'ok' : s.isPending ? (slow ? 'unreachable' : 'pending') : unreachable(s.error) ? 'unreachable' : 'none'
  // Better Auth marks every refetch without session data as pending (each focus, or coming back online). Once the
  // first check has settled, keep its answer until the refetch ends, so an offline workout never flashes to loading.
  const settled = useRef<SessionCheck>('pending')
  if (session === 'pending' && settled.current !== 'pending') session = settled.current
  else settled.current = session
  const screen = entryScreen({ session, expiresAt, storedExpiry: storedExpiry(), pull: pull.id === user?.id ? pull.phase : 'pending', hasProfile, now: Date.now() })
  return { screen, offline: session === 'unreachable' || unreachable(s.error), pullFailed: !!user && pull.id === user.id && pull.phase === 'failed' }
}
