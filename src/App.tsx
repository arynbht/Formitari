import { useEffect, useLayoutEffect, useState } from 'react'
import { CalendarDays, Dumbbell, LineChart, Scale, Settings as Cog } from 'lucide-react'
import { localOwner, useAccount } from './lib/auth'
import { useEntry } from './lib/entry'
import { useAppState } from './lib/store'
import { refreshUnlocks } from './lib/unlocks'
import { Body } from './ui/Body'
import { Circuit } from './ui/Circuit'
import { Onboarding } from './ui/Onboarding'
import { OfflineBadge } from './ui/OfflineBadge'
import { Plan } from './ui/Plan'
import { Progress } from './ui/Progress'
import { Session } from './ui/Session'
import { Settings } from './ui/Settings'
import { Stretch } from './ui/Stretch'
import { Today } from './ui/Today'
import { Loading, Welcome } from './ui/Welcome'

type Tab = 'today' | 'plan' | 'progress' | 'body' | 'settings'
const TABS: { id: Tab; label: string; Icon: typeof Dumbbell }[] = [
  { id: 'today', label: 'Today', Icon: Dumbbell }, { id: 'plan', label: 'Plan', Icon: CalendarDays },
  { id: 'progress', label: 'Progress', Icon: LineChart }, { id: 'body', label: 'Body', Icon: Scale },
]
/** The Today tab's name while a session is open. */
const CURRENT_LABEL = { lift: 'Workout', mobility: 'Stretch', circuit: 'Circuit' } as const
/** Dev only: `?demo` and `?noauth` skip the sign-in gate, so the screenshot harness runs without an account. */
const NO_GATE = import.meta.env.DEV && typeof location !== 'undefined' && /[?&](demo|noauth)\b/.test(location.search)

export default function App() {
  const state = useAppState()
  const [tab, setTab] = useState<Tab>(() => (import.meta.env.DEV ? (location.hash.slice(1) as Tab | '') : '') || 'today')
  // Where Settings' Back button returns to.
  const [from, setFrom] = useState<Tab>('today')
  // Braces matter: newer browsers return a Promise from scrollTo, which React would take for a cleanup.
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [tab])
  const { user } = useAccount()
  const entry = useEntry(!!state.profile)
  // Any device that signs in picks up the programs unlocked on the account.
  useEffect(() => { if (user?.id) refreshUnlocks() }, [user?.id])
  const profile = state.profile
  if (!NO_GATE) {
    if (entry.screen === 'loading') return <Loading failed={entry.pullFailed} userId={user?.id ?? null} />
    if (entry.screen === 'auth') return <Welcome offline={entry.offline} local={!profile ? 'none' : localOwner() === null ? 'unowned' : 'owned'} />
  }
  if (!profile) return <Onboarding />

  const inSession = !!state.current && tab === 'today'
  const nav = TABS.map(t => (
    <button key={t.id} className="tab" aria-current={tab === t.id ? 'page' : undefined} onClick={() => { if (tab === t.id) window.scrollTo(0, 0); else setTab(t.id) }}>
      <span className="tab-ic"><t.Icon size={24} strokeWidth={1.75} aria-hidden="true" /></span><span>{t.id === 'today' && state.current ? CURRENT_LABEL[state.current.kind ?? 'lift'] : t.label}</span>
    </button>
  ))
  return (
    <div className="shell">
      <OfflineBadge />
      <main className={inSession ? 'main' : 'main main-page'} key={inSession ? 'session' : tab}>
        {!inSession && tab !== 'settings' && (
          <button type="button" className="icon-btn gear" aria-label="Settings" onClick={() => { setFrom(tab); setTab('settings') }}><Cog size={22} strokeWidth={1.75} aria-hidden="true" /></button>
        )}
        {tab === 'today' && (inSession && state.current
          ? state.current.kind === 'mobility'
            ? <Stretch state={state} onDone={saved => setTab(saved ? 'progress' : 'today')} />
            : state.current.kind === 'circuit'
              ? <Circuit state={state} onDone={saved => setTab(saved ? 'progress' : 'today')} />
              : <Session state={state} profile={profile} onDone={saved => setTab(saved ? 'progress' : 'today')} />
          : <Today state={state} profile={profile} />)}
        {tab === 'plan' && <Plan state={state} profile={profile} />}
        {tab === 'progress' && <Progress state={state} profile={profile} />}
        {tab === 'body' && <Body state={state} profile={profile} />}
        {tab === 'settings' && <Settings profile={profile} onBack={() => setTab(from)} />}
      </main>
      {!inSession && <nav className="tabbar" aria-label="Main">{nav}</nav>}
    </div>
  )
}
