import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { CalendarPlus, ChevronDown, ChevronLeft, Download, FileUp, Upload } from 'lucide-react'
import type { Profile } from '../types'
import { authClient, useAccount } from '../lib/auth'
import { trainingCalendar } from '../lib/ics'
import { importCsv } from '../lib/importCsv'
import { stretchDays } from '../lib/schedule'
import { actions } from '../lib/store'
import { connect, disconnect, hasSyncKey, syncNow, useSyncStatus } from '../lib/sync'
import { fmtWeight } from '../lib/units'
import { Notice } from './kit'
import { Account } from './Account'
import './settings.css'
import { Choices, EQUIPMENT, EXPERIENCE, Gear, GOALS, Schedule, TIGHT_SPOTS, TightSpots, TrainingStyle, UnitAndBody } from './ProfileFields'

/** One settings section: a row with its name and current value, opening in place. */
function Fold({ id, title, summary, open, onToggle, danger, children }: { id: string; title: string; summary: ReactNode; open: boolean; onToggle: () => void; danger?: boolean; children: ReactNode }) {
  return (
    <section id={id} className={`st-fold${danger ? ' st-danger' : ''}`} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="st-fold-h">
        <button type="button" className="st-fold-btn" aria-expanded={open} aria-controls={`${id}-body`} onClick={onToggle}>
          <span className="st-fold-title">{title}</span>
          <span className="st-fold-sum">{summary}</span>
          <ChevronDown className="st-fold-chev" size={20} aria-hidden="true" />
        </button>
      </h2>
      <div id={`${id}-body`} className="st-fold-body" data-open={open} inert={!open}><div className="st-fold-clip"><div className="st-fold-in stack">{children}</div></div></div>
    </section>
  )
}

export function Settings({ profile, onBack }: { profile: Profile; onBack: () => void }) {
  const set = actions.patchProfile
  const file = useRef<HTMLInputElement>(null)
  const csv = useRef<HTMLInputElement>(null)
  const [time, setTime] = useState('18:00')
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [syncKey, setSyncKey] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const page = useRef<HTMLDivElement>(null)
  const sync = useSyncStatus()
  const { user } = useAccount()
  const syncLine = sync.phase === 'syncing' ? 'Syncing…' : sync.phase === 'synced' ? `Synced ${sync.at ? new Date(sync.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''}` : sync.phase === 'error' ? sync.message : 'Connected'
  const fold = (id: string) => ({ id, open: open === id, onToggle: () => setOpen(o => (o === id ? null : id)) })

  // Bring the opened section's heading to the top. The last sections have too little under them
  // to scroll that far, so the page gets the missing room.
  useLayoutEffect(() => {
    const el = open ? document.getElementById(open) : null
    const root = page.current
    if (!el || !root) return
    root.style.paddingBottom = ''
    const main = root.parentElement!
    const below = root.getBoundingClientRect().bottom + parseFloat(getComputedStyle(main).paddingBottom) - el.getBoundingClientRect().top
    root.style.paddingBottom = `${Math.max(0, Math.ceil(window.innerHeight - below))}px`
    el.scrollIntoView({ block: 'start' })
  }, [open])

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

  // A row has room for about two names; longer lists are counted.
  const gearSummary = EQUIPMENT.every(e => profile.equipment.includes(e)) ? 'Full gym'
    : profile.equipment.length === 0 ? 'Bodyweight only' : profile.equipment.length > 2 ? `${profile.equipment.length} kinds` : profile.equipment.join(', ')
  const spots = (profile.tightSpots ?? []).map(r => TIGHT_SPOTS.find(t => t.v === r)?.label ?? r)
  const tightSummary = spots.length > 1 ? `${spots.length} areas` : spots.join(', ') || 'None'
  const stretchCount = stretchDays(profile).length
  const syncSummary = !hasSyncKey() ? 'Off' : sync.phase === 'error' ? 'Needs attention' : sync.phase === 'synced' ? 'On, up to date' : 'On'

  return (
    <div className="st-page" ref={page} data-switch={open ? true : undefined}>
      <button type="button" className="btn quiet sm st-back" onClick={onBack}><ChevronLeft size={20} aria-hidden="true" /> Back</button>
      <div className="page-head"><h1>Settings</h1></div>

      <div className="st-list">
        <Fold {...fold('training')} title="Training" summary={profile.goal}>
          <div className="stack-sm"><span className="small st-label">Goal</span><Choices label="Goal" items={GOALS} value={profile.goal} onPick={goal => set({ goal })} /></div>
          <div className="stack-sm"><span className="small st-label">Experience</span><Choices label="Experience" items={EXPERIENCE} value={profile.experience} onPick={experience => set({ experience })} /></div>
          <div className="stack-sm"><span className="small st-label">Training style</span><TrainingStyle p={profile} set={set} /></div>
          <label className="ss-switch">
            <input type="checkbox" checked={profile.pairExercises !== false} onChange={e => set({ pairExercises: e.target.checked })} />
            <span className="ss-switch-text"><b>Supersets to save time</b><span className="muted small">Intermediate and Advanced, sessions of 45 minutes or less. Pairs small exercises that don’t share a muscle.</span></span>
            <span className="ss-track" aria-hidden="true" />
          </label>
        </Fold>
        <Fold {...fold('schedule')} title="Schedule" summary={`${profile.daysPerWeek} days · ${profile.sessionMinutes} min${stretchCount ? ` · ${stretchCount} stretch` : ''}`}>
          <p className="muted small">Changing days per week starts the split at day 1. Everything else keeps your place.</p>
          <Schedule p={profile} set={set} />
        </Fold>
        <Fold {...fold('tight')} title="Tight spots" summary={tightSummary}><TightSpots p={profile} set={set} /></Fold>
        <Fold {...fold('gear')} title="Gear" summary={gearSummary}><Gear key={profile.unit} p={profile} set={set} /></Fold>
        <Fold {...fold('units')} title="Units and body" summary={`${profile.unit === 'kg' ? 'Kilograms' : 'Pounds'} · ${fmtWeight(profile.bodyweightKg, profile.unit)}`}><UnitAndBody p={profile} set={set} /></Fold>
      </div>

      <div className="st-list">
        <Fold {...fold('reminders')} title="Reminders" summary="Calendar alerts">
          <p className="muted small">A calendar file that repeats weekly and alerts you 15 minutes before{stretchCount ? ', with your stretch days as their own shorter events' : ''}. Works offline, no account needed.</p>
          <label className="field">Usual start time<input type="time" className="input st-time" value={time} onChange={e => setTime(e.target.value)} /></label>
          <button className="btn" disabled={!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)} onClick={() => save('workstep-training.ics', 'text/calendar', trainingCalendar(profile, time))}><CalendarPlus size={18} /> Download calendar reminders</button>
        </Fold>
        <Fold {...fold('account')} title="Account" summary={user ? user.email : 'Offline'}>
          <p className="muted small">Your plan, settings and workouts sync to your account, so any phone you sign in on picks them up.</p>
          <Account />
          {user && (
            <div className="stack-sm" id="account-sync">
              <Notice tone={sync.phase === 'error' ? 'bad' : sync.phase === 'synced' ? 'ok' : 'info'}><span role="status">{syncLine}</span></Notice>
              {sync.phase === 'error' && sync.message === 'Sign in again to keep syncing.'
                ? <button className="btn primary" onClick={async () => { try { await authClient.signOut() } catch { /* session already gone */ } }}>Sign in again</button>
                : <button className="btn" onClick={() => syncNow()} disabled={sync.phase === 'syncing'}>Sync now</button>}
            </div>
          )}
        </Fold>
        {!user && <Fold {...fold('sync')} title="Cloud sync" summary={syncSummary}>
          <p className="muted small">Keep your history on every device with a private sync key. Anyone with the key can read your data, so make it long and keep it to yourself.</p>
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
        </Fold>}
        <Fold {...fold('data')} title="Your data" summary="Backup, restore, import">
          <p className="muted small">Everything lives on this device unless you turn on sync. CSV import reads set-per-row exports (date, exercise, weight, reps) from apps like Strong or Hevy.</p>
          {msg && <Notice tone={msg.tone}><span>{msg.text}</span></Notice>}
          <div className="st-actions">
            <button className="btn" onClick={exportData}><Download size={18} /> Export backup</button>
            <button className="btn" onClick={() => file.current?.click()}><Upload size={18} /> Import backup</button>
            <button className="btn" onClick={() => csv.current?.click()}><FileUp size={18} /> Import CSV history</button>
          </div>
        </Fold>
      </div>
      {/* File pickers live outside the folds so imports work whichever section is open. */}
      <input ref={csv} type="file" accept=".csv,text/csv" hidden onChange={e => { importCsvFile(e.target.files?.[0]); e.target.value = '' }} />
      <input ref={file} type="file" accept="application/json" hidden onChange={e => { importData(e.target.files?.[0]); e.target.value = '' }} />

      <div className="st-list">
        <Fold {...fold('danger')} title="Danger zone" summary="Reset everything" danger>
          {!confirm
            ? <button className="btn danger" onClick={() => setConfirm(true)}>Reset everything</button>
            : <div className="stack-sm"><Notice tone="bad"><b>This deletes your profile and all history.</b><span>Export a backup first if you might want it back.</span></Notice>
              <div className="row"><button className="btn danger grow" onClick={() => actions.reset()}>Delete everything</button><button className="btn grow" onClick={() => setConfirm(false)}>Keep my data</button></div></div>}
        </Fold>
      </div>
    </div>
  )
}
