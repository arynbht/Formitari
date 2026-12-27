import { useState, type FormEvent } from 'react'
import { authClient, useAccount } from '../lib/auth'
import { Notice, QuietButton, Row } from './kit'
import './account.css'

export type Mode = 'up' | 'in'

/** The email last signed in with on this phone, to fill in next time. The password is never kept. */
const LAST_EMAIL = 'workstep-email'
const lastEmail = () => { try { return localStorage.getItem(LAST_EMAIL) ?? '' } catch { return '' } }
const rememberEmail = (email: string) => { try { localStorage.setItem(LAST_EMAIL, email) } catch { /* storage blocked: nothing is filled in next time */ } }

/** What went wrong, and the field it belongs to; `form` when it is neither field's doing. */
type Problem = { at: 'email' | 'password' | 'form'; text: string }

function plainError(e: { code?: string; message?: string; status?: number } | null | undefined, mode: Mode): Problem {
  const code = e?.code ?? ''
  if (code.startsWith('USER_ALREADY_EXISTS')) return { at: 'email', text: 'That email already has an account. Try signing in instead.' }
  if (code === 'PASSWORD_TOO_SHORT') return { at: 'password', text: 'Use a password of at least 8 characters.' }
  if (code === 'INVALID_EMAIL') return { at: 'email', text: 'That email doesn’t look right. Check it and try again.' }
  if (code === 'INVALID_EMAIL_OR_PASSWORD') return { at: 'password', text: 'Wrong email or password. Check both and try again.' }
  if (e?.status === 429) return { at: 'form', text: 'Too many tries. Wait a minute and try again.' }
  if (e?.status === 0 || e?.status === undefined || (e.status ?? 0) >= 500) return { at: 'form', text: 'Couldn’t reach the account service. Your workouts are safe on this device. Try again soon.' }
  return { at: 'form', text: mode === 'up' ? 'Couldn’t create the account. Check your details and try again.' : 'Couldn’t sign you in. Check your details and try again.' }
}

/** Email and password for one mode. A successful submit updates the session; the app then moves on by itself. */
export function AccountForm({ mode }: { mode: Mode }) {
  const [email, setEmail] = useState(() => (mode === 'in' ? lastEmail() : ''))
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)

  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    if (busy) return
    setBusy(true); setProblem(null)
    try {
      const addr = email.trim()
      const r = mode === 'up'
        ? await authClient.signUp.email({ email: addr, password, name: addr.split('@')[0] || addr })
        : await authClient.signIn.email({ email: addr, password })
      if (r.error) setProblem(plainError(r.error, mode))
      else { rememberEmail(addr); setPassword('') }
    } catch {
      setProblem(plainError(null, mode))
    } finally { setBusy(false) }
  }

  const under = (at: Problem['at']) => problem?.at === at && <div id={`acct-${at}-error`}><Notice tone="bad"><span>{problem.text}</span></Notice></div>

  return (
    <form className="acct-form" onSubmit={submit} noValidate>
      <div className="acct-field">
        <label className="field">Email
          <input id="acct-email" name="email" type="email" className="input" autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false} required value={email} onChange={e => { setEmail(e.target.value); setProblem(null) }} aria-label="Account email" aria-invalid={problem?.at === 'email'} aria-describedby={problem?.at === 'email' ? 'acct-email-error' : undefined} /></label>
        {under('email')}
      </div>
      <div className="acct-field">
        <label className="field">Password
          <input id="acct-password" name="password" type="password" className="input" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} required minLength={mode === 'up' ? 8 : undefined} value={password} onChange={e => { setPassword(e.target.value); setProblem(null) }} aria-label="Account password" aria-invalid={problem?.at === 'password'} aria-describedby={problem?.at === 'password' ? 'acct-password-error acct-help' : 'acct-help'} /></label>
        {under('password')}
        <span id="acct-help" className="muted xs">{mode === 'up' ? 'At least 8 characters.' : 'The password you used to sign up.'}</span>
      </div>
      <div className="acct-send">
        {under('form')}
        <button className="btn primary" type="submit" disabled={busy || !email.trim() || !password}>{busy ? 'Working…' : mode === 'up' ? 'Create account' : 'Sign in'}</button>
      </div>
    </form>
  )
}

/** The Settings view of the account: who is signed in, and Sign out. */
export function Account() {
  const { user, pending } = useAccount()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const signOut = async () => {
    setBusy(true); setError(null)
    try { await authClient.signOut() } catch { setError('Couldn’t sign you out. Try again.') } finally { setBusy(false) }
  }

  if (pending) return <p className="muted small" role="status">Checking your account…</p>
  if (!user) return <p className="muted small">You’re offline. Your account is checked again when you reconnect.</p>
  return (
    <div className="acct">
      <Row name={user.email} meta="Signed in as" trail={<QuietButton float disabled={busy} onClick={signOut}>Sign out</QuietButton>} />
      {error && <Notice tone="bad"><span>{error}</span></Notice>}
      <span className="muted xs">Signing out keeps your workouts on this phone. You stay signed in for 24 hours.</span>
    </div>
  )
}
