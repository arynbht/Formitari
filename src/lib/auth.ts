import { createAuthClient } from 'better-auth/react'

/** The one Better Auth client (same origin, /api/auth). Accounts are optional; nothing here touches local data. */
export const authClient = createAuthClient({ baseURL: typeof window === 'undefined' ? 'http://localhost' : window.location.origin, basePath: '/api/auth' })

/** The signed-in user, if any. `pending` is true while the first session check is in flight. */
export function useAccount() {
  const { data, isPending } = authClient.useSession()
  return { user: data?.user ?? null, pending: isPending }
}
