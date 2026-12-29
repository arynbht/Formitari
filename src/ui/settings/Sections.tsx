import { useState } from 'react'
import { CalendarPlus } from 'lucide-react'
import type { Profile } from '../../types'
import { authClient, useAccount } from '../../lib/auth'
import { trainingCalendar } from '../../lib/ics'
import { stretchDays } from '../../lib/schedule'
import { actions } from '../../lib/store'
import { connect, disconnect, hasSyncKey, syncNow, useSyncStatus } from '../../lib/sync'
import { MainButton, Notice, QuietButton } from '../kit'
import { Account } from '../Account'
import { Choices, EXPERIENCE, GOALS, TrainingStyle } from '../ProfileFields'
import { download } from './Data'

export function TrainingPage({ profile }: { profile: Profile }) {
  const set = actions.patchProfile
  return (
    <>
      <div className="st-field"><h2>Goal</h2><Choices label="Goal" items={GOALS} value={profile.goal} onPick={goal => set({ goal })} /></div>
      <div className="st-field"><h2>Experience</h2><Choices label="Experience" items={EXPERIENCE} value={profile.experience} onPick={experience => set({ experience })} /></div>
      <div className="st-field"><h2>Training style</h2><TrainingStyle p={profile} set={set} /></div>
      <label className="ss-switch">
        <input type="checkbox" checked={profile.pairExercises !== false} onChange={e => set({ pairExercises: e.target.checked })} />
        <span className="ss-switch-text"><b>Supersets to save time</b><span className="muted small">Intermediate and Advanced, sessions of 45 minutes or less. Pairs small exercises that don’t share a muscle.</span></span>
        <span className="ss-track" aria-hidden="true" />
      </label>
    </>
  )
}

export function RemindersPage({ profile, time, onTime }: { profile: Profile; time: string; onTime: (t: string) => void }) {
  return (
    <>
      <p className="st-note">A calendar file that repeats weekly and alerts you 15 minutes before{stretchDays(profile).length ? ', with your stretch days as their own shorter events' : ''}. Works offline, no account needed.</p>
      <label className="field">Usual start time<input type="time" className="input st-time" value={time} onChange={e => onTime(e.target.value)} /></label>
      <MainButton disabled={!time} onClick={() => download('formitari-training.ics', 'text/calendar', trainingCalendar(profile, time))}><CalendarPlus size={18} aria-hidden="true" /> Download calendar reminders</MainButton>
    </>
  )
}

function useSyncLine() {
  const sync = useSyncStatus()
  const line = sync.phase === 'syncing' ? 'Syncing…' : sync.phase === 'synced' ? `Synced ${sync.at ? new Date(sync.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''}` : sync.phase === 'error' ? sync.message : 'Connected'
  const tone = sync.phase === 'error' ? 'bad' : sync.phase === 'synced' ? 'ok' : 'info'
  return { sync, line, tone } as const
}

export function AccountPage() {
  const { user } = useAccount()
  const { sync, line, tone } = useSyncLine()
  return (
    <>
      <p className="st-note">Your plan, settings and workouts sync to your account, so any phone you sign in on picks them up.</p>
      <Account />
      {user && (
        <div className="st-actions" id="account-sync">
          <Notice tone={tone}><span role="status">{line}</span></Notice>
          {sync.phase === 'error' && sync.message === 'Sign in again to keep syncing.'
            ? <MainButton onClick={async () => { try { await authClient.signOut() } catch { /* session already gone */ } }}>Sign in again</MainButton>
            : <QuietButton float onClick={() => syncNow()} disabled={sync.phase === 'syncing'}>Sync now</QuietButton>}
        </div>
      )}
    </>
  )
}

export function SyncPage() {
  const [key, setKey] = useState('')
  const { sync, line, tone } = useSyncLine()
  return (
    <>
      <p className="st-note">Keep your history on every device with a private sync key. Anyone with the key can read your data, so make it long and keep it to yourself.</p>
      {hasSyncKey() ? (
        <div className="st-actions">
          <Notice tone={tone}><span>{line}</span></Notice>
          <QuietButton float onClick={() => syncNow()}>Sync now</QuietButton>
          <QuietButton onClick={() => disconnect()}>Disconnect</QuietButton>
        </div>
      ) : (
        <div className="st-actions">
          <label className="field">Sync key (16+ characters)
            <input type="text" className="input" autoComplete="off" spellCheck={false} value={key} onChange={e => setKey(e.target.value)} placeholder="e.g. a passphrase only you know" /></label>
          {sync.phase === 'error' && <Notice tone="bad"><span>{sync.message}</span></Notice>}
          <MainButton disabled={key.trim().length < 16 || sync.phase === 'syncing'} onClick={() => connect(key)}>Connect</MainButton>
          <p className="st-note">On a new device, enter the same key to pull your data down. The newest copy wins.</p>
        </div>
      )}
    </>
  )
}
