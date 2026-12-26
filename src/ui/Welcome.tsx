import { useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { authClient } from '../lib/auth'
import { pullAccount } from '../lib/sync'
import { AccountForm, type Mode } from './Account'
import { Notice } from './kit'
import { setupPhoto } from './media'
import './onboarding.css'
import './welcome.css'

/** What is on this phone: nothing, data no account has claimed yet, or data that belongs to an account. */
export type LocalData = 'none' | 'unowned' | 'owned'

/** The first screen when signed out: a landing page, then its own page for signing in or creating an account. */
export function Welcome({ offline, local }: { offline: boolean; local: LocalData }) {
  const [page, setPage] = useState<Mode | null>(null)
  const note = offline && <Notice tone="warn"><span>{typeof navigator !== 'undefined' && navigator.onLine ? 'We can’t reach the sign-in server right now. Try again in a moment.' : 'You’re offline. Connect to the internet to sign in.'}</span></Notice>

  if (!page) {
    return (
      <main className="onboard ob-page ob-first welcome">
        <div className="ob-hero welcome-hero">
          <img className="ob-hero-img" src={setupPhoto} alt="" />
          <span className="ob-mark">WorkStep</span>
          <div className="stack-sm ob-title">
            <h1>Know what to lift today</h1>
            <p>Your plan, starting weights and history, kept with your account on any phone.</p>
          </div>
        </div>
        <div className="stack-sm welcome-note">{note}</div>
        <div className="ob-dock welcome-dock">
          <button className="btn primary grow" onClick={() => setPage('in')}>Sign in</button>
          <button className="btn grow" onClick={() => setPage('up')}>Create account</button>
        </div>
      </main>
    )
  }
  const up = page === 'up'
  return (
    <main className="onboard ob-page welcome welcome-form">
      <div className="stack-sm">
        <button className="btn quiet welcome-back" onClick={() => setPage(null)}><ChevronLeft size={20} aria-hidden="true" /> Back</button>
        <div className="stack-sm ob-title">
          <h1>{up ? 'Create account' : 'Sign in'}</h1>
          <p>{!up ? 'Your plan and history load onto this phone.'
            // A new account is never the owner of owned data, so sign-up clears it (sync.ts); only unowned data moves.
            : local === 'unowned' ? 'The workouts already on this phone move into your new account.'
            : local === 'owned' ? 'This phone has another account’s workouts. Creating an account clears them from this phone. Anything that account already synced stays with it.'
            : 'Then answer four short questions to set up your plan.'}</p>
        </div>
      </div>
      <div className="stack">
        {note}
        <AccountForm key={page} mode={page} />
        {!up && local === 'owned' && <p className="muted xs">Signing in to a different account than last time clears this phone’s workouts. Anything already synced stays with that account.</p>}
        <button className="btn quiet welcome-switch" onClick={() => setPage(up ? 'in' : 'up')}>{up ? 'I already have an account' : 'Create an account instead'}</button>
      </div>
    </main>
  )
}

/** Shown while a signed-in device with no profile waits for the account's data, or when that pull failed. */
export function Loading({ failed, userId }: { failed: boolean; userId: string | null }) {
  return (
    <main className="welcome-wait" aria-busy={!failed}>
      <span className="ob-mark">WorkStep</span>
      {failed ? (
        <div className="stack-sm welcome-wait-body">
          <h1>Couldn’t load your account</h1>
          <p className="muted">Check your connection, then try again.</p>
          <div className="row">
            <button className="btn primary grow" onClick={() => { if (userId) void pullAccount(userId) }}>Try again</button>
            <button className="btn grow" onClick={() => { void authClient.signOut().catch(() => {}) }}>Sign out</button>
          </div>
        </div>
      ) : <p className="muted" role="status">Loading your plan…</p>}
    </main>
  )
}
