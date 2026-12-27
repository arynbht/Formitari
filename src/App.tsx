import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronDown, Dumbbell, LineChart, Scale, Settings as Cog } from 'lucide-react'
import type { AppState, Profile, WorkoutRecord } from './types'
import { localOwner, useAccount } from './lib/auth'
import { useEntry } from './lib/entry'
import { restView, useRest } from './lib/rest'
import { setInHand } from './lib/session'
import { useAppState } from './lib/store'
import { refreshUnlocks } from './lib/unlocks'
import { Body } from './ui/Body'
import { Circuit } from './ui/Circuit'
import { fmtDuration } from './ui/kit'
import { Onboarding } from './ui/Onboarding'
import { OfflineBadge } from './ui/OfflineBadge'
import { Plan } from './ui/Plan'
import { Privacy, useReadingPrivacy } from './ui/Privacy'
import { Progress } from './ui/Progress'
import { SavedProblem } from './ui/SavedProblem'
import { Session } from './ui/Session'
import { Settings } from './ui/Settings'
import { Stretch } from './ui/Stretch'
import { Today } from './ui/Today'
import { Loading, Welcome } from './ui/Welcome'
import './ui/shell.css'

type Tab = 'today' | 'plan' | 'progress' | 'body' | 'settings'
const TABS: { id: Tab; label: string; Icon: typeof Dumbbell }[] = [
  { id: 'today', label: 'Today', Icon: Dumbbell }, { id: 'plan', label: 'Plan', Icon: CalendarDays },
  { id: 'progress', label: 'Progress', Icon: LineChart }, { id: 'body', label: 'Body', Icon: Scale },
]
/** The Today tab's name while a session is running. */
const CURRENT_LABEL = { lift: 'Workout', mobility: 'Stretch', circuit: 'Circuit' } as const
/** Dev only: `?demo` and `?noauth` skip the sign-in gate, so the screenshot harness runs without an account. */
const NO_GATE = import.meta.env.DEV && typeof location !== 'undefined' && /[?&](demo|noauth)\b/.test(location.search)

export default function App() {
  const state = useAppState()
  const { user } = useAccount()
  const entry = useEntry(!!state.profile)
  // Any device that signs in picks up the programs unlocked on the account.
  useEffect(() => { if (user?.id) refreshUnlocks() }, [user?.id])
  const profile = state.profile
  const reading = useReadingPrivacy()
  const gate = NO_GATE ? null
    : entry.screen === 'loading' ? <Loading failed={entry.pullFailed} userId={user?.id ?? null} />
    : entry.screen === 'auth' ? <Welcome offline={entry.offline} local={!profile ? 'none' : localOwner() === null ? 'unowned' : 'owned'} />
    : null
  return (
    <>
      {reading && <Privacy />}
      {/* Hidden rather than removed while the privacy page is open, so what was typed is still there. */}
      <div hidden={reading}>
        <SavedProblem />
        {gate ?? (profile ? <Frame state={state} profile={profile} /> : <Onboarding />)}
      </div>
    </>
  )
}

/** The tabs, and over them the running session, which can be put away without stopping it. */
function Frame({ state, profile }: { state: AppState; profile: Profile }) {
  const [tab, setTab] = useState<Tab>(() => (import.meta.env.DEV && location.hash !== '#privacy' ? (location.hash.slice(1) as Tab | '') : '') || 'today')
  // Where Settings' Back button returns to.
  const [from, setFrom] = useState<Tab>('today')
  const current = state.current
  const id = current?.id
  const kind = current?.kind ?? 'lift'
  // The id, not a flag: a session started later opens by itself.
  const [awayId, setAwayId] = useState<string | null>(null)
  const open = !!current && awayId !== id
  const [sessionEl, setSessionEl] = useState<HTMLElement | null>(null)

  // Each tab, and the session, keeps its own scroll position.
  const view = open ? `session:${id}` : tab
  const shown = useRef(view)
  const places = useRef<Record<string, number>>({})
  useEffect(() => {
    history.scrollRestoration = 'manual'
    const note = () => { places.current[shown.current] = window.scrollY }
    window.addEventListener('scroll', note, { passive: true })
    return () => window.removeEventListener('scroll', note)
  }, [])
  // Braces matter: newer browsers return a Promise from scrollTo, which React would take for a cleanup.
  useLayoutEffect(() => { shown.current = view; window.scrollTo(0, places.current[view] ?? 0) }, [view])

  // An open session has its own history entry, so the phone's Back puts it away and stays in the app.
  useEffect(() => { if (open && !history.state?.session) history.pushState({ ...history.state, session: true }, '') }, [open])
  const running = useRef(id)
  useEffect(() => {
    const ended = !id && running.current
    running.current = id
    if (!id) {
      // A session that ended here steps off its entry. One left from before a reload is only unmarked: going back
      // from a page that has just loaded could leave it.
      if (ended) { if (history.state?.session) history.back() }
      else if (history.state?.session) history.replaceState({ ...history.state, session: false }, '')
      return
    }
    const pop = () => setAwayId(history.state?.session ? null : id)
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [id])
  const putAway = () => { if (history.state?.session) history.back(); else setAwayId(id ?? null) }
  const resume = () => setAwayId(null)
  const done = (saved: boolean) => {
    delete places.current.progress
    setTab(saved ? 'progress' : 'today')
  }

  const go = (to: Tab) => {
    if (to === 'today' && current) { setTab(to); resume() }
    else if (to === tab) window.scrollTo(0, 0)
    else setTab(to)
  }
  return (
    <div className="shell" data-away={current && !open ? true : undefined}>
      <OfflineBadge />
      {!open && (
        <main className="main main-page" key={tab}>
          {tab !== 'settings' && (
            <button type="button" className="icon-btn gear" aria-label="Settings" onClick={() => { setFrom(tab); delete places.current.settings; setTab('settings') }}><Cog size={22} strokeWidth={1.75} aria-hidden="true" /></button>
          )}
          {tab === 'today' && <Today state={state} profile={profile} />}
          {tab === 'plan' && <Plan state={state} profile={profile} />}
          {tab === 'progress' && <Progress state={state} profile={profile} />}
          {tab === 'body' && <Body state={state} profile={profile} />}
          {tab === 'settings' && <Settings profile={profile} onBack={() => setTab(from)} />}
        </main>
      )}
      {current && (
        // Hidden rather than removed while away, so its clocks and open rows carry on.
        <main className="main sh-session" data-kind={kind} hidden={!open} key={id} ref={setSessionEl}>
          {/* `gear`: a control of the frame, like the settings one. */}
          <div className="gear sh-away">
            <button type="button" className="icon-btn" aria-label={`Put the ${CURRENT_LABEL[kind].toLowerCase()} away`} onClick={putAway}><ChevronDown size={26} aria-hidden="true" /></button>
          </div>
          {kind === 'mobility'
            ? <Stretch state={state} onDone={done} />
            : kind === 'circuit'
              ? <Circuit state={state} onDone={done} />
              : <Session state={state} profile={profile} onDone={done} />}
        </main>
      )}
      {current && !open && (kind === 'lift'
        ? <LiftBar record={current} onResume={resume} />
        : <TimedBar kind={kind} session={sessionEl} onResume={resume} />)}
      {!open && (
        <nav className="tabbar" aria-label="Main">
          {TABS.map(t => (
            <button key={t.id} type="button" className="tab" aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
              <span className="tab-ic"><t.Icon size={24} strokeWidth={1.75} aria-hidden="true" /></span><span>{t.id === 'today' && current ? CURRENT_LABEL[kind] : t.label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  )
}

type BarProps = { kind: NonNullable<WorkoutRecord['kind']>; name: string; label?: string; time?: string; onResume: () => void }

/** The session that was put away: what is in hand and the time left. */
function AwayBar({ kind, name, label, time, onResume }: BarProps) {
  return (
    <button type="button" className="sh-bar" onClick={onResume}>
      <span className="sh-sr">Back to the {CURRENT_LABEL[kind].toLowerCase()}: </span>
      <span className="sh-bar-name">{name}</span>
      {time && <span className="sh-bar-time"><span>{label}</span> <b>{time}</b></span>}
    </button>
  )
}

function LiftBar({ record, onResume }: { record: WorkoutRecord; onResume: () => void }) {
  const timer = useRest()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [])
  const hand = setInHand(record.exercises)
  const rest = restView(timer, now)
  return (
    <AwayBar kind="lift" onResume={onResume}
      name={hand.exercise < 0 ? 'All sets done' : `${record.exercises[hand.exercise].name}, set ${hand.set + 1}`}
      label={rest?.remaining ? 'Rest' : undefined} time={rest?.remaining ? fmtDuration(rest.remaining) : hand.exercise < 0 ? undefined : 'Go'} />
  )
}

/** A stretch or circuit keeps its step and clock to itself, so the bar reads them off the hidden runner's timer. */
function TimedBar({ kind, session, onResume }: { kind: 'mobility' | 'circuit'; session: HTMLElement | null; onResume: () => void }) {
  const [seen, setSeen] = useState<{ name: string; label?: string; time?: string }>({ name: CURRENT_LABEL[kind] })
  useEffect(() => {
    if (!session) return
    const read = () => {
      const clock = /^(.*), (\d+) seconds left$/.exec(session.querySelector('[role="timer"]')?.getAttribute('aria-label') ?? '')
      // Once everything is done there is no timer, only the closing title.
      const name = session.querySelector(clock ? 'h2' : 'h1')?.textContent ?? CURRENT_LABEL[kind]
      setSeen({ name, label: clock?.[1], time: clock ? fmtDuration(Number(clock[2])) : undefined })
    }
    const watch = new MutationObserver(read)
    watch.observe(session, { subtree: true, childList: true, characterData: true, attributes: true })
    read()
    return () => watch.disconnect()
  }, [session, kind])
  return <AwayBar kind={kind} {...seen} onResume={onResume} />
}
