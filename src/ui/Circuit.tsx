import { useEffect, useState } from 'react'
import { Check, Pause, Play, SkipForward } from 'lucide-react'
import type { AppState, CircuitStation, Unit } from '../types'
import { circuitDoneSeconds, GROUP_LABEL, READY_SEC, restAfter, type GeneratedCircuit } from '../lib/circuit'
import { actions } from '../lib/store'
import { fmtWeight } from '../lib/units'
import { fmtDuration, Notice, Section, SetMarks } from './kit'
import './stretch.css'
import './circuit.css'

const R = 108, C = 2 * Math.PI * R

type Phase = 'ready' | 'work' | 'rest'
type Clock = { endsAt: number } | { left: number }

const load = (s: CircuitStation, unit: Unit) => fmtWeight(s.weight, unit)
const listOf = (words: string[]) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}` : words[0])

/** Today's preview of a circuit: the stations in order, with their loads, and the rounds and timing. */
export function CircuitStations({ circuit: c, unit }: { circuit: GeneratedCircuit; unit: Unit }) {
  const missing = c.missing.map(g => GROUP_LABEL[g].toLowerCase())
  return (
    <Section title="Stations" action={<span className="td-fit num">{c.rounds} rounds · {c.work}s on, {c.rest}s off</span>}>
      {missing.length > 0 && (
        <Notice tone="info"><span>No {listOf(missing)} move fits this gear without jumping or getting down on the floor, so the circuit leaves {missing.length > 1 ? 'them' : 'it'} out. Dumbbells add {missing.length > 1 ? 'them' : 'it'} back.</span></Notice>
      )}
      <section className="panel" aria-label="Today's circuit">
        <ol className="list cir-list">
          {c.stations.map((s, i) => (
            <li key={s.exerciseId} className="cir-station">
              <span className="cir-no num" aria-hidden="true">{i + 1}</span>
              <span className="cir-station-text">
                <span className="cir-name">{s.name}</span>
                <span className="cir-meta">{GROUP_LABEL[s.group]}</span>
              </span>
              <span className="cir-load num">{load(s, unit)}</span>
            </li>
          ))}
        </ol>
        <p className="cir-foot muted small">{c.roundRest}s rest between rounds. Loads are about half your working weight: move well and keep moving.</p>
      </section>
    </Section>
  )
}

/**
 * The circuit runner: a few seconds to get to the first station, then each station's work and rest on a countdown,
 * round by round. During a rest the screen already shows the station that comes next.
 */
export function Circuit({ state, onDone }: { state: AppState; onDone: (saved: boolean) => void }) {
  const rec = state.current
  const plan = rec?.circuit
  const items = rec?.extras ?? []
  const unit = state.profile?.unit ?? 'kg'
  const [i, setI] = useState(() => { const n = items.findIndex(x => !x.done); return n < 0 ? items.length : n })
  const [phase, setPhase] = useState<Phase>('ready')
  const [clock, setClock] = useState<Clock>(() => ({ endsAt: Date.now() + READY_SEC * 1000 }))
  const [now, setNow] = useState(() => Date.now())
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const paused = 'left' in clock
  const finished = !plan || i >= items.length
  const span = (phase === 'ready' ? READY_SEC : phase === 'work' ? plan?.work ?? 0 : plan ? restAfter(plan, i) : 0) * 1000
  const left = Math.min(span, paused ? clock.left : Math.max(0, clock.endsAt - now))

  useEffect(() => {
    if (paused || finished) return
    const t = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(t)
  }, [paused, finished])

  /** Moves to a phase; a paused runner stays paused with the new phase's full time on the clock. */
  const to = (next: Phase, at: number, secs: number) => {
    setI(at); setPhase(next)
    setClock(paused ? { left: secs * 1000 } : { endsAt: Date.now() + secs * 1000 })
    setNow(Date.now())
  }
  /** After item `at`'s work (done or skipped): its rest, or the end after the last one. */
  const afterWork = (at: number) => {
    if (!plan || at >= items.length - 1) { setI(items.length); return }
    to('rest', at, restAfter(plan, at))
  }
  useEffect(() => {
    if (finished || paused || left > 0) return
    if (phase !== 'work') { to('work', phase === 'rest' ? i + 1 : i, plan.work); return }
    if (!items[i].done) actions.toggleExtra(i)
    afterWork(i)
  })

  if (finished) {
    const doneCount = items.filter(x => x.done).length
    const mins = rec ? Math.round(circuitDoneSeconds(rec) / 60) : 0
    return (
      <div className="str">
        <div className="str-done">
          <span className="str-done-ic" aria-hidden="true"><Check size={28} strokeWidth={2.5} /></span>
          <h1>{doneCount === items.length ? 'Circuit done' : 'Circuit finished'}</h1>
          <p className="muted">{doneCount
            ? `${doneCount} of ${items.length} stations worked, about ${Math.max(1, mins)} min.${state.profile?.split === 'special' ? ' It counts toward your movement this week.' : ''} Your lifting plan stays where it was.`
            : 'No station was worked to the end, so there’s nothing to save.'}</p>
          <button className="btn primary block" onClick={() => onDone(actions.finishCircuit())}>{doneCount ? 'Save circuit' : 'Close'}</button>
          {plan && doneCount < items.length && <button className="btn block" onClick={() => to('ready', items.findIndex(x => !x.done), READY_SEC)}>Back to the circuit</button>}
          {doneCount > 0 && (!confirmDiscard
            ? <button className="btn quiet block" onClick={() => setConfirmDiscard(true)}>Discard circuit</button>
            : <div className="row str-discard-row">
                <button className="btn danger grow" onClick={() => { actions.cancel(); onDone(false) }}>Yes, throw it away</button>
                <button className="btn grow" onClick={() => setConfirmDiscard(false)}>Keep it</button>
              </div>)}
        </div>
      </div>
    )
  }

  const n = plan.stations.length
  // During a rest the screen moves on to the station that comes next.
  const shown = phase === 'rest' ? i + 1 : i
  const station = plan.stations[shown % n]
  const round = Math.floor(shown / n) + 1
  const roundBreak = phase === 'rest' && (i + 1) % n === 0
  const label = paused ? 'Paused' : phase === 'ready' ? 'Get ready' : phase === 'work' ? 'Work' : roundBreak ? 'Round rest' : 'Rest'
  const secsLeft = Math.ceil(left / 1000)
  const tail = (from: number) => { let t = 0; for (let j = from; j < items.length; j++) t += plan.work + restAfter(plan, j); return t }
  const minsLeft = Math.ceil((left + (phase === 'work' ? restAfter(plan, i) + tail(i + 1) : tail(shown)) * 1000) / 60000)
  const next = phase === 'work' && i + 1 < items.length ? plan.stations[(i + 1) % n] : null
  const announce = phase === 'ready' ? `Get ready: ${station.name}.`
    : phase === 'work' ? `Go: ${station.name}, ${plan.work} seconds.`
    : `${roundBreak ? `Round ${round} of ${plan.rounds} next. ` : ''}Rest. Up next: ${station.name}.`
  const marks = Array.from({ length: plan.rounds }, (_, r) =>
    plan.stations.map((_, k) => { const j = r * n + k; return items[j].done ? 'done' as const : j === shown ? 'active' as const : 'todo' as const }))

  return (
    <div className="str cir" data-phase={phase} data-paused={paused || undefined}>
      <header className="str-head">
        <div className="str-head-row">
          <div className="str-head-text">
            <h1>Circuit</h1>
            <span className="str-meta num">Round {round} of {plan.rounds} · {minsLeft} min left</span>
          </div>
          <button className="btn sm str-finish" onClick={() => setI(items.length)}>Finish</button>
        </div>
        <SetMarks groups={marks} />
      </header>

      <section className="str-stage" aria-label="Current station">
        <div className="str-title" key={`${shown}-${phase === 'rest'}`}>
          <p className="str-where">{phase === 'rest' ? 'Up next' : `Station ${(shown % n) + 1} of ${n}`} · {GROUP_LABEL[station.group]}</p>
          <h2>{station.name}</h2>
          <p className="cir-now-load num">{load(station, unit)}</p>
        </div>

        <div className="str-clock" role="timer" aria-label={`${label}, ${secsLeft} seconds left`}>
          <svg viewBox="0 0 240 240" aria-hidden="true">
            <circle className="str-track" cx="120" cy="120" r={R} />
            <circle className="str-ring" cx="120" cy="120" r={R} strokeDasharray={C} strokeDashoffset={C * ((span - left) / span)} />
          </svg>
          <span className="str-clock-in">
            <span className="str-secs num">{secsLeft >= 60 ? fmtDuration(secsLeft) : secsLeft}</span>
            <span className="str-label" key={label}>{label}</span>
          </span>
        </div>
        <p className="str-sr" role="status">{announce}</p>

        <p className="str-cue" key={`cue-${shown}`}>{station.cue}</p>
        {next && <p className="str-next small"><span className="muted">Next</span> <b>{next.name}</b> <span className="muted num">after {restAfter(plan, i)}s {(i + 1) % n === 0 ? 'round rest' : 'rest'}</span></p>}
        {roundBreak && <p className="str-next small"><span className="muted">Round</span> <b className="num">{round} of {plan.rounds}</b> <span className="muted">starts after this rest</span></p>}
      </section>

      <div className="str-dock">
        <button className="btn str-skip" aria-label={phase === 'work' ? 'Skip station' : phase === 'rest' ? 'Skip rest' : 'Skip lead-in'}
          onClick={() => (phase === 'work' ? afterWork(i) : to('work', shown, plan.work))}>
          <SkipForward size={18} aria-hidden="true" /> Skip
        </button>
        <button className="btn primary str-pause" onClick={() => { setNow(Date.now()); setClock(paused ? { endsAt: Date.now() + clock.left } : { left }) }}>
          {paused ? <><Play size={18} fill="currentColor" aria-hidden="true" /> Resume</> : <><Pause size={18} fill="currentColor" aria-hidden="true" /> Pause</>}
        </button>
      </div>
    </div>
  )
}

