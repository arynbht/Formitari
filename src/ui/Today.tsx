import { useMemo, useState } from 'react'
import { ChevronDown, Dumbbell, Flame, Link2, PersonStanding, Play, TriangleAlert } from 'lucide-react'
import type { AppState, Basis, Muscle, Profile, Setup, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { generateWorkout } from '../lib/generator'
import { bestSet, beats } from '../lib/pr'
import { freshnessOffer } from '../lib/recovery'
import { describeRamp, rampSets } from '../lib/warmup'
import { capabilities, effectiveProfile } from '../lib/kit'
import { emphasisFor } from '../lib/emphasis'
import { CIRCUIT_MINUTES, generateCircuit } from '../lib/circuit'
import { AREAS, extraTime, generateMobility, maxLevel, STRETCH_MINUTES, stretchTotal, type Area } from '../lib/mobility'
import { actions } from '../lib/store'
import { slotAt } from '../lib/plan'
import { isStretchDay, STRETCH_DAY_MINUTES } from '../lib/schedule'
import { lastNote, weekStreak } from '../lib/stats'
import { fmtWeight, todayISO } from '../lib/units'
import './today.css'
import { EMPHASES } from '../lib/emphasis'
import { Chip, Dock, EmptyState, minutesLabel, Notice, Section, Seg, Sheet } from './kit'
import { EmphasisPick } from './EmphasisPick'
import { CircuitStations } from './Circuit'
import { setupPhoto } from './media'
import { Movement } from './Movement'
import { MuscleMap, muscleLoad, MuscleThumb } from './MuscleMap'
import { PlateStack, platesText } from './plate'

// Only bases that tell the lifter something are shown; Estimated, Repeat, Hold and the like stay quiet.
const BASIS_LABEL: Partial<Record<Basis, string>> = {
  'rep-increase': '+1 rep', 'load-increase': 'Heavier', 'easy-jump': 'Heavier', stalled: 'Reset', deload: 'Deload', comeback: 'Comeback', 'first-time': 'First time',
}
const MINUTES = [20, 30, 45, 60, 90]
const SETUPS: { value: Setup; label: string }[] = [
  { value: 'home', label: 'My gear' }, { value: 'dumbbells', label: 'Dumbbells only' }, { value: 'hotel', label: 'Hotel' }, { value: 'bodyweight', label: 'Bodyweight' },
]
// Each kind of session the day can be; a stretch session is a 'mobility' record.
const SESSIONS: { value: NonNullable<WorkoutRecord['kind']>; label: string }[] = [
  { value: 'lift', label: 'Lift' }, { value: 'mobility', label: 'Stretch' }, { value: 'circuit', label: 'Circuit' },
]

export function Today({ state, profile }: { state: AppState; profile: Profile }) {
  const today = todayISO()
  const ov = state.todayMinutes?.date === today ? state.todayMinutes : undefined
  const minutes = ov?.minutes ?? profile.sessionMinutes
  // A stretch day opens on Stretch until something is saved today; a session picked today wins.
  const stretchDay = isStretchDay(profile, today) && !state.history.some(h => h.date === today && h.status === 'completed')
  const kind = ov?.kind ?? (stretchDay ? 'mobility' : 'lift')
  const stretch = kind === 'mobility'
  const circuit = kind === 'circuit'
  const lift = !stretch && !circuit
  const hasDumbbells = profile.equipment.includes('Dumbbell')
  // A dumbbells-only day picked before the dumbbells left the saved gear falls back to that gear.
  const setup: Setup = ov?.setup === 'dumbbells' && !hasDumbbells ? 'home' : ov?.setup ?? 'home'
  const emphasis = emphasisFor(state.todayMinutes, today)
  const [open, setOpen] = useState<string | null>(null)
  const [sheet, setSheet] = useState<'time' | 'gear' | 'focus' | 'kind' | null>(null)
  const [stretchMinutes, setStretchMinutes] = useState<number>(stretchDay ? STRETCH_DAY_MINUTES : 20)
  const [areas, setAreas] = useState<Area[]>([])
  const [circuitMinutes, setCircuitMinutes] = useState<number>(20)

  const gen = useMemo(
    () => generateWorkout({ profile, history: state.history, seq: state.cursor, setup, minutes, today, weightPlan: state.weightPlan, emphasis }),
    [profile, state.history, state.cursor, setup, minutes, today, state.weightPlan, emphasis],
  )
  // Offered when today is short of gear and the saved dumbbells (with the saved supports) build a fuller session.
  const dumbbellsHelp = useMemo(() => {
    if (!hasDumbbells || setup === 'dumbbells' || gen.feasibility.status === 'ok') return false
    const alt = generateWorkout({ profile, history: state.history, seq: state.cursor, setup: 'dumbbells', minutes, today, weightPlan: state.weightPlan, emphasis })
    return alt.feasibility.status === 'ok' || alt.exercises.length > gen.exercises.length
  }, [hasDumbbells, setup, gen, profile, state.history, state.cursor, minutes, today, state.weightPlan, emphasis])
  // Warm-up drills lead the exercise list; the finisher and cool-down stay under "After the lifting".
  const warm = gen.extras.filter(x => x.kind === 'warmup')
  const after = gen.extras.filter(x => x.kind !== 'warmup')
  const warmOpen = open === 'warm-up'
  const dateLabel = new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' })
  const slotNo = (state.cursor % (profile.daysPerWeek)) + 1
  const streak = weekStreak(state.history, profile.daysPerWeek, today)
  const setCount = gen.exercises.reduce((n, e) => n + e.planned.length, 0)
  const next = slotAt(profile, state.cursor + 1)
  const offer = useMemo(() => freshnessOffer(profile, state.cursor, state.history), [profile, state.cursor, state.history])
  const load = useMemo(() => muscleLoad(gen.exercises.flatMap(e => {
    const ex = BY_ID[e.exerciseId]; return ex ? [{ muscle: ex.muscle, secondary: ex.secondary, sets: e.planned.length }] : []
  })), [gen])
  const worked = (Object.entries(load) as [Muscle, number][]).filter(([, v]) => v >= 0.5).sort((a, b) => b[1] - a[1]).map(([m]) => m)
  // Rebuilt each time Stretch is picked, so the 48-hour window ends now. The preview is the session that starts.
  const stretches = useMemo(() => {
    if (!stretch) return []
    const gentle = profile.split === 'special'
    return generateMobility({
      minutes: stretchMinutes, areas, history: state.history, today, now: Date.now(),
      ctx: { level: maxLevel(profile, gentle), gentle, caps: capabilities(effectiveProfile(profile, setup)) },
    })
  }, [stretch, stretchMinutes, areas, state.history, today, profile, setup])
  const warmMoves = stretches.filter(x => x.kind === 'warmup').length
  // A circuit uses today's gear; it reads lift history for its loads and never writes to it.
  const circuitPlan = useMemo(
    () => (circuit ? generateCircuit({ profile, setup, minutes: circuitMinutes, history: state.history, today }) : null),
    [circuit, profile, setup, circuitMinutes, state.history, today],
  )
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
    <button className="btn primary block td-start" onClick={() => actions.startStretch(stretches, stretchMinutes, setup)}>
      <Play size={18} fill="currentColor" aria-hidden="true" /> Start stretching · {minutesLabel(stretchTotal(stretches))}
    </button>
  ) : circuitPlan ? (
    <button className="btn primary block td-start" disabled={!circuitPlan.stations.length} onClick={() => actions.startCircuit(circuitPlan, circuitMinutes, setup)}>
      <Play size={18} fill="currentColor" aria-hidden="true" /> Start circuit · {minutesLabel(circuitPlan.seconds)}
    </button>
  ) : (
    <button className="btn primary block td-start" disabled={!gen.exercises.length} onClick={() => actions.start(gen, setup, minutes)}>
      <Play size={18} fill="currentColor" aria-hidden="true" /> Start workout · {minutesLabel(gen.seconds)}
    </button>
  )

  const closeSheet = () => setSheet(null)
  const gearLabel = SETUPS.find(o => o.value === setup)?.label ?? 'My gear'
  const emphasisLabel = !circuit && emphasis !== 'none' ? EMPHASES.find(e => e.id === emphasis)?.label : undefined
  const pills: { id: 'time' | 'gear' | 'focus' | 'kind'; name: string; value: string }[] = [
    { id: 'time', name: 'Time', value: `${stretch ? stretchMinutes : circuit ? circuitMinutes : minutes} min` },
    // A stretch day has never offered gear; its focus areas take that place.
    stretch
      ? { id: 'focus', name: 'Focus', value: areas.length ? areas.join(', ') : 'Any focus' }
      : { id: 'gear', name: 'Gear', value: emphasisLabel ? `${gearLabel} · ${emphasisLabel}` : gearLabel },
    { id: 'kind', name: 'Session', value: SESSIONS.find(o => o.value === kind)?.label ?? 'Lift' },
  ]

  return (
    <div className="td">
      <header className="td-hero">
        <img className="td-hero-img" src={setupPhoto} alt="" />
        <div className="td-hero-in">
          <p className="td-caption">
            <span>{dateLabel}</span>
            {streak > 0 && <span className="td-streak"><Flame size={14} aria-hidden="true" />{streak} wk streak</span>}
          </p>
          <h1>{stretch ? (stretchDay ? 'Stretch day' : 'Stretch') : circuit ? 'Circuit' : gen.day.name}</h1>
          {stretch && (
            <p className="td-meta">
              <span><b className="num">{Math.round(stretchTotal(stretches) / 60)}</b> min</span>
              <span><b className="num">{stretches.length - warmMoves - 1}</b> stretches</span>
            </p>
          )}
          {circuitPlan && circuitPlan.stations.length > 0 && (
            <p className="td-meta">
              <span><b className="num">{Math.round(circuitPlan.seconds / 60)}</b> min</span>
              <span><b className="num">{circuitPlan.stations.length}</b> stations</span>
              <span><b className="num">{circuitPlan.rounds}</b> rounds</span>
            </p>
          )}
          {lift && gen.exercises.length > 0 && (
            <p className="td-meta">
              <span><b className="num">{Math.round(gen.seconds / 60)}</b> min</span>
              <span><b className="num">{gen.exercises.length}</b> exercises</span>
              <span><b className="num">{setCount}</b> sets</span>
            </p>
          )}
        </div>
      </header>

      <div className="stack-lg td-body">
        <div className="td-pills">
          {pills.map(p => (
            <button key={p.id} type="button" className={`td-pill td-pill-${p.id}`} aria-haspopup="dialog" aria-label={`${p.name}: ${p.value}`} onClick={() => setSheet(p.id)}>
              <span className="td-pill-value">{p.value}</span>
              <ChevronDown size={16} aria-hidden="true" />
            </button>
          ))}
        </div>

        {stretch ? (
          <Section title="Stretches" action={<span className="td-fit">{warmMoves} warm-up moves first</span>}>
            <section className="panel" aria-label="Today's stretches">
              <ul className="list">{stretches.map(x => (
                <li key={x.id} className="td-extra">
                  <span className="td-name">{x.name}</span>
                  <span className="td-extra-time num">{extraTime(x)}</span>
                </li>))}</ul>
            </section>
          </Section>
        ) : circuitPlan ? (
          <CircuitStations circuit={circuitPlan} unit={profile.unit} />
        ) : (<>
          {gen.feasibility.status === 'infeasible' && (
            <Notice tone="bad"><b>Not enough equipment</b><span>{gen.feasibility.reason} Change your gear in Settings, or switch today’s gear above.</span>
              {gen.feasibility.alternatives.map(a => <span key={a}>· {a}</span>)}</Notice>
          )}
          {gen.feasibility.status === 'limited' && (
            <Notice tone="warn"><b className="row" style={{ gap: 6 }}><TriangleAlert size={16} /> Limited session</b><span>{gen.feasibility.reason}</span>
              {gen.feasibility.alternatives.map(a => <span key={a}>· {a}</span>)}
              {dumbbellsHelp && <span><button className="btn sm" onClick={() => actions.setToday(minutes, 'dumbbells', kind)}>Use dumbbells only</button></span>}</Notice>
          )}
          {gen.exercises.length > 0 ? (
            <Section title="Exercises" action={gen.trimmed ? <span className="td-fit">Fitted to {minutes} min</span> : undefined}>
              <section className="panel td-list" aria-label="Today's exercises">
                <ul className="list">
                  {warm.length > 0 && (
                    <li>
                      <button className="td-row td-warm" onClick={() => setOpen(warmOpen ? null : 'warm-up')} aria-expanded={warmOpen}>
                        <span className="thumb td-warm-ic" aria-hidden="true"><PersonStanding size={26} /></span>
                        <span className="td-row-main">
                          <span className="td-name">Warm-up</span>
                          <span className="td-row-meta">
                            <span className="num">{warm.length} drills</span>
                            <span className="td-dot" aria-hidden="true">·</span>
                            <span className="num">about {Math.max(1, Math.round(warm.reduce((t, x) => t + x.seconds, 0) / 60))} min</span>
                          </span>
                        </span>
                        <ChevronDown className="td-chev" size={20} aria-hidden="true" />
                      </button>
                      {warmOpen && (
                        <div className="m-open"><div><ul className="td-warm-list">
                          {warm.map(x => <li key={x.id}><span>{x.name}</span><span className="num">{extraTime(x)}</span></li>)}
                        </ul></div></div>
                      )}
                    </li>
                  )}
                  {gen.exercises.map(e => {
                    const ex = BY_ID[e.exerciseId]; const first = e.planned[0]
                    const isOpen = open === e.exerciseId
                    const basis = BASIS_LABEL[e.basis]
                    const loadTxt = first.weight > 0 ? fmtWeight(first.weight, profile.unit) : ex.equipment === 'Bodyweight' ? 'Bodyweight' : 'Pick a load'
                    const ramp = isOpen && (e.role === 'lead' || e.role === 'compound') && ex.equipment !== 'Bodyweight' ? rampSets(ex, first.weight, profile) : []
                    const barbell = isOpen && ex.equipment === 'Barbell' && first.weight > 0
                    const b = isOpen ? bestSet(state.history, e.exerciseId) : undefined
                    const note = isOpen ? lastNote(state.history, e.exerciseId) : ''
                    const rest = Math.round(e.restSec / 60 * 10) / 10 >= 1 ? `${Math.round(e.restSec / 6) / 10} min` : `${e.restSec}s`
                    return (
                      <li key={e.exerciseId}>
                        <button className="ex-row td-row" onClick={() => setOpen(isOpen ? null : e.exerciseId)} aria-expanded={isOpen}>
                          <MuscleThumb muscle={ex.muscle} secondary={ex.secondary} />
                          <span className="td-row-main">
                            <span className="ex-name td-name">{e.name}</span>
                            <span className="td-row-meta">
                              <span className="num">{e.planned.length} × {first.reps}{ex.hold ? ' s' : ''}</span>
                              <span className="td-dot" aria-hidden="true">·</span>
                              <span className="num td-load">{loadTxt}</span>
                              {(e.pair || basis) && (
                                <span className="td-tags">
                                  {basis && <span className="td-basis">{basis}</span>}
                                  {e.pair && <span className="td-pair"><Link2 size={13} aria-hidden="true" /> Superset</span>}
                                </span>
                              )}
                            </span>
                          </span>
                          <ChevronDown className="td-chev" size={20} aria-hidden="true" />
                        </button>
                        {isOpen && (
                          <div className="m-open"><div><dl className="td-detail">
                            <div><dt>Why this number</dt><dd>{e.why}</dd></div>
                            <div><dt>How</dt><dd>{ex.cue}</dd></div>
                            {ramp.length > 0 && <div><dt>Warm up</dt><dd>{describeRamp(ramp, profile)}, then your working sets.</dd></div>}
                            {barbell && <div><dt>Plates</dt><dd className="td-plates"><PlateStack totalKg={first.weight} unit={profile.unit} /><span>{platesText(first.weight, profile.unit)}</span></dd></div>}
                            {b && first.weight > 0 && <div><dt>{beats(b, first.weight, first.reps) ? 'New best target' : 'Best so far'}</dt><dd className="num">{fmtWeight(b.weight, profile.unit)} × {b.reps}</dd></div>}
                            {note && <div><dt>Your note</dt><dd>{note}</dd></div>}
                            <div><dt>Rest and tier</dt><dd>{rest} · {ex.tier}</dd></div>
                          </dl></div></div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            </Section>
          ) : null}
          {offer && (
            <Notice tone="info"><b>{offer.because.join(' and ')} {offer.because.length > 1 ? 'are' : 'is'} still recovering</b>
              <span>You trained {offer.because.length > 1 ? 'them' : 'it'} in the last 48 hours. {offer.name} is fresher today.</span>
              <span><button className="btn sm" onClick={() => actions.jumpTo(offer.ahead)}>Do {offer.name} instead</button></span></Notice>
          )}
          {gen.deload && <Notice tone="info"><b>Deload week</b><span>Loads are about 10% lighter and each lift has one set fewer. You’ll come back stronger.</span></Notice>}

          {gen.exercises.length > 0 && (
            <section className="panel td-muscles" aria-label="Muscles worked today">
              <MuscleMap load={load} />
              <div className="td-muscles-text">
                <h2>Muscles today</h2>
                <ul className="td-mlist">{worked.slice(0, 6).map(m => <li key={m}><i style={{ opacity: 0.3 + 0.7 * (load[m] ?? 0) }} />{m}</li>)}</ul>
              </div>
            </section>
          )}

          {gen.exercises.length > 0 && after.length > 0 && (
            <Section title="After the lifting">
              <section className="panel" aria-label="Finisher and cool-down">
                <ul className="list">{after.map(x => (
                  <li key={x.id} className="td-extra">
                    <span className="td-extra-text"><span className="td-name">{x.name}</span><span className="td-extra-cue">{x.cue}</span></span>
                    <span className="td-extra-time num">{extraTime(x)}</span>
                  </li>))}</ul>
              </section>
            </Section>
          )}
          {gen.exercises.length === 0 && (
            <EmptyState
              icon={<Dumbbell size={24} />}
              title="Nothing to build yet"
              action={<>
                {dumbbellsHelp && <button className="btn" onClick={() => actions.setToday(minutes, 'dumbbells', kind)}>Use dumbbells only</button>}
                {setup !== 'hotel' && <button className="btn" onClick={() => actions.setToday(minutes, 'hotel', kind)}>Use hotel gear</button>}
                {setup !== 'bodyweight' && <button className="btn" onClick={() => actions.setToday(minutes, 'bodyweight', kind)}>Use bodyweight</button>}
              </>}
            >This day needs gear you haven’t added. Add equipment in Settings, or switch today’s gear.</EmptyState>
          )}
        </>)}

        {profile.split === 'special' && <Movement state={state} />}

        <div className="td-end">
          <p className="td-plan">{lift ? `Day ${slotNo} of ${profile.daysPerWeek} · then ${next.name}` : `Your plan stays on ${gen.day.name}`}</p>
          <button className="btn quiet" onClick={() => actions.skipDay()}>Skip this day</button>
        </div>
      </div>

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
          <Seg label="Gear today" value={setup} options={SETUPS.map(o => (o.value === 'dumbbells' && !hasDumbbells ? { ...o, disabled: true, reasonId: 'td-no-dumbbells' } : o))} onChange={s => actions.setToday(minutes, s, kind)} />
          {!hasDumbbells && <p className="td-ctl-note" id="td-no-dumbbells">Your gear has no dumbbells, so Dumbbells only is off.</p>}
        </div>
        {!circuit && !gen.day.gentle && <EmphasisPick value={emphasis} note={gen.emphasisNote} onChange={e => actions.setToday(minutes, setup, kind, e)} />}
      </Sheet>
      <Sheet open={sheet === 'focus'} onClose={closeSheet} title="Focus">
        <div className="td-sheet">
          <div className="td-areas" role="group" aria-label="Areas to focus on">
            {(Object.keys(AREAS) as Area[]).map(a => <Chip key={a} on={areas.includes(a)} onClick={() => toggleArea(a)}>{a}</Chip>)}
          </div>
          <p className="td-ctl-note">Optional. With nothing picked, it follows what you trained in the last two days.</p>
        </div>
      </Sheet>
      <Sheet open={sheet === 'kind'} onClose={closeSheet} title="Kind of session">
        <div className="td-sheet">
          <Seg label="Session" value={kind} options={SESSIONS} onChange={k => { actions.setToday(minutes, setup, k); closeSheet() }} />
        </div>
      </Sheet>

      {!lift || gen.exercises.length ? <Dock>{start}</Dock> : <div className="td-idle">{start}</div>}
    </div>
  )
}
