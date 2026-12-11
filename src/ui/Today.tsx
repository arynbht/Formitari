import { useMemo, useState } from 'react'
import { ChevronDown, Dumbbell, Flame, Link2, PersonStanding, Play, TriangleAlert } from 'lucide-react'
import type { AppState, Basis, Muscle, Profile, Setup } from '../types'
import { BY_ID } from '../data/exercises'
import { generateWorkout } from '../lib/generator'
import { bestSet, beats } from '../lib/pr'
import { freshnessOffer } from '../lib/recovery'
import { describeRamp, rampSets } from '../lib/warmup'
import { extraTime } from '../lib/mobility'
import { actions } from '../lib/store'
import { slotAt } from '../lib/plan'
import { isStretchDay } from '../lib/schedule'
import { lastNote, weekStreak } from '../lib/stats'
import { fmtWeight, todayISO } from '../lib/units'
import './today.css'
import { EmptyState, minutesLabel, Notice, Section, Seg } from './kit'
import { setupPhoto } from './media'
import { Movement } from './Movement'
import { StretchDay, StretchPicker } from './Stretch'
import { MuscleMap, muscleLoad, MuscleThumb } from './MuscleMap'
import { PlateStack, platesText } from './plate'

// Only bases that tell the lifter something are shown; Estimated, Repeat, Hold and the like stay quiet.
const BASIS_LABEL: Partial<Record<Basis, string>> = {
  'rep-increase': '+1 rep', 'load-increase': 'Heavier', 'easy-jump': 'Heavier', stalled: 'Reset', deload: 'Deload', comeback: 'Comeback', 'first-time': 'First time',
}
const MINUTES = [20, 30, 45, 60, 90]
const SETUPS: { value: Setup; label: string }[] = [{ value: 'home', label: 'My gear' }, { value: 'hotel', label: 'Hotel' }, { value: 'bodyweight', label: 'Bodyweight' }]

export function Today({ state, profile }: { state: AppState; profile: Profile }) {
  const today = todayISO()
  const ov = state.todayMinutes?.date === today ? state.todayMinutes : undefined
  const minutes = ov?.minutes ?? profile.sessionMinutes
  const setup: Setup = ov?.setup ?? 'home'
  const [open, setOpen] = useState<string | null>(null)
  const [stretching, setStretching] = useState(false)
  const [lift, setLift] = useState(false)
  // A stretch day leads with its stretch until something is saved today or the lifter picks the lift.
  const stretchDay = !lift && isStretchDay(profile, today) && !state.history.some(h => h.date === today && h.status === 'completed')

  const gen = useMemo(
    () => generateWorkout({ profile, history: state.history, seq: state.cursor, setup, minutes, today, weightPlan: state.weightPlan }),
    [profile, state.history, state.cursor, setup, minutes, today, state.weightPlan],
  )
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

  if (state.current) {
    const c = state.current
    return (
      <div className="stack-lg">
        <div className="page-head"><h1>{c.name} in progress</h1><p className="muted">Started {new Date(c.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. Your sets are saved as you go.</p></div>
        <p className="muted small">Open the Workout tab to keep logging.</p>
      </div>
    )
  }

  return (
    <div className="td">
      <header className="td-hero">
        <img className="td-hero-img" src={setupPhoto} alt="" />
        <div className="td-hero-in">
          <p className="td-caption">
            <span>{dateLabel}</span>
            {streak > 0 && <span className="td-streak"><Flame size={14} aria-hidden="true" />{streak} wk streak</span>}
          </p>
          <h1>{gen.day.name}</h1>
          <p className="td-sub">Day {slotNo} of {profile.daysPerWeek} · {next.name} is next</p>
          {gen.exercises.length > 0 && (
            <p className="td-meta">
              <span><b className="num">{Math.round(gen.seconds / 60)}</b> min</span>
              <span><b className="num">{gen.exercises.length}</b> exercises</span>
              <span><b className="num">{setCount}</b> sets</span>
            </p>
          )}
        </div>
      </header>

      <div className="stack-lg td-body">
        {stretchDay && <StretchDay state={state} profile={profile} setup={setup} picked={ov?.minutes} onLift={() => setLift(true)} />}
        <div className="td-controls">
          <div className="td-ctl"><span className="td-ctl-label">Time</span>
            <Seg label="Time available" value={minutes} options={MINUTES.map(m => ({ value: m, label: `${m} min` }))} onChange={m => actions.setToday(m, setup)} />
          </div>
          <div className="td-ctl"><span className="td-ctl-label">Gear</span>
            <Seg label="Gear today" value={setup} options={SETUPS} onChange={s => actions.setToday(minutes, s)} />
          </div>
        </div>

        {profile.split === 'special' && <Movement state={state} />}

        {gen.feasibility.status === 'infeasible' && (
          <Notice tone="bad"><b>Not enough equipment</b><span>{gen.feasibility.reason} Change your gear in Settings, or switch today’s gear above.</span>
            {gen.feasibility.alternatives.map(a => <span key={a}>· {a}</span>)}</Notice>
        )}
        {gen.feasibility.status === 'limited' && (
          <Notice tone="warn"><b className="row" style={{ gap: 6 }}><TriangleAlert size={16} /> Limited session</b><span>{gen.feasibility.reason}</span>
            {gen.feasibility.alternatives.map(a => <span key={a}>· {a}</span>)}</Notice>
        )}
        {offer && (
          <Notice tone="info"><b>{offer.because.join(' and ')} {offer.because.length > 1 ? 'are' : 'is'} still recovering</b>
            <span>You trained {offer.because.length > 1 ? 'them' : 'it'} in the last 48 hours. {offer.name} is fresher today.</span>
            <span><button className="btn sm" onClick={() => actions.jumpTo(offer.ahead)}>Do {offer.name} instead</button></span></Notice>
        )}
        {gen.deload && <Notice tone="info"><b>Deload week</b><span>Loads are about 10% lighter and each lift has one set fewer. You’ll come back stronger.</span></Notice>}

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
                          </span>
                          {(e.pair || basis) && (
                            <span className="td-tags">
                              {basis && <span className="td-basis">{basis}</span>}
                              {e.pair && <span className="td-pair"><Link2 size={13} aria-hidden="true" /> Superset</span>}
                            </span>
                          )}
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
              {setup !== 'hotel' && <button className="btn" onClick={() => actions.setToday(minutes, 'hotel')}>Use hotel gear</button>}
              {setup !== 'bodyweight' && <button className="btn" onClick={() => actions.setToday(minutes, 'bodyweight')}>Use bodyweight</button>}
            </>}
          >This day needs gear you haven’t added. Add equipment in Settings, or switch today’s gear.</EmptyState>
        )}

        <div className="td-end">
          <button className="btn str-entry" onClick={() => setStretching(true)}><PersonStanding size={20} aria-hidden="true" /> Stretch instead</button>
          <button className="btn quiet" onClick={() => actions.skipDay()}>Skip this day</button>
        </div>
        <StretchPicker open={stretching} onClose={() => setStretching(false)} state={state} profile={profile} setup={setup} />
      </div>

      <div className={`td-dock${gen.exercises.length ? '' : ' td-dock-idle'}`}>
        <button className={`btn${stretchDay ? '' : ' primary'} block td-start`} disabled={!gen.exercises.length} onClick={() => actions.start(gen, setup, minutes)}>
          <Play size={18} fill="currentColor" aria-hidden="true" /> Start workout · {minutesLabel(gen.seconds)}
        </button>
      </div>
    </div>
  )
}
