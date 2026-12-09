import { useMemo, useState } from 'react'
import { ChevronDown, Dumbbell, Link2, Play, TriangleAlert } from 'lucide-react'
import type { AppState, Basis, Profile, Setup } from '../types'
import { BY_ID } from '../data/exercises'
import { generateWorkout } from '../lib/generator'
import { describePlates } from '../lib/plates'
import { bestSet, beats } from '../lib/pr'
import { freshnessOffer } from '../lib/recovery'
import { describeRamp, rampSets } from '../lib/warmup'
import { actions } from '../lib/store'
import { slotAt } from '../lib/plan'
import { lastNote, weekStreak } from '../lib/stats'
import { fmtWeight, todayISO } from '../lib/units'
import './today.css'
import { EmptyState, minutesLabel, Notice, ScreenHeader, Section, Seg } from './kit'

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

  const gen = useMemo(
    () => generateWorkout({ profile, history: state.history, seq: state.cursor, setup, minutes, today, weightPlan: state.weightPlan }),
    [profile, state.history, state.cursor, setup, minutes, today, state.weightPlan],
  )
  const dateLabel = new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' })
  const slotNo = (state.cursor % (profile.daysPerWeek)) + 1
  const streak = weekStreak(state.history, profile.daysPerWeek, today)
  const setCount = gen.exercises.reduce((n, e) => n + e.planned.length, 0)
  const next = slotAt(profile, state.cursor + 1)
  const offer = useMemo(() => freshnessOffer(profile, state.cursor, state.history), [profile, state.cursor, state.history])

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
    <div className="stack-lg">
      <div className="today-top">
        <div className="today-caption">
          <span>{dateLabel}</span>
          {streak > 0 && <span className="today-streak">{streak} wk streak</span>}
        </div>
        <ScreenHeader
          title={gen.day.name}
          sub={<>
            <span>{gen.day.focus.slice(0, 4).join(', ')}</span>
            <span>Day {slotNo} of {profile.daysPerWeek}. {next.name} is next.</span>
          </>}
        />
        {gen.exercises.length > 0 && <p className="today-summary">
          <span><b className="num">{gen.exercises.length}</b> exercises</span>
          <span><b className="num">{setCount}</b> sets</span>
          <span>about <b className="num">{Math.round(gen.seconds / 60)}</b> min</span>
        </p>}
      </div>

      <div className="today-controls">
        <div className="today-ctl"><span className="today-ctl-label">Time</span>
          <Seg label="Time available" value={minutes} options={MINUTES.map(m => ({ value: m, label: `${m} min` }))} onChange={m => actions.setToday(m, setup)} />
        </div>
        <div className="today-ctl"><span className="today-ctl-label">Gear</span>
          <Seg label="Gear today" value={setup} options={SETUPS} onChange={s => actions.setToday(minutes, s)} />
        </div>
      </div>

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
        <Section title="Exercises">
        <section className="panel" aria-label="Today's exercises">
          <ul className="list">
            {gen.exercises.map((e, i) => {
              const ex = BY_ID[e.exerciseId]; const first = e.planned[0]
              const isOpen = open === e.exerciseId
              const basis = BASIS_LABEL[e.basis]
              const load = first.weight > 0 ? fmtWeight(first.weight, profile.unit) : ex.equipment === 'Bodyweight' ? 'Bodyweight' : 'Pick a load'
              const ramp = isOpen && (e.role === 'lead' || e.role === 'compound') && ex.equipment !== 'Bodyweight' ? rampSets(ex, first.weight, profile) : []
              const plates = isOpen && ex.equipment === 'Barbell' && first.weight > 0 ? describePlates(first.weight, profile.unit) : ''
              const b = isOpen ? bestSet(state.history, e.exerciseId) : undefined
              const note = isOpen ? lastNote(state.history, e.exerciseId) : ''
              const rest = Math.round(e.restSec / 60 * 10) / 10 >= 1 ? `${Math.round(e.restSec / 6) / 10} min` : `${e.restSec}s`
              return (
                <li key={e.exerciseId}>
                  <button className="ex-row today-row" onClick={() => setOpen(isOpen ? null : e.exerciseId)} aria-expanded={isOpen}>
                    <span className="ex-idx num">{i + 1}</span>
                    <span className="today-row-main">
                      <span className="ex-name today-name">{e.name}</span>
                      {(e.pair || basis) && (
                        <span className="today-basis">
                          {e.pair && <span className="pair-tag today-pair"><Link2 size={14} aria-hidden="true" /> Superset</span>}
                          {basis && <span>{basis}</span>}
                        </span>
                      )}
                    </span>
                    <span className="today-load">
                      <span className="today-load-text">
                        <span className="today-load-num num">{load}</span>
                        <span className="today-sets num">{e.planned.length} × {first.reps}{ex.hold ? ' s' : ''}</span>
                      </span>
                      <ChevronDown className="today-chev" size={18} aria-hidden="true" />
                    </span>
                  </button>
                  {isOpen && (
                    <dl className="today-detail">
                      <div><dt>Why this number</dt><dd>{e.why}</dd></div>
                      <div><dt>How</dt><dd>{ex.cue}</dd></div>
                      {ramp.length > 0 && <div><dt>Warm up</dt><dd>{describeRamp(ramp, profile)}, then your working sets.</dd></div>}
                      {plates && <div><dt>Plates</dt><dd>{plates}</dd></div>}
                      {b && first.weight > 0 && <div><dt>{beats(b, first.weight, first.reps) ? 'New best target' : 'Best so far'}</dt><dd className="num">{fmtWeight(b.weight, profile.unit)} × {b.reps}</dd></div>}
                      {note && <div><dt>Your note</dt><dd>{note}</dd></div>}
                      <div><dt>Rest and tier</dt><dd>{rest} · {ex.tier}</dd></div>
                    </dl>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
        </Section>
      ) : null}
      {gen.exercises.length > 0 && gen.extras.length > 0 && (
        <Section title="After the lifting">
        <section className="panel" aria-label="Finisher and cool-down">
          <ul className="list">{gen.extras.map(x => (
            <li key={x.id} className="today-extra">
              <span className="today-extra-text"><span className="today-name">{x.name}</span><span className="today-extra-cue">{x.cue}</span></span>
              <span className="today-extra-time num">{x.seconds >= 120 ? `${Math.round(x.seconds / 60)} min` : `${x.seconds}s`}</span>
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

      <div className="today-end">
        {gen.exercises.length > 0 && gen.trimmed && <p className="muted small">Fitted to {minutes} min</p>}
        <button className="btn quiet" onClick={() => actions.skipDay()}>Skip this day</button>
      </div>

      <div className={`today-dock${gen.exercises.length ? '' : ' today-dock-idle'}`}>
        <button className="btn primary block today-start" disabled={!gen.exercises.length} onClick={() => actions.start(gen, setup, minutes)}>
          <Play size={18} fill="currentColor" aria-hidden="true" /> Start workout · {minutesLabel(gen.seconds)}
        </button>
      </div>
    </div>
  )
}
