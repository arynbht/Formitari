import { Component, startTransition, Suspense, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { CalendarDays, ChevronDown, Dumbbell, LineChart, Scale, Settings as Cog } from 'lucide-react'
import type { AppState, Profile, WorkoutRecord } from './types'
import { localOwner, useAccount } from './lib/auth'
import { useEntry } from './lib/entry'
import { restView, useRest } from './lib/rest'
import { setInHand } from './lib/session'
import { getState, useAppState } from './lib/store'
import { refreshUnlocks } from './lib/unlocks'
// Every stylesheet, in the order the cascade relies on. A screen that loads later must not add its own after these.
import './ui/kit.css'
import './ui/progress.css'
import './ui/body.css'
import './ui/figure.css'
import './ui/stretch.css'
import './ui/circuit.css'
import './ui/fields.css'
import './ui/onboarding.css'
import './ui/musclemap.css'
import './ui/custom/saved.css'
import './ui/custom/custom.css'
import './ui/plan.css'
import './ui/welcome.css'
import './ui/session.css'
import './ui/workout/form.css'
import './ui/plate.css'
import './ui/account.css'
import './ui/settings.css'
import './ui/today.css'
import './ui/emphasis.css'
import './ui/foundation.css'
import { fmtDuration, MainButton, State } from './ui/kit'
import { OfflineBadge } from './ui/OfflineBadge'
import { Privacy, useReadingPrivacy } from './ui/Privacy'
import { SavedProblem } from './ui/SavedProblem'
import { Loading, Welcome } from './ui/Welcome'
import './ui/shell.css'

/** A screen fetched when first shown, or ahead of that. Once it is here it renders at once, with nothing in between. */
function later<P extends object>(load: () => Promise<ComponentType<P>>) {
  let Loaded: ComponentType<P> | undefined
  let coming: Promise<void> | undefined
  let failed: { error: unknown } | undefined
  // A download that failed is let go, so that asking again tries again.
  const fetch = () => coming ??= load().then(screen => { Loaded = screen }, (error: unknown) => { coming = undefined; throw error })
  const wait = () => fetch().catch((error: unknown) => { failed = { error } })
  function Later(props: P) {
    if (Loaded) return <Loaded {...props} />
    // The error itself this time, so that the boundary shows it rather than waiting for ever.
    if (failed) throw failed.error
    // Thrown rather than passed to `use`, which would suspend once even for a screen fetched ahead.
    throw wait()
  }
  return Object.assign(Later, { fetch, here: () => !!Loaded, forget: () => { failed = undefined } })
}
const Body = later(() => import('./ui/Body').then(m => m.Body))
const Circuit = later(() => import('./ui/Circuit').then(m => m.Circuit))
const Today = later(() => import('./ui/Today').then(m => m.Today))
const Onboarding = later(() => import('./ui/Onboarding').then(m => m.Onboarding))
const Plan = later(() => import('./ui/Plan').then(m => m.Plan))
const Progress = later(() => import('./ui/Progress').then(m => m.Progress))
const Session = later(() => import('./ui/Session').then(m => m.Session))
const Settings = later(() => import('./ui/Settings').then(m => m.Settings))
const Stretch = later(() => import('./ui/Stretch').then(m => m.Stretch))
const PAGES = { today: Today, plan: Plan, progress: Progress, body: Body, settings: Settings }
const RUNNERS = { lift: Session, mobility: Stretch, circuit: Circuit }
/** Dev only: the address can name the tab to open on. */
const startTab = () => (import.meta.env.DEV && location.hash !== '#privacy' ? (location.hash.slice(1) as Tab | '') : '') || 'today'
/** The tabs arrive together with what they open on: the first tab, and a session that is running. */
const Tabs = later(() => {
  const running = getState().current
  return Promise.all([PAGES[startTab()].fetch(), running && RUNNERS[running.kind ?? 'lift'].fetch()]).then(() => Frame)
})
const LATER = [Tabs, ...Object.values(PAGES), ...Object.values(RUNNERS), Onboarding]
// A phone that has a plan is headed for the tabs: fetch them alongside the sign-in check.
if (getState().profile) Tabs.fetch().catch(() => {})

/** Fetches the other screens. It sits beside the first one, so it starts only once that one is up. */
function Ahead() {
  useEffect(() => {
    // A fetch that fails is reported by the screen that needs it.
    const t = setTimeout(() => { for (const screen of LATER) screen.fetch().catch(() => {}) }, 200)
    return () => clearTimeout(t)
  }, [])
  return null
}

/** What stands in for a screen that is still on its way, or that could not be shown. */
class Arriving extends Component<{ children: ReactNode; at?: string }, { failed: boolean; where?: string }> {
  state: { failed: boolean; where?: string } = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  // Moving elsewhere leaves the failure behind. `where` is noted after the failure shows, so the move that brought it keeps it.
  static getDerivedStateFromProps({ at }: { at?: string }, { where }: { where?: string }) {
    return where !== undefined && where !== at ? { failed: false, where: undefined } : null
  }
  componentDidCatch() {
    // The next time a screen is asked for, it is fetched again.
    for (const screen of LATER) screen.forget()
    this.setState({ where: this.props.at })
  }
  render() {
    if (this.state.failed) {
      return (
        <State kind="error" title="Couldn’t open this screen" action={<MainButton onClick={() => location.reload()}>Reload</MainButton>}>
          What you logged is saved on this phone.
        </State>
      )
    }
    return <Suspense fallback={<State kind="loading" title="Loading…" />}>{this.props.children}</Suspense>
  }
}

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
        <Arriving>
          {gate ?? (profile ? <Tabs state={state} profile={profile} /> : <Onboarding />)}
          {(NO_GATE || entry.screen !== 'loading') && <Ahead />}
        </Arriving>
      </div>
    </>
  )
}

/** The tabs, and over them the running session, which can be put away without stopping it. */
function Frame({ state, profile }: { state: AppState; profile: Profile }) {
  const [tab, setTab] = useState<Tab>(startTab)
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

  // A screen that is here shows at once. One still on its way is a transition, so the screen on show stays until then.
  const show = (to: Tab) => { if (PAGES[to].here()) setTab(to); else startTransition(() => setTab(to)) }
  const go = (to: Tab) => {
    if (to === 'today' && current) { setTab(to); resume() }
    else if (to === tab) window.scrollTo(0, 0)
    else show(to)
  }
  return (
    <div className="shell" data-away={current && !open ? true : undefined}>
      <OfflineBadge />
      {/* Around the keyed page, not in it: a boundary new with each tab would show its stand-in every time. */}
      <Arriving at={tab}>
        {!open && (
          <main className="main main-page" key={tab}>
            {tab !== 'settings' && (
              <button type="button" className="icon-btn gear" aria-label="Settings" onClick={() => { setFrom(tab); delete places.current.settings; show('settings') }}><Cog size={22} strokeWidth={1.75} aria-hidden="true" /></button>
            )}
            {tab === 'today' && <Today state={state} profile={profile} />}
            {tab === 'plan' && <Plan state={state} profile={profile} />}
            {tab === 'progress' && <Progress state={state} profile={profile} />}
            {tab === 'body' && <Body state={state} profile={profile} />}
            {tab === 'settings' && <Settings profile={profile} onBack={() => show(from)} />}
          </main>
        )}
      </Arriving>
      {current && (
        // Hidden rather than removed while away, so its clocks and open rows carry on.
        <main className="main sh-session" data-kind={kind} hidden={!open} key={id} ref={setSessionEl}>
          {/* `gear`: a control of the frame, like the settings one. */}
          <div className="gear sh-away">
            <button type="button" className="icon-btn" aria-label={`Put the ${CURRENT_LABEL[kind].toLowerCase()} away`} onClick={putAway}><ChevronDown size={26} aria-hidden="true" /></button>
          </div>
          <Arriving>
            {kind === 'mobility'
              ? <Stretch state={state} onDone={done} />
              : kind === 'circuit'
                ? <Circuit state={state} onDone={done} />
                : <Session state={state} profile={profile} onDone={done} />}
          </Arriving>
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
