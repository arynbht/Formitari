import type { Extra, Muscle, Unit } from '../../types'
import { BY_ID } from '../../data/exercises'
import { STRETCH_BY_ID } from '../../data/stretches'
import type { GeneratedCircuit } from '../../lib/circuit'
import { AREAS, extraTime, type Area } from '../../lib/mobility'
import { BodyFigure } from '../BodyFigure'
import { CircuitStations } from '../Circuit'
import { muscleLoad } from '../MuscleMap'
import { litLoad } from './litLoad'

/** The time, huge, beside the body with the worked area lit. */
function Clock({ seconds, load, lit: shown = load }: { seconds: number; load: Partial<Record<Muscle, number>>; lit?: Partial<Record<Muscle, number>> }) {
  const muscles = (Object.entries(load) as [Muscle, number][]).filter(([, v]) => v >= 0.5).sort((a, b) => b[1] - a[1]).map(([m]) => m)
  return (
    <div className="td-clock">
      <div className="td-clock-text">
        <p className="td-huge num">{Math.round(seconds / 60)}</p>
        <p className="td-unit">min</p>
        {muscles.length > 0 && <p className="td-works">{muscles.slice(0, 5).join(', ')}</p>}
      </div>
      <div className="td-clock-body"><BodyFigure load={shown} crop="full" /></div>
    </div>
  )
}

// Regions that are joints rather than muscles light nothing on the body.
const lit = (regions: string[]) => Object.fromEntries(regions.map(r => [r, 1])) as Partial<Record<Muscle, number>>

export function TodayStretch({ stretches, areas, seconds, warmMoves }: { stretches: Extra[]; areas: Area[]; seconds: number; warmMoves: number }) {
  const load = lit(areas.length
    ? areas.flatMap(a => AREAS[a])
    : stretches.flatMap(x => STRETCH_BY_ID[x.id.replace(/^(warm|cool)-/, '')]?.regions.slice(0, 1) ?? []))
  return (
    <>
      <Clock seconds={seconds} load={load} />
      <section className="td-block">
        <div className="td-block-head"><h2>Stretches</h2><span className="td-fit">{warmMoves} warm-up moves first</span></div>
        <section aria-label="Today's stretches">
          <ul className="td-plain">{stretches.map(x => (
            <li key={x.id} className="td-extra">
              <span className="td-name">{x.name}</span>
              <span className="td-extra-time num">{extraTime(x)}</span>
            </li>))}</ul>
        </section>
      </section>
    </>
  )
}

export function TodayCircuit({ circuit, unit }: { circuit: GeneratedCircuit; unit: Unit }) {
  const load = muscleLoad(circuit.stations.map(s => ({ muscle: BY_ID[s.exerciseId].muscle, secondary: BY_ID[s.exerciseId].secondary, sets: circuit.rounds })))
  return (
    <>
      {circuit.stations.length > 0 && <Clock seconds={circuit.seconds} load={load} lit={litLoad(circuit.stations.map(s => BY_ID[s.exerciseId]))} />}
      <CircuitStations circuit={circuit} unit={unit} />
    </>
  )
}
