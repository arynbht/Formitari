import { useMemo, useState } from 'react'
import { ChevronDown, Dumbbell, Play, SkipForward, TriangleAlert } from 'lucide-react'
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
import { EmptyState, minutesLabel, Notice, ScreenHeader, Section, Seg } from './kit'

const BASIS_LABEL: Partial<Record<Basis, string>> = {
  estimate: 'Estimated', transfer: 'From a similar lift', 'rep-increase': '+1 rep', 'load-increase': 'Heavier', 'easy-jump': 'Heavier', repeat: 'Repeat',
  stalled: 'Reset', 'mixed-load': 'Hold', hold: 'Hold', deload: 'Deload', comeback: 'Comeback', 'added-load': 'Add load', 'first-time': 'First time',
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
              return (
                <li key={e.exerciseId}>
                  <button className="ex-row" onClick={() => setOpen(isOpen ? null : e.exerciseId)} aria-expanded={isOpen}>
                    <span className="ex-idx">{i + 1}</span>
                    <span>
                      <span className="ex-name">{e.name}</span>
                      <span className="ex-meta" style={{ display: 'block' }}>
                        {e.planned.length} × {first.reps}{ex.hold ? ' s' : ''} · {first.weight > 0 ? fmtWeight(first.weight, profile.unit) : ex.equipment === 'Bodyweight' ? 'Bodyweight' : 'Pick a load'}
                      </span>
                    </span>
                    <span className="row" style={{ gap: 6 }}>
                      {e.pair && <span className="tag pair-tag">Superset</span>}
                      {BASIS_LABEL[e.basis] && <span className="tag">{BASIS_LABEL[e.basis]}</span>}
                      <ChevronDown size={16} style={{ transform: isOpen ? 'rotate(180deg)' : undefined, transition: 'transform 160ms var(--ease-out)' }} />
                    </span>
                  </button>
                  {isOpen && (
                    <div className="ex-detail" style={{ padding: '0 var(--s4) var(--s3) calc(28px + var(--s3) + var(--s4))' }}>
                      <span><strong>Why this number.</strong> {e.why}</span>
                      <span><strong>How.</strong> {ex.cue}</span>
                      {(e.role === 'lead' || e.role === 'compound') && ex.equipment !== 'Bodyweight' && rampSets(ex, first.weight, profile).length > 0 && (
                        <span><strong>Warm up.</strong> {describeRamp(rampSets(ex, first.weight, profile), profile)}, then your working sets.</span>)}
                      {ex.equipment === 'Barbell' && first.weight > 0 && describePlates(first.weight, profile.unit) && <span><strong>Plates.</strong> {describePlates(first.weight, profile.unit)}</span>}
                      {(() => { const b = bestSet(state.history, e.exerciseId); return b && first.weight > 0 ? <span><strong>{beats(b, first.weight, first.reps) ? 'New best target.' : 'Best so far.'}</strong> {fmtWeight(b.weight, profile.unit)} × {b.reps}</span> : null })()}
                      {lastNote(state.history, e.exerciseId) && <span><strong>Your note.</strong> {lastNote(state.history, e.exerciseId)}</span>}
                      <span>Rest {Math.round(e.restSec / 60 * 10) / 10 >= 1 ? `${Math.round(e.restSec / 6) / 10} min` : `${e.restSec}s`} · {ex.tier}</span>
                    </div>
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
            <li key={x.id} className="ex-row" style={{ cursor: 'default' }}><span className="ex-idx" /><span><span className="ex-name">{x.name}</span><span className="ex-meta" style={{ display: 'block' }}>{x.cue}</span></span><span className="tag">{x.seconds >= 120 ? `${Math.round(x.seconds / 60)} min` : `${x.seconds}s`}</span></li>))}</ul>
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

      <div className="stack-sm sticky-cta">
        <button className="btn primary block" disabled={!gen.exercises.length} onClick={() => actions.start(gen, setup, minutes)}>
          <Play size={18} fill="currentColor" /> Start workout · {minutesLabel(gen.seconds)}
        </button>
        <div className="row between">
          <span className="muted xs">{gen.trimmed ? `Fitted to ${minutes} min` : ''}</span>
          <button className="btn quiet sm" onClick={() => actions.skipDay()}><SkipForward size={16} /> Skip this day</button>
        </div>
      </div>
    </div>
  )
}
