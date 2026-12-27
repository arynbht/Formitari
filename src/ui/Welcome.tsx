import { useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { authClient } from '../lib/auth'
import { pullAccount } from '../lib/sync'
import { AccountForm, type Mode } from './Account'
import { BodyFigure } from './BodyFigure'
import { MainButton, Notice, QuietButton, State } from './kit'
import './welcome.css'

/** What is on this phone: nothing, data no account has claimed yet, or data that belongs to an account. */
export type LocalData = 'none' | 'unowned' | 'owned'

const signOut = () => { void authClient.signOut().catch(() => {}) }

/** The first screen when signed out: the body and one sentence, then its own page for signing in or creating an account. */
export function Welcome({ offline, local }: { offline: boolean; local: LocalData }) {
  const [page, setPage] = useState<Mode | null>(null)
  const session = authClient.useSession()
  const checking = session.isPending || session.isRefetching
  const note = offline && (
    <div className="welcome-offline">
      <Notice tone="warn"><span>{typeof navigator !== 'undefined' && navigator.onLine ? 'We can’t reach the sign-in server right now. Try again in a moment.' : 'You’re offline. Connect to the internet to sign in.'}</span></Notice>
      <QuietButton float disabled={checking} onClick={() => { void session.refetch() }}>{checking ? 'Checking…' : 'Try again'}</QuietButton>
    </div>
  )

  if (!page) {
    return (
      <main className="welcome welcome-first">
        <p className="welcome-name">WorkStep</p>
        <div className="welcome-figure">
          <BodyFigure crop="thighs" load={{ Quads: 1, Glutes: 1, Hamstrings: 1 }} />
          <p className="welcome-sr">The figure shows quads, glutes and hamstrings.</p>
        </div>
        <h1>Know what to lift today</h1>
        {note}
        <div className="welcome-acts">
          <MainButton onClick={() => setPage('in')}>Sign in</MainButton>
          <QuietButton float onClick={() => setPage('up')}>Create account</QuietButton>
        </div>
      </main>
    )
  }
  const up = page === 'up'
  return (
    <main className="welcome welcome-form">
      <button type="button" className="icon-btn welcome-back" aria-label="Back" onClick={() => setPage(null)}><ChevronLeft size={24} aria-hidden="true" /></button>
      <h1>{up ? 'Create account' : 'Sign in'}</h1>
      <p className="welcome-lead">{!up ? 'Your plan and history load onto this phone.'
        : <>Your plan, starting weights and history, kept with your account on any phone.{' '}
          {/* A new account is never the owner of owned data, so sign-up clears it (sync.ts); only unowned data moves. */}
          {local === 'unowned' ? 'The workouts already on this phone move into your new account.'
            : local === 'owned' ? 'This phone has another account’s workouts. Creating an account clears them from this phone. Anything that account already synced stays with it.'
            : 'Then answer four short questions to set up your plan.'}</>}</p>
      {!up && local === 'owned' && <p className="welcome-warn">Signing in to a different account than last time clears this phone’s workouts. Anything already synced stays with that account.</p>}
      {note}
      <AccountForm key={page} mode={page} />
      <QuietButton onClick={() => setPage(up ? 'in' : 'up')}>{up ? 'I already have an account' : 'Create an account instead'}</QuietButton>
      <a className="welcome-privacy" href="#privacy">What WorkStep stores</a>
    </main>
  )
}

/** Shown while a signed-in device with no profile waits for the account's data, or when that pull failed. */
export function Loading({ failed, userId }: { failed: boolean; userId: string | null }) {
  return (
    <main className="welcome-wait" aria-busy={!failed}>
      <p className="welcome-name">WorkStep</p>
      {failed ? (
        <State kind="error" title="Couldn’t load your account" action={<>
          <MainButton onClick={() => { if (userId) void pullAccount(userId) }}>Try again</MainButton>
          <QuietButton onClick={signOut}>Sign out</QuietButton>
        </>}>Check your connection, then try again.</State>
      ) : <State kind="loading" title="Loading your plan…" action={userId && <QuietButton float onClick={signOut}>Sign out</QuietButton>} />}
    </main>
  )
}
