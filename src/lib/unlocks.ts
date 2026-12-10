import { actions } from './store'

/**
 * Programs unlocked with a code live on the account (api/unlock). Once seen they are kept on this device too,
 * so signing out never takes a program away mid-plan, and any device that signs in gets them back.
 */
export async function refreshUnlocks(): Promise<void> {
  try {
    const r = await fetch('/api/unlock', { credentials: 'same-origin' })
    if (!r.ok) return
    const j = await r.json() as { programs?: unknown }
    if (Array.isArray(j.programs)) actions.addUnlocks(j.programs.filter((p): p is string => typeof p === 'string'))
  } catch { /* offline: keep what this device already has */ }
}

export type Redeem = { ok: true; unlocked: string } | { ok: false; error: string }
export async function redeemCode(code: string): Promise<Redeem> {
  try {
    const r = await fetch('/api/unlock', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) })
    const j = await r.json().catch(() => ({})) as { programs?: string[]; unlocked?: string; error?: string }
    if (!r.ok || !j.unlocked) return { ok: false, error: j.error ?? 'Couldn’t check the code. Try again soon.' }
    actions.addUnlocks(j.programs ?? [j.unlocked])
    return { ok: true, unlocked: j.unlocked }
  } catch {
    return { ok: false, error: 'Couldn’t reach the server. Check your connection and try again.' }
  }
}
