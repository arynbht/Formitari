import { useState, type FormEvent } from 'react'
import { authClient, useAccount } from '../lib/auth'
import { Notice } from './kit'
import './account.css'

type Mode = 'up' | 'in'

function plainError(e: { code?: string; message?: string; status?: number } | null | undefined, mode: Mode): string {
  const code = e?.code ?? ''
  if (code === 'USER_ALREADY_EXISTS' || code.startsWith('USER_ALREADY_EXISTS')) return 'That email already has an account. Try signing in instead.'
  if (code === 'PASSWORD_TOO_SHORT') return 'Use a password of at least 8 characters.'
  if (code === 'INVALID_EMAIL') return 'That email doesn’t look right. Check it and try again.'
  if (code === 'INVALID_EMAIL_OR_PASSWORD') return 'Wrong email or password. Check both and try again.'
  if (e?.status === 429) return 'Too many tries. Wait a minute and try again.'
  if (e?.status === 0 || e?.status === undefined || (e.status ?? 0) >= 500) return 'Couldn’t reach the account service. Your workouts are safe on this device. Try again soon.'
  return mode === 'up' ? 'Couldn’t create the account. Check your details and try again.' : 'Couldn’t sign you in. Check your details and try again.'
}

export function Account() {
  const { user, pending } = useAccount()
  const [mode, setMode] = useState<Mode>('up')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const switchMode = (m: Mode) => { setMode(m); setError(null) }
  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    if (busy) return
    setBusy(true); setError(null)
    try {
      const addr = email.trim()
      const r = mode === 'up'
        ? await authClient.signUp.email({ email: addr, password, name: addr.split('@')[0] || addr })
        : await authClient.signIn.email({ email: addr, password })
      if (r.error) setError(plainError(r.error, mode))
      else setPassword('')
    } catch {
      setError(plainError(null, mode))
    } finally { setBusy(false) }
  }
  const signOut = async () => {
    setBusy(true); setError(null)
    try { await authClient.signOut() } catch { setError('Couldn’t sign you out. Try again.') } finally { setBusy(false) }
  }

  if (pending) return <p className="muted small" role="status">Checking your account…</p>
  if (user) {
    return (
      <div className="stack-sm acct">
        <p className="acct-who"><span className="muted small">Signed in as</span><b className="acct-email">{user.email}</b></p>
        {error && <Notice tone="bad"><span>{error}</span></Notice>}
        <button className="btn" type="button" disabled={busy} onClick={signOut}>Sign out</button>
        <span className="muted xs">Signing in or out never changes the workouts on this device.</span>
      </div>
    )
  }
  return (
    <form className="stack-sm acct" onSubmit={submit} noValidate>
      <div className="seg acct-seg" role="group" aria-label="Account action">
        <button type="button" aria-pressed={mode === 'up'} onClick={() => switchMode('up')}>Sign up</button>
        <button type="button" aria-pressed={mode === 'in'} onClick={() => switchMode('in')}>Sign in</button>
      </div>
      <label className="field">Email
        <input type="email" className="input" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} required value={email} onChange={e => setEmail(e.target.value)} aria-label="Account email" /></label>
      <label className="field">Password
        <input type="password" className="input" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} required minLength={mode === 'up' ? 8 : undefined} value={password} onChange={e => setPassword(e.target.value)} aria-label="Account password" aria-describedby="acct-help" /></label>
      <span id="acct-help" className="muted xs">{mode === 'up' ? 'At least 8 characters.' : 'The password you used to sign up.'}</span>
      {error && <Notice tone="bad"><span>{error}</span></Notice>}
      <button className="btn primary" type="submit" disabled={busy || !email.trim() || !password}>{busy ? 'Working…' : mode === 'up' ? 'Create account' : 'Sign in'}</button>
    </form>
  )
}
