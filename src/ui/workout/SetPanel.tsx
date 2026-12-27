import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowLeftRight, Check, Dumbbell, Minus, Plus, SkipForward } from 'lucide-react'
import type { Exercise, Unit, WorkoutExercise } from '../../types'
import { actions } from '../../lib/store'
import { fillLayout } from '../../lib/figure'
import { displayWeight, toKg } from '../../lib/units'
import { BodyFigure } from '../BodyFigure'
import { NumField, Seg } from '../kit'
import { PlateStack, platesText } from '../plate'

/** The height of one set on the muscle, and how many show before the list scrolls. */
const BAND = 52
const BANDS = 5
/** A tall narrow muscle is drawn taller, up to TALL, until it is about ACROSS wide. */
const TALL = 300
const ACROSS = 140
/** The most a label moves off centre to stay on its muscle. */
const SHIFT = 24

/** Padding that moves a label off centre, only as far as the row has room beside it: none with large text. */
const nudge = (px: number) => `min(${Math.max(0, px)}px, max(0px, 100% - 6.5em))`

/** Brings a panel that was just opened above the dock. Outside the component, so it runs on opening only. */
const reveal = (el: HTMLDivElement | null) => el?.scrollIntoView({ block: 'nearest' })

/** The muscle in hand, filling a band per set done. The sets are written on it, and undone there. */
function Gauge({ we, ex, at, unit, onUndo }: { we: WorkoutExercise; ex?: Exercise; at: number; unit: Unit; onUndo: (si: number) => void }) {
  const list = useRef<HTMLOListElement>(null)
  const sets = we.performed.length
  const shown = Math.min(sets, BANDS)
  const done = we.performed.filter(s => s.done).length
  // The list runs from the bottom up, so scrolling towards later sets is negative.
  useEffect(() => { if (list.current) list.current.scrollTop = -Math.max(0, at - 2) * BAND }, [at])
  const plain = ex && fillLayout(ex.muscle, sets)
  const muscle = plain ? Math.min(TALL, Math.max(shown * BAND, (ACROSS * (plain.y1 - plain.y0)) / (plain.x1 - plain.x0))) : shown * BAND
  // The drawing leaves a tenth of the muscle's height above and below it.
  const height = muscle * 1.2
  const least = sets > BANDS ? 0 : BAND / muscle
  const layout = ex && fillLayout(ex.muscle, sets, least)
  const width = layout ? (height * layout.box[2]) / layout.box[3] : 0
  // With every set on show each label has its own part of the muscle; more than that scroll.
  const rows = sets > BANDS ? undefined : layout?.rows
  const span = rows ? { top: rows[sets - 1].top * height, height: rows[0].height * sets * height } : { top: muscle * 0.1, height: shown * BAND }
  return (
    <div className="ss-gauge" style={{ height }}>
      {ex && (
        <div className="ss-limb" style={{ width }}>
          <BodyFigure fill={{ muscle: ex.muscle, sets, done, least }} />
        </div>
      )}
      <ol ref={list} className="ss-bands ss-later" style={span} aria-label="Sets, from the bottom up">
        {we.performed.map((s, si) => {
          const load = `${s.weight > 0 ? `${displayWeight(s.weight, unit)} × ` : ''}${s.reps}${ex?.hold ? ' s' : ''}`
          const x = rows ? Math.max(-SHIFT, Math.min(SHIFT, (rows[si].x - 0.5) * width)) : 0
          return (
            <li key={si} aria-current={si === at ? 'step' : undefined} style={{ minHeight: rows ? rows[si].height * height : BAND, paddingLeft: nudge(2 * x), paddingRight: nudge(-2 * x) }}>
              {s.done
                ? <button type="button" className="ss-set-done" aria-pressed="true" aria-label={`Undo set ${si + 1}`} onClick={() => onUndo(si)}>
                    <span><Check size={14} strokeWidth={3} aria-hidden="true" className="ss-done-ic" />{load}{s.rir !== undefined && <small>{s.rir === 4 ? '4+' : s.rir} left</small>}</span>
                  </button>
                // The fill is a count from the bottom, and past BANDS the labels scroll over it.
                : <span className={si < done || sets > BANDS ? 'ss-on-lit' : undefined}>Set {si + 1}{si !== at && <small>{load}</small>}</span>}
            </li>
          )
        })}
      </ol>
      {sets > BANDS && <p className="ss-count-sets">{sets} sets</p>}
    </div>
  )
}

/** A number you lift: huge and light, with its unit and two round buttons under it. */
function Lift({ label, value, unit, step, max, less, more, onChange }: {
  label: string; value: number; unit: string; step: number; max?: number; less: string; more: string; onChange: (n: number) => void
}) {
  const by = (d: number) => onChange(Math.min(max ?? Infinity, Math.max(0, Math.round((value + d) * 100) / 100)))
  return (
    <div className="ss-lift" style={{ '--len': Math.max(3, String(value).length) } as CSSProperties}>
      <NumField label={label} value={value} step={step} max={max} onCommit={onChange} />
      <span className="ss-unit" aria-hidden="true">{unit}</span>
      <span className="ss-pm">
        <button type="button" className="icon-btn" aria-label={less} onClick={() => by(-step)}><Minus size={24} aria-hidden="true" /></button>
        <button type="button" className="icon-btn" aria-label={more} onClick={() => by(step)}><Plus size={24} aria-hidden="true" /></button>
      </span>
    </div>
  )
}

export function SetPanel({ we, ex, ei, si, unit, why, ramp, best, prTarget, prevNote, notices, onTick, onSwap, onTaken, dock }: {
  we: WorkoutExercise; ex?: Exercise; ei: number; si: number; unit: Unit
  why: string; ramp: string | null; best: string | null; prTarget: boolean; prevNote?: string | null
  notices: ReactNode
  onTick: (si: number) => void; onSwap: () => void
  /** Only for a machine or cable exercise. */
  onTaken?: () => void
  dock: (complete: ReactNode) => ReactNode
}) {
  const [panel, setPanel] = useState<'why' | 'rir' | 'more' | null>(null)
  const set = we.performed[si]
  const hold = !!ex?.hold
  const step = unit === 'lb' ? 5 : 2.5
  const unitLabel = ex?.equipment === 'Bodyweight' ? `+${unit}` : unit
  const plates = ex?.equipment === 'Barbell' && set.weight > 0 ? platesText(set.weight, unit) : null
  const toggle = (name: NonNullable<typeof panel>) => ({ type: 'button' as const, 'aria-expanded': panel === name, onClick: () => setPanel(p => (p === name ? null : name)) })

  return (
    <section className="ss-card ss-card-active" aria-label={we.name}>
      <div className="ss-stage" data-active-set="true">
      <div className="ss-hand">
        <Gauge we={we} ex={ex} at={si} unit={unit} onUndo={onTick} />
        <div className="ss-numbers">
          <h3>{we.name}</h3>
          <p className="ss-muscles">
            {ex && <span className="ss-muscle-names">{[ex.muscle, ...ex.secondary].join(', ')}</span>}
            {we.pair !== undefined && <span className="tag pair-tag">Superset</span>}
            {prTarget && <span className="tag ok">PR target</span>}
          </p>
          <div className="ss-acts">
            <button type="button" className="btn quiet" aria-label={`Swap ${we.name}`} onClick={onSwap}><ArrowLeftRight size={19} aria-hidden="true" />Swap</button>
            <button type="button" className="btn quiet" aria-label={`Skip ${we.name}`} onClick={() => actions.skipExercise(ei, true)}><SkipForward size={19} aria-hidden="true" />Skip</button>
          </div>
          <Lift label={`Set ${si + 1} weight`} value={displayWeight(set.weight, unit)} unit={unitLabel} step={step}
            less={`Minus ${step} ${unit}, set ${si + 1}`} more={`Plus ${step} ${unit}, set ${si + 1}`} onChange={n => actions.logSet(ei, si, { weight: toKg(n, unit) })} />
          <Lift label={`Set ${si + 1} ${hold ? 'seconds' : 'reps'}`} value={set.reps} unit={hold ? 'sec' : 'reps'} step={1} max={1000}
            less={`Minus 1 ${hold ? 'second' : 'rep'}, set ${si + 1}`} more={`Plus 1 ${hold ? 'second' : 'rep'}, set ${si + 1}`} onChange={n => actions.logSet(ei, si, { reps: Math.round(n) })} />
        </div>
      </div>
      {notices}
      <div className="ss-tools">
        <button className="btn quiet ss-hint" {...toggle('why')}>{ex?.equipment === 'Barbell' ? 'Plates' : 'Why'}</button>
        <button className="btn quiet" {...toggle('rir')}>{set.rir === undefined ? 'Reserve' : `Reserve ${set.rir === 4 ? '4+' : set.rir}`}</button>
        <button className="btn quiet ss-more" {...toggle('more')}>More</button>
        <button type="button" className="btn quiet" onClick={() => actions.addSet(ei)}>Add set</button>
      </div>
      {panel === 'why' && (
        <div className="ss-panel ss-why" ref={reveal}>
          {plates && <div className="set-plates"><PlateStack totalKg={set.weight} unit={unit} size="lg" /><span>{plates}</span></div>}
          {why && <p>{why}</p>}
          {ramp && <p>Warm up: {ramp}</p>}
          {best && <p>Best so far {best}</p>}
        </div>
      )}
      {panel === 'rir' && (
        <div className="ss-panel" ref={reveal}>
          <p aria-hidden="true">Reps left in the tank (optional)</p>
          <Seg label={`Set ${si + 1} reps in reserve`} value={set.rir ?? -1}
            onChange={v => actions.logSet(ei, si, { rir: v === set.rir ? undefined : v })}
            options={[0, 1, 2, 3, 4].map(n => ({ value: n, label: n === 4 ? '4+' : String(n) }))} />
        </div>
      )}
      {panel === 'more' && (
        <div className="ss-panel" ref={reveal}>
          <input type="text" className="note" maxLength={120} aria-label={`Note for ${we.name}`} placeholder={prevNote ? `Last time: ${prevNote}` : 'Note for next time (seat height, grip…)'} value={we.note ?? ''} onChange={e => actions.setNote(ei, e.target.value)} />
          <div className="ss-panel-row">
            {onTaken && <button type="button" className="btn" aria-label={`Machine taken: ${we.name}`} onClick={onTaken}><Dumbbell size={18} aria-hidden="true" />Machine taken</button>}
            {we.performed.length > 1 && <button type="button" className="btn quiet" onClick={() => actions.removeSet(ei, we.performed.length - 1)}>Remove last</button>}
          </div>
        </div>
      )}
      {dock(
        <button type="button" className="btn primary check set-go" aria-pressed="false" aria-label={`Complete set ${si + 1}`} onClick={() => onTick(si)}>Complete set {si + 1}</button>,
      )}
      </div>
    </section>
  )
}
