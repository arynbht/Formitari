import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Profile } from '../types'
import { useAccount } from '../lib/auth'
import { stretchDays } from '../lib/schedule'
import { actions } from '../lib/store'
import { hasSyncKey, useSyncStatus } from '../lib/sync'
import { fmtWeight } from '../lib/units'
import { Row } from './kit'
import { EQUIPMENT, FAVOR, Gear, Schedule, TIGHT_SPOTS, TightSpots, UnitAndBody } from './ProfileFields'
import { AccountPage, RemindersPage, SyncPage, TrainingPage } from './settings/Sections'
import { DangerPage, DataPage } from './settings/Data'
import './settings.css'

type Entry = { id: string; title: string; value: string; danger?: boolean; body: ReactNode }

/** Which section's page is open. Each has a history entry, so the phone's Back returns to the list. */
function useSectionPage() {
  const [page, setPage] = useState<string | null>(null)
  const listAt = useRef(0)
  const last = useRef<string | null>(null)
  const alive = useRef(false)

  useEffect(() => {
    alive.current = true
    // A reload keeps the entry's state but starts at the list.
    if (history.state?.settings) history.replaceState({ ...history.state, settings: undefined }, '')
    const pop = () => {
      const next = history.state?.settings ?? null
      // Fields save on blur, and a page removed while one has focus never sends it. A sheet closing steps back too,
      // but leaves the page as it is, with the focus on what opened the sheet.
      if (next !== last.current && document.activeElement instanceof HTMLElement) document.activeElement.blur()
      setPage(next)
    }
    window.addEventListener('popstate', pop)
    return () => {
      alive.current = false
      window.removeEventListener('popstate', pop)
      // Left by a tab: step off the page's entry, so Back isn't spent on nothing.
      queueMicrotask(() => { if (!alive.current && history.state?.settings && !history.state.session && !history.state.sheet) history.back() })
    }
  }, [])

  useLayoutEffect(() => {
    window.scrollTo(0, page ? 0 : listAt.current)
    const target = page ? '.st-page h1' : last.current && `#${last.current}-h button`
    if (target) document.querySelector<HTMLElement>(target)?.focus({ preventScroll: true })
    last.current = page
  }, [page])

  const open = (id: string) => {
    listAt.current = window.scrollY
    history.pushState({ ...history.state, settings: id }, '')
    setPage(id)
  }
  return { page, open }
}

export function Settings({ profile, onBack }: { profile: Profile; onBack: () => void }) {
  const set = actions.patchProfile
  const { page, open } = useSectionPage()
  const [time, setTime] = useState('18:00')
  const sync = useSyncStatus()
  const { user } = useAccount()

  const gear = EQUIPMENT.every(e => profile.equipment.includes(e)) ? 'Full gym'
    : profile.equipment.length === 0 ? 'Bodyweight only' : profile.equipment.join(', ')
  const favor = profile.favor && profile.favor !== 'any' ? FAVOR.find(f => f.v === profile.favor)?.label : undefined
  const tight = (profile.tightSpots ?? []).map(r => TIGHT_SPOTS.find(t => t.v === r)?.label ?? r).join(', ') || 'None'
  const stretchCount = stretchDays(profile).length
  const syncValue = !hasSyncKey() ? 'Off' : sync.phase === 'error' ? 'Needs attention' : sync.phase === 'synced' ? 'On, up to date' : 'On'

  const groups: Entry[][] = [
    [
      { id: 'training', title: 'Training', value: `${profile.goal} · ${profile.experience}${favor ? ` · ${favor} first` : ''}`, body: <TrainingPage profile={profile} /> },
      {
        id: 'schedule', title: 'Schedule', value: `${profile.daysPerWeek} days · ${profile.sessionMinutes} min${stretchCount ? ` · ${stretchCount} stretch` : ''}`,
        body: <><p className="st-note">Changing days per week starts the split at day 1. Everything else keeps your place.</p><Schedule p={profile} set={set} /></>,
      },
      { id: 'tight', title: 'Tight spots', value: tight, body: <TightSpots p={profile} set={set} /> },
      { id: 'gear', title: 'Gear', value: gear, body: <Gear key={profile.unit} p={profile} set={set} /> },
      { id: 'units', title: 'Units and body', value: `${profile.unit === 'kg' ? 'Kilograms' : 'Pounds'} · ${fmtWeight(profile.bodyweightKg, profile.unit)}`, body: <UnitAndBody p={profile} set={set} /> },
    ],
    [
      { id: 'reminders', title: 'Reminders', value: stretchCount ? 'Training and stretch days in your calendar' : 'Training days in your calendar', body: <RemindersPage profile={profile} time={time} onTime={setTime} /> },
      { id: 'account', title: 'Account', value: user ? user.email : 'Offline', body: <AccountPage /> },
      ...(user ? [] : [{ id: 'sync', title: 'Cloud sync', value: syncValue, body: <SyncPage /> }]),
      { id: 'data', title: 'Your data', value: 'Backup, restore, import', body: <DataPage unit={profile.unit} /> },
    ],
    [{ id: 'danger', title: 'Danger zone', value: 'Reset everything', danger: true, body: <DangerPage /> }],
  ]
  const current = groups.flat().find(e => e.id === page)

  return (
    <div className="st-page">
      <button type="button" className="btn quiet sm st-back" onClick={current ? () => history.back() : onBack}><ChevronLeft size={20} aria-hidden="true" /> Back</button>
      <div className="page-head"><h1 tabIndex={-1}>{current?.title ?? 'Settings'}</h1></div>

      {current
        ? <section key={current.id} id={`${current.id}-body`} className="st-body" aria-label={current.title}>{current.body}</section>
        : groups.map(group => (
          <div key={group[0].id} className="st-group">
            {group.map(e => (
              <section key={e.id} id={e.id} className={e.danger ? 'st-danger' : undefined} aria-labelledby={`${e.id}-h`}>
                <h2 id={`${e.id}-h`}><Row name={e.title} meta={e.value} trail={<ChevronRight size={20} aria-hidden="true" />} onClick={() => open(e.id)} /></h2>
              </section>
            ))}
          </div>
        ))}
    </div>
  )
}
