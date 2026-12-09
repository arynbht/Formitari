import { useRef, useState, type ReactNode } from 'react'
import { CalendarPlus, Download, FileUp, Upload } from 'lucide-react'
import type { Profile } from '../types'
import { trainingCalendar } from '../lib/ics'
import { importCsv } from '../lib/importCsv'
import { actions } from '../lib/store'
import { connect, disconnect, hasSyncKey, syncNow, useSyncStatus } from '../lib/sync'
import { Notice } from './kit'
import { Account } from './Account'
import { authClient, useAccount } from '../lib/auth'
import './settings.css'
import { Choices, EXPERIENCE, Gear, GOALS, Schedule, UnitAndBody } from './ProfileFields'

const GROUPS = [
  { id: 'training', label: 'Training' },
  { id: 'gear', label: 'Gear' },
  { id: 'reminders', label: 'Reminders' },
  { id: 'units', label: 'Units and body' },
  { id: 'account', label: 'Account' },
  { id: 'sync', label: 'Cloud sync' },
  { id: 'data', label: 'Your data' },
  { id: 'danger', label: 'Danger zone' },
]

function Group({ id, title, hint, danger, children }: { id: string; title: string; hint?: ReactNode; danger?: boolean; children: ReactNode }) {
  return (
    <section id={id} className={`ss-group${danger ? ' ss-danger' : ''}`} aria-labelledby={`${id}-h`}>
      <div className="ss-head"><h2 id={`${id}-h`}>{title}</h2>{hint && <p className="muted small">{hint}</p>}</div>
      <div className="stack">{children}</div>
    </section>
  )
}

export function Settings({ profile }: { profile: Profile }) {
  const set = actions.patchProfile
  const file = useRef<HTMLInputElement>(null)
  const csv = useRef<HTMLInputElement>(null)
  const [time, setTime] = useState('18:00')
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [syncKey, setSyncKey] = useState('')
  const sync = useSyncStatus()
  const { user } = useAccount()
  const syncLine = sync.phase === 'syncing' ? 'Syncing…' : sync.phase === 'synced' ? `Synced ${sync.at ? new Date(sync.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''}` : sync.phase === 'error' ? sync.message : 'Connected'

  const exportData = () => {
    const url = URL.createObjectURL(new Blob([actions.exportJSON()], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = `workstep-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(url)
    setMsg({ tone: 'ok', text: 'Backup downloaded.' })
  }
  const importData = async (f?: File) => {
    if (!f) return
    const ok = actions.importJSON(await f.text())
    setMsg(ok ? { tone: 'ok', text: 'Backup restored.' } : { tone: 'bad', text: 'That file isn’t a WorkStep backup, so nothing changed.' })
  }

  const save = (name: string, mime: string, text: string) => {
    const url = URL.createObjectURL(new Blob([text], { type: mime }))
    const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url)
  }
  const importCsvFile = async (f?: File) => {
    if (!f) return
    const r = importCsv(await f.text(), profile.unit)
    if (r.error) return setMsg({ tone: 'bad', text: r.error })
    const added = actions.importHistory(r.records)
    setMsg({ tone: 'ok', text: `Imported ${r.imported} sets across ${added} workout days.${r.skipped ? ` ${r.skipped} rows skipped.` : ''}${r.unmatched.length ? ` Not recognised: ${r.unmatched.join(', ')}.` : ''}` })
  }

  return (
    <div className="ss-page">
      <div className="page-head"><h1>Settings</h1><p className="muted">Changing days per week restarts the split at day 1. Everything else keeps your place.</p></div>
      <nav className="ss-jump" aria-label="Jump to a section">
        {GROUPS.filter(g => !(user && g.id === 'sync')).map(g => <a key={g.id} className="chip" href={`#${g.id}`}>{g.label}</a>)}
      </nav>
      <Group id="training" title="Training">
        <div className="stack-sm"><span className="small ss-label">Goal</span><Choices label="Goal" items={GOALS} value={profile.goal} onPick={goal => set({ goal })} /></div>
        <div className="stack-sm"><span className="small ss-label">Experience</span><Choices label="Experience" items={EXPERIENCE} value={profile.experience} onPick={experience => set({ experience })} /></div>
        <Schedule p={profile} set={set} />
        <label className="ss-switch">
          <input type="checkbox" checked={profile.pairExercises !== false} onChange={e => set({ pairExercises: e.target.checked })} />
          <span className="ss-switch-text"><b>Supersets to save time</b><span className="muted small">Intermediate and Advanced, sessions of 45 minutes or less. Pairs small exercises that don’t share a muscle.</span></span>
          <span className="ss-track" aria-hidden="true" />
        </label>
      </Group>
      <Group id="gear" title="Gear"><Gear key={profile.unit} p={profile} set={set} /></Group>
      <Group id="reminders" title="Reminders" hint="Add your training days to any calendar app. It repeats weekly and alerts you 15 minutes before. Works offline, no account needed.">
        <label className="field">Usual start time<input type="text" className="input" inputMode="numeric" value={time} onChange={e => setTime(e.target.value)} aria-label="Start time (24-hour, HH:MM)" /></label>
        <button className="btn" disabled={!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)} onClick={() => save('workstep-training.ics', 'text/calendar', trainingCalendar(profile, time))}><CalendarPlus size={18} /> Download calendar reminders</button>
      </Group>
      <Group id="units" title="Units and body"><UnitAndBody p={profile} set={set} /></Group>
      <Group id="account" title="Account" hint="Optional. WorkStep works fully without one.">
        <Account />
        {user && (
          <div className="stack-sm" id="account-sync">
            <Notice tone={sync.phase === 'error' ? 'bad' : sync.phase === 'synced' ? 'ok' : 'info'}><span role="status">{syncLine}</span></Notice>
            {sync.phase === 'error' && sync.message === 'Sign in again to keep syncing.'
              ? <button className="btn primary" onClick={async () => { try { await authClient.signOut() } catch { /* session already gone */ } }}>Sign in again</button>
              : <button className="btn" onClick={() => syncNow()} disabled={sync.phase === 'syncing'}>Sync now</button>}
          </div>
        )}
      </Group>
      {!user && <section id="sync" className="ss-group" aria-label="Cloud sync">
        <div className="ss-head"><h2>Cloud sync</h2><p className="muted small">Optional. Keep your history on every device with a private sync key. Anyone with the key can read your data, so make it long and keep it to yourself.</p></div>
        {hasSyncKey() ? (
          <div className="stack-sm">
            <Notice tone={sync.phase === 'error' ? 'bad' : sync.phase === 'synced' ? 'ok' : 'info'}>
              <span>{syncLine}</span>
            </Notice>
            <div className="row"><button className="btn grow" onClick={() => syncNow()}>Sync now</button><button className="btn quiet grow" onClick={() => disconnect()}>Disconnect</button></div>
          </div>
        ) : (
          <div className="stack-sm">
            <label className="field">Sync key (16+ characters)
              <input type="text" className="input" autoComplete="off" spellCheck={false} value={syncKey} onChange={e => setSyncKey(e.target.value)} placeholder="e.g. a passphrase only you know" /></label>
            {sync.phase === 'error' && <Notice tone="bad"><span>{sync.message}</span></Notice>}
            <button className="btn primary" disabled={syncKey.trim().length < 16 || sync.phase === 'syncing'} onClick={() => connect(syncKey)}>Connect</button>
            <span className="muted xs">On a new device, enter the same key to pull your data down. The newest copy wins.</span>
          </div>
        )}
      </section>}
      <Group id="data" title="Your data" hint="Everything lives on this device unless you turn on sync. CSV import reads set-per-row exports (date, exercise, weight, reps) from apps like Strong or Hevy.">
        {msg && <Notice tone={msg.tone}><span>{msg.text}</span></Notice>}
        <div className="row wrap">
          <button className="btn" onClick={exportData}><Download size={18} /> Export backup</button>
          <button className="btn" onClick={() => file.current?.click()}><Upload size={18} /> Import backup</button>
          <button className="btn" onClick={() => csv.current?.click()}><FileUp size={18} /> Import CSV history</button>
          <input ref={csv} type="file" accept=".csv,text/csv" hidden onChange={e => { importCsvFile(e.target.files?.[0]); e.target.value = '' }} />
          <input ref={file} type="file" accept="application/json" hidden onChange={e => { importData(e.target.files?.[0]); e.target.value = '' }} />
        </div>
      </Group>
      <Group id="danger" title="Danger zone" hint="These can’t be undone." danger>
        {!confirm
          ? <button className="btn quiet danger" onClick={() => setConfirm(true)}>Reset everything</button>
          : <div className="stack-sm"><Notice tone="bad"><b>This deletes your profile and all history.</b><span>Export a backup first if you might want it back.</span></Notice>
            <div className="row"><button className="btn danger grow" onClick={() => actions.reset()}>Delete everything</button><button className="btn grow" onClick={() => setConfirm(false)}>Keep my data</button></div></div>}
      </Group>
    </div>
  )
}
