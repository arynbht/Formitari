import { useEffect, useState } from 'react'
import type { AppState, CircuitStation, Muscle, Unit } from '../types'
import { BY_ID } from '../data/exercises'
import { circuitDoneSeconds, GROUP_LABEL, READY_SEC, restAfter, type GeneratedCircuit } from '../lib/circuit'
import { actions } from '../lib/store'
import { fmtWeight } from '../lib/units'
import { Notice, Section, SetMarks } from './kit'
import { TimedDone, TimedRun, useCountdown } from './Timed'
import './circuit.css'

type Phase = 'ready' | 'work' | 'rest'

const load = (s: CircuitStation, unit: Unit) => fmtWeight(s.weight, unit)
const musclesOf = (s: CircuitStation): Muscle[] => [BY_ID[s.exerciseId].muscle, ...BY_ID[s.exerciseId].secondary]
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
  const finished = !plan || i >= items.length
  const clock = useCountdown(READY_SEC, finished)
  const { paused } = clock
  const span = (phase === 'ready' ? READY_SEC : phase === 'work' ? plan?.work ?? 0 : plan ? restAfter(plan, i) : 0) * 1000
  const left = clock.leftOf(span)

  const to = (next: Phase, at: number, secs: number) => { setI(at); setPhase(next); clock.restart(secs) }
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
    const mins = Math.max(1, rec ? Math.round(circuitDoneSeconds(rec) / 60) : 0)
    return (
      <div className="str cir">
        <TimedDone
          title={doneCount === items.length ? 'Circuit done' : 'Circuit finished'}
          summary={doneCount
            ? `${doneCount} of ${items.length} stations worked, about ${mins} min.${state.profile?.split === 'special' ? ' It counts toward your movement this week.' : ''} Your lifting plan stays where it was.`
            : 'No station was worked to the end, so there’s nothing to save.'}
          worked={items.flatMap((x, j) => (x.done && plan ? musclesOf(plan.stations[j % plan.stations.length]) : []))}
          saveLabel={doneCount ? 'Save circuit' : 'Close'}
          onSave={() => onDone(actions.finishCircuit())}
          back={plan && doneCount < items.length ? { label: 'Back to the circuit', onClick: () => to('ready', items.findIndex(x => !x.done), READY_SEC) } : undefined}
          discard={doneCount ? {
            label: 'Discard circuit',
            lost: `You lose ${doneCount} ${doneCount === 1 ? 'station' : 'stations'} worked, about ${mins} min. It won’t go into History.`,
            onDiscard: () => { actions.cancel(); onDone(false) },
          } : undefined}
        />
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
  const tail = (from: number) => { let t = 0; for (let j = from; j < items.length; j++) t += plan.work + restAfter(plan, j); return t }
  const minsLeft = Math.ceil((left + (phase === 'work' ? restAfter(plan, i) + tail(i + 1) : tail(shown)) * 1000) / 60000)
  const next = phase === 'work' && i + 1 < items.length ? plan.stations[(i + 1) % n] : null
  const announce = phase === 'ready' ? `Get ready: ${station.name}.`
    : phase === 'work' ? `Go: ${station.name}, ${plan.work} seconds.`
    : `${roundBreak ? `Round ${round} of ${plan.rounds} next. ` : ''}Rest. Up next: ${station.name}.`
  const marks = Array.from({ length: plan.rounds }, (_, r) =>
    plan.stations.map((_, k) => { const j = r * n + k; return items[j].done ? 'done' as const : j === shown ? 'active' as const : 'todo' as const }))
  const muscles = musclesOf(station)
  const nextLine = next ? <>Next, <b>{next.name}</b>, after {restAfter(plan, i)}s {(i + 1) % n === 0 ? 'round rest' : 'rest'}</>
    : roundBreak ? `Round ${round} of ${plan.rounds} starts after this rest`
    : phase === 'work' ? 'Last station'
    : `Then ${plan.work}s of work`

  return (
    <div className="str cir" data-phase={phase} data-paused={paused || undefined}>
      <TimedRun
        title="Circuit"
        meta={`Round ${round} of ${plan.rounds} · ${minsLeft} min left`}
        onFinish={() => setI(items.length)}
        stageLabel="Current station"
        moveKey={`${shown}-${phase === 'rest'}`}
        where={`${phase === 'rest' ? 'Up next' : `Station ${(shown % n) + 1} of ${n}`} · ${GROUP_LABEL[station.group]}`}
        name={station.name}
        load={load(station, unit)}
        fill={{ muscle: muscles[0], sets: 1, done: phase === 'work' ? (span - left) / span : 0 }}
        works={muscles}
        cue={station.cue}
        secsLeft={Math.ceil(left / 1000)}
        label={label}
        announce={announce}
        next={nextLine}
        skipLabel={phase === 'work' ? 'Skip station' : phase === 'rest' ? 'Skip rest' : 'Skip lead-in'}
        onSkip={() => (phase === 'work' ? afterWork(i) : to('work', shown, plan.work))}
        paused={paused}
        onToggle={() => clock.toggle(left)}
      >
        <SetMarks groups={marks} />
      </TimedRun>
    </div>
  )
}
