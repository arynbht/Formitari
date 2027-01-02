import { useMemo, useState, type ReactNode } from 'react'
import { Moon, TriangleAlert } from 'lucide-react'
import type { AppState, CustomDay, Profile, Setup, WorkoutRecord } from '../types'
import { CIRCUIT_MINUTES } from '../lib/circuit'
import { EMPHASES } from '../lib/emphasis'
import { AREAS, extraTime, STRETCH_MINUTES, stretchTotal, type Area } from '../lib/mobility'
import { DOW, trainingDays } from '../lib/schedule'
import { actions } from '../lib/store'
import { planToday, startingStretchMinutes } from '../lib/today'
import { dow, todayISO } from '../lib/units'
import './today.css'
import { EmphasisPick } from './EmphasisPick'
import { Chip, Dock, minutesLabel, Notice, Seg, Sheet, State } from './kit'
import { Movement } from './Movement'
import { TodayLift } from './today/TodayLift'
import { TodayCircuit, TodayStretch } from './today/TodayTimed'

const MINUTES = [20, 30, 45, 60, 90]
const SETUPS: { value: Setup; label: string }[] = [
  { value: 'home', label: 'My gear' }, { value: 'dumbbells', label: 'Dumbbells only' }, { value: 'hotel', label: 'Hotel' }, { value: 'bodyweight', label: 'Bodyweight' },
]
// Each kind of session the day can be; a stretch session is a 'mobility' record.
const SESSIONS: { value: NonNullable<WorkoutRecord['kind']>; label: string }[] = [
  { value: 'lift', label: 'Lift' }, { value: 'mobility', label: 'Stretch' }, { value: 'circuit', label: 'Circuit' },
]

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const dayName = (d: CustomDay) => (d.kind === 'workout' ? d.name : d.kind === 'stretch' ? 'Stretch' : 'Rest')

type Choice = 'day' | 'time' | 'gear' | 'focus' | 'kind'

export function Today({ state, profile }: { state: AppState; profile: Profile }) {
  const today = todayISO()
  const [open, setOpen] = useState<string | null>(null)
  const [sheet, setSheet] = useState<Choice | null>(null)
  // A day of the user's own week picked by hand; it lasts as long as the screen does.
  const [picked, setPicked] = useState<number>()
  const [stretchMinutes, setStretchMinutes] = useState(() => startingStretchMinutes(state.history, profile, today))
  const [areas, setAreas] = useState<Area[]>([])
  const [circuitMinutes, setCircuitMinutes] = useState<number>(20)

  const { history, cursor, todayMinutes, weightPlan } = state
  const plan = useMemo(
    () => planToday({ state: { history, cursor, todayMinutes, weightPlan }, profile, today, now: Date.now(), stretchMinutes, areas, circuitMinutes, weekday: picked }),
    [history, cursor, todayMinutes, weightPlan, profile, today, stretchMinutes, areas, circuitMinutes, picked],
  )
  const { kind, weekday: ownDay, rest, stretchDay, minutes, setup, hasDumbbells, dumbbellsHelp, emphasis, workout: gen, stretches, circuit: circuitPlan, offer } = plan
  // Following Custom, the day is the user's own: only the day and the gear are chosen here.
  const own = ownDay !== null
  const stretch = kind === 'mobility'
  const circuit = kind === 'circuit'
  const lift = !stretch && !circuit && !rest
  const todayKind = todayMinutes?.date === today ? todayMinutes.kind : undefined
  // A day off the plan, with nothing picked or trained today. The next lift is still there to start.
  const restDay = !own && lift && !todayKind && !trainingDays(profile).includes(dow(today)) &&
    !history.some(h => h.date === today && h.status === 'completed')
  // Warm-up drills lead the exercise list; the finisher and cool-down stay under "After the lifting".
  const after = gen.extras.filter(x => x.kind !== 'warmup')
  const weekday = new Date().toLocaleDateString([], { weekday: 'long' })
  const date = new Date().toLocaleDateString([], { day: 'numeric', month: 'short' })
  const setCount = gen.exercises.reduce((n, e) => n + e.planned.length, 0)
  const warmMoves = stretches.filter(x => x.kind === 'warmup').length
  const toggleArea = (a: Area) => setAreas(list => (list.includes(a) ? list.filter(x => x !== a) : [...list, a]))

  if (state.current) {
    const c = state.current
    return (
      <div className="stack-lg">
        <div className="page-head"><h1>{c.name} in progress</h1><p className="muted">Started {new Date(c.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. Your sets are saved as you go.</p></div>
        <p className="muted small">Open the Workout tab to keep logging.</p>
      </div>
    )
  }

  const start = stretch ? (
    <button type="button" className="btn primary block td-start" aria-label={`Start stretching · ${minutesLabel(stretchTotal(stretches))}`} onClick={() => actions.startStretch(stretches, plan.stretchMinutes, setup)}>
      Start · {minutesLabel(stretchTotal(stretches))}
    </button>
  ) : circuitPlan ? (
    <button type="button" className="btn primary block td-start" aria-label={`Start circuit · ${minutesLabel(circuitPlan.seconds)}`} disabled={!circuitPlan.stations.length} onClick={() => actions.startCircuit(circuitPlan, circuitMinutes, setup)}>
      Start
    </button>
  ) : (
    <button type="button" className="btn primary block td-start" aria-label={`Start workout · ${minutesLabel(gen.seconds)}`} disabled={!gen.exercises.length} onClick={() => actions.start(gen, setup, own ? Math.round(gen.seconds / 60) : minutes)}>
      Start
    </button>
  )

  const closeSheet = () => setSheet(null)
  const choose = (next: Choice) => { setOpen(null); setSheet(next) }
  const gearLabel = SETUPS.find(o => o.value === setup)?.label ?? 'My gear'
  const emphasisLabel = emphasis !== 'none' ? EMPHASES.find(e => e.id === emphasis)?.label : undefined
  // Gentle days, circuits and the user's own days take no emphasis, so they offer none.
  const canFocus = !own && lift && !gen.day.gentle
  // Changing the gear on an own day leaves the kind of session picked for Auto as it was.
  const setGear = (next: Setup) => actions.setToday(minutes, next, own ? todayKind : kind)
  /** A word of the sentence: it shows today's value and opens the sheet that changes it. `tail` is what follows it. */
  const word = (id: Choice, name: string, value: string, tail = '', shown = value.toLowerCase()): ReactNode => (
    <button type="button" className="td-word" aria-haspopup="dialog" aria-label={`${name}: ${value}`} onClick={() => choose(id)}><span>{shown}</span>{tail}</button>
  )
  const time = `${stretch ? stretchMinutes : circuit ? circuitMinutes : minutes} min`
  const kindLabel = SESSIONS.find(o => o.value === kind)?.label ?? 'Lift'
  // The line under the name, as drawn: how long, and how many. The rest is for screen readers.
  const facts = stretch
    ? [`${Math.round(stretchTotal(stretches) / 60)} min`, `${stretches.length - warmMoves - 1} stretches`]
    : rest ? [] : circuitPlan
      ? circuitPlan.stations.length ? [`${Math.round(circuitPlan.seconds / 60)} min`, `${circuitPlan.stations.length} stations`] : []
      : gen.exercises.length ? [`${Math.round(gen.seconds / 60)} min`, `${gen.exercises.length} exercises`] : []
  const unseen = [date, ...(circuitPlan?.stations.length ? [`${circuitPlan.rounds} rounds`] : []),
    ...(lift && gen.exercises.length ? [`${setCount} sets`, ...(gen.trimmed ? [`fitted to ${minutes} min`] : [])] : [])]

  return (
    <div className="td">
      <header className="td-head">
        <h1>{stretch ? (stretchDay ? 'Stretch day' : 'Stretch') : circuit ? 'Circuit' : rest ? 'Rest day' : gen.day.name}</h1>
        <p className="td-meta">{[weekday, ...facts].join(', ')}<span className="td-sr">, {unseen.join(', ')}</span></p>
      </header>

      <div className="td-sentence">
        {own ? (<>
          {word('day', 'Day', DAY_NAMES[ownDay], rest ? '' : ',', `${DAY_NAMES[ownDay]}’s plan`)}
          {!rest && word('gear', 'Gear', gearLabel)}
        </>) : (<>
          {word('kind', 'Session', kindLabel, ' for', kindLabel)}
          {word('time', 'Time', time, ',')}
          {!stretch && word('gear', 'Gear', gearLabel, canFocus ? ',' : '')}
          {stretch && word('focus', 'Focus', areas.length ? areas.join(', ') : 'Any focus')}
          {canFocus && word('focus', 'Focus', emphasisLabel ?? 'Any focus', '', emphasisLabel ? `${emphasisLabel.toLowerCase()} focus` : 'any focus')}
        </>)}
      </div>

      {restDay && <p className="td-rest"><Moon size={18} aria-hidden="true" /> <span><b>Rest day.</b> {gen.day.name} is next, if you want it today.</span></p>}

      {rest ? (
        <p className="td-rest"><Moon size={18} aria-hidden="true" /> <span>Nothing planned. Another day can be picked above.</span></p>
      ) : stretch ? (
        <TodayStretch stretches={stretches} areas={areas} seconds={stretchTotal(stretches)} warmMoves={warmMoves} />
      ) : circuitPlan ? (
        <TodayCircuit circuit={circuitPlan} unit={profile.unit} />
      ) : (<>
        {gen.feasibility.status === 'infeasible' && (
          <Notice tone="bad"><b>Not enough equipment</b><span>{gen.feasibility.reason} Change your gear in Settings, or switch today’s gear above.</span>
            {gen.feasibility.alternatives.map(a => <span key={a}>· {a}</span>)}</Notice>
        )}
        {gen.feasibility.status === 'limited' && (
          <Notice tone="warn"><b className="row" style={{ gap: 6 }}><TriangleAlert size={16} /> Limited session</b><span>{gen.feasibility.reason}</span>
            {gen.feasibility.alternatives.map(a => <span key={a}>· {a}</span>)}
            {dumbbellsHelp && <span><button type="button" className="btn sm" onClick={() => actions.setToday(minutes, 'dumbbells', kind)}>Use dumbbells only</button></span>}</Notice>
        )}
        {gen.exercises.length > 0
          ? <TodayLift gen={gen} history={history} profile={profile} quiet={restDay} open={open} setOpen={setOpen} />
          : own ? <State kind="empty" title="No exercises yet">Add them to this day in Plan, or pick another day above.</State> : (
            <State
              kind="empty"
              title="Nothing to build yet"
              action={<>
                {dumbbellsHelp && <button type="button" className="btn" onClick={() => actions.setToday(minutes, 'dumbbells', kind)}>Use dumbbells only</button>}
                {setup !== 'hotel' && <button type="button" className="btn" onClick={() => actions.setToday(minutes, 'hotel', kind)}>Use hotel gear</button>}
                {setup !== 'bodyweight' && <button type="button" className="btn" onClick={() => actions.setToday(minutes, 'bodyweight', kind)}>Use bodyweight</button>}
              </>}
            >This day needs gear you haven’t added. Add equipment in Settings, or switch today’s gear.</State>
          )}
        {offer && (
          <Notice tone="info"><b>{offer.because.join(' and ')} {offer.because.length > 1 ? 'are' : 'is'} still recovering</b>
            <span>You trained {offer.because.length > 1 ? 'them' : 'it'} in the last 48 hours. {offer.name} is fresher today.</span>
            <span><button type="button" className="btn sm" onClick={() => actions.jumpTo(offer.ahead)}>Do {offer.name} instead</button></span></Notice>
        )}
        {gen.deload && <Notice tone="info"><b>Deload week</b><span>Loads are about 10% lighter{own ? '' : ' and each lift has one set fewer'}. You’ll come back stronger.</span></Notice>}

        {gen.exercises.length > 0 && after.length > 0 && (
          <section className="td-block">
            <div className="td-block-head"><h2>After the lifting</h2></div>
            <section aria-label="Finisher and cool-down">
              <ul className="td-plain">{after.map(x => (
                <li key={x.id} className="td-extra">
                  <span className="td-extra-text"><span className="td-name">{x.name}</span><span className="td-extra-cue">{x.cue}</span></span>
                  <span className="td-extra-time num">{extraTime(x)}</span>
                </li>))}</ul>
            </section>
          </section>
        )}
      </>)}

      {profile.split === 'special' && <Movement state={state} />}

      {!own && (
        <div className="td-end">
          <p className="td-plan">{lift ? `Day ${plan.slot} of ${profile.daysPerWeek} · then ${plan.nextName}` : `Your plan stays on ${gen.day.name}`}</p>
          <button type="button" className="btn quiet" onClick={() => actions.skipDay()}>Skip this day</button>
        </div>
      )}

      {own && (
        <Sheet open={sheet === 'day'} onClose={closeSheet} title="Day">
          <div className="td-sheet">
            <div className="td-areas" role="group" aria-label="Day of your week">
              {profile.custom!.days.map((d, i) => (
                <Chip key={DOW[i]} on={i === ownDay} onClick={() => { setPicked(i); closeSheet() }}>{DOW[i]}, {dayName(d)}</Chip>
              ))}
            </div>
          </div>
        </Sheet>
      )}

      <Sheet open={sheet === 'time'} onClose={closeSheet} title="Time">
        <div className="td-sheet">
          {stretch
            ? <Seg label="Stretch length" value={stretchMinutes} options={STRETCH_MINUTES.map(m => ({ value: m as number, label: `${m} min` }))} onChange={m => { setStretchMinutes(m); closeSheet() }} />
            : circuit
              ? <Seg label="Circuit length" value={circuitMinutes} options={CIRCUIT_MINUTES.map(m => ({ value: m as number, label: `${m} min` }))} onChange={m => { setCircuitMinutes(m); closeSheet() }} />
              : <Seg label="Time available" value={minutes} options={MINUTES.map(m => ({ value: m, label: `${m} min` }))} onChange={m => { actions.setToday(m, setup, kind); closeSheet() }} />}
        </div>
      </Sheet>
      <Sheet open={sheet === 'gear'} onClose={closeSheet} title="Gear">
        <div className="td-sheet td-gear">
          <Seg label="Gear today" value={setup} options={SETUPS.map(o => (o.value === 'dumbbells' && !hasDumbbells ? { ...o, disabled: true, reasonId: 'td-no-dumbbells' } : o))} onChange={setGear} />
          {!hasDumbbells && <p className="td-ctl-note" id="td-no-dumbbells">Your gear has no dumbbells, so Dumbbells only is off.</p>}
        </div>
      </Sheet>
      <Sheet open={sheet === 'focus'} onClose={closeSheet} title="Focus">
        {stretch ? (
          <div className="td-sheet">
            <div className="td-areas" role="group" aria-label="Areas to focus on">
              {(Object.keys(AREAS) as Area[]).map(a => <Chip key={a} on={areas.includes(a)} onClick={() => toggleArea(a)}>{a}</Chip>)}
            </div>
            <p className="td-ctl-note">Optional. With nothing picked, it follows what you trained in the last two days.</p>
          </div>
        ) : <EmphasisPick value={emphasis} note={gen.emphasisNote} onChange={e => actions.setToday(minutes, setup, kind, e)} />}
      </Sheet>
      <Sheet open={sheet === 'kind'} onClose={closeSheet} title="Kind of session">
        <div className="td-sheet">
          <Seg label="Session" value={kind} options={SESSIONS} onChange={k => { actions.setToday(minutes, setup, k); closeSheet() }} />
        </div>
      </Sheet>

      {/* A day with nothing to start has only the tabs; Auto's short-of-gear day keeps its button in the page. */}
      {stretch || circuit || gen.exercises.length ? <Dock>{start}</Dock> : !own && <div className="td-idle">{start}</div>}
    </div>
  )
}
