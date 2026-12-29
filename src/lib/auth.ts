import { createAuthClient } from 'better-auth/react'

/** The one Better Auth client (same origin, /api/auth). */
export const authClient = createAuthClient({ baseURL: typeof window === 'undefined' ? 'http://localhost' : window.location.origin, basePath: '/api/auth' })

/** The signed-in user, if any. `pending` is true while the first session check is in flight. */
export function useAccount() {
  const { data, isPending } = authClient.useSession()
  return { user: data?.user ?? null, pending: isPending }
}

/**
 * Device-side account facts. The owner is the account the local data belongs to; the expiry is the last
 * session's end, used only to open the app offline. Neither is ever sent to the server as proof of anything.
 */
const OWNER = 'workstep-owner', EXPIRES = 'workstep-session-expires'
const read = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch { /* storage blocked */ } }

export const localOwner = () => read(OWNER)
export const setLocalOwner = (id: string) => write(OWNER, id)
export function storedExpiry(): number | null { const n = Number(read(EXPIRES)); return read(EXPIRES) && Number.isFinite(n) ? n : null }
export const rememberExpiry = (at: number) => write(EXPIRES, String(at))
export const forgetExpiry = () => write(EXPIRES, null)
/** A session's `expiresAt` as epoch ms (the client may hand back a Date or a string). */
export function expiryOf(v: unknown): number | null {
  const t = v instanceof Date ? v.getTime() : typeof v === 'string' || typeof v === 'number' ? new Date(v).getTime() : NaN
  return Number.isFinite(t) ? t : null
}
/** True when a session check failed without a 401: the server could not be reached, so the session is unknown. */
export const unreachable = (error: unknown) => !!error && (error as { status?: number }).status !== 401
/** Local data with no owner is claimed by the first account; data owned by another account is not merged into this one. */
export const ownsLocal = (owner: string | null, id: string) => owner === null || owner === id
