import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Check, Minus, Plus } from 'lucide-react'
import type { Exercise, Unit, WorkoutExercise } from '../../types'
import { actions } from '../../lib/store'
import { closeUp } from '../../lib/figure'
import { displayWeight, toKg } from '../../lib/units'
import { BodyFigure } from '../BodyFigure'
import { NumField } from '../kit'

/** Padding that moves a label off centre, only as far as the row has room beside it: none with large text. */
const nudge = (px: number) => `min(${Math.max(0, px)}px, max(0px, 100% - 6.5em))`

/** The muscle in hand, filling a band per set done. The sets are written on it, and undone there. */
function Gauge({ we, ex, at, unit, onUndo }: { we: WorkoutExercise; ex?: Exercise; at: number; unit: Unit; onUndo: (si: number) => void }) {
  const list = useRef<HTMLOListElement>(null)
  const sets = we.performed.length
  const done = we.performed.filter(s => s.done).length
  const near = ex && closeUp(ex.muscle, sets)
  // An exercise the library no longer has keeps its sets, in a plain column.
  const rows = near?.rows ?? Array.from({ length: Math.min(sets, 5) }, (_, i) => ({ top: 340 - i * 48, height: 48, x: 0 }))
  const shown = rows.length
  const scrolls = sets > shown
  const band = rows[0].height
  const span = { top: rows[shown - 1].top, height: band * shown }
  // With more sets than the muscle has room for, the list scrolls and the filling is that of the sets in view.
  const [first, setFirst] = useState(0)
  // The list runs from the bottom up, so scrolling towards later sets is negative.
  useEffect(() => { if (list.current) list.current.scrollTop = -Math.max(0, Math.min(sets - shown, at - 1)) * band }, [at, sets, shown, band])
  const risen = Math.max(0, Math.min(shown, done - (scrolls ? first : 0)))
  return (
    <div className="ss-gauge" style={{ '--x': `${near?.x ?? 64}px` } as CSSProperties}>
      {ex && near && (
        <div className="ss-limb">
          <BodyFigure fill={{ muscle: ex.muscle, sets: shown, done: risen, box: near.box, level: near.levels[risen], fade: near.fade }} />
        </div>
      )}
      <ol ref={list} className="ss-bands ss-later" style={span} aria-label="Sets, from the bottom up" tabIndex={scrolls ? 0 : undefined} onScroll={e => setFirst(Math.round(-e.currentTarget.scrollTop / band))}>
        {we.performed.map((s, si) => {
          const load = `${s.weight > 0 ? `${displayWeight(s.weight, unit)} × ` : ''}${s.reps}${ex?.hold ? ' s' : ''}`
          const lit = si < done ? 'ss-on-lit' : undefined
          const x = rows[Math.max(0, Math.min(shown - 1, si - (scrolls ? first : 0)))].x
          const reserve = s.done && s.rir !== undefined ? `ss-rir-${si}` : undefined
          return (
            <li key={si} aria-current={si === at ? 'step' : undefined} style={{ height: band, paddingLeft: nudge(2 * x), paddingRight: nudge(-2 * x) }}>
              {s.done
                ? <button type="button" className="ss-set-done" aria-pressed="true" aria-label={`Undo set ${si + 1}`} aria-describedby={reserve} onClick={() => onUndo(si)}>
                    <span className={lit}><Check size={13} strokeWidth={3} aria-hidden="true" className="ss-done-ic" />{load}</span>
                  </button>
                : <span className={lit}>Set {si + 1}<span className="ss-sr">, {load}</span></span>}
              {reserve && <span id={reserve} className="ss-sr">{s.rir === 4 ? '4 or more' : s.rir} reps in reserve</span>}
            </li>
          )
        })}
      </ol>
      {scrolls && <p className="ss-count-sets" style={{ top: near ? near.top + near.height : span.top + span.height }}>{sets} sets</p>}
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
        <button type="button" className="icon-btn" aria-label={less} onClick={() => by(-step)}><Minus size={22} aria-hidden="true" /></button>
        <button type="button" className="icon-btn" aria-label={more} onClick={() => by(step)}><Plus size={22} aria-hidden="true" /></button>
      </span>
    </div>
  )
}

export function SetPanel({ we, ex, ei, si, unit, onTick, onHowTo, onSwap, onMore, dock }: {
  we: WorkoutExercise; ex?: Exercise; ei: number; si: number; unit: Unit
  onTick: (si: number) => void; onSwap: () => void; onMore: () => void
  /** Not for an exercise the app no longer knows. */
  onHowTo?: () => void
  dock: (complete: ReactNode) => ReactNode
}) {
  const set = we.performed[si]
  const hold = !!ex?.hold
  const step = unit === 'lb' ? 5 : 2.5
  const unitLabel = ex?.equipment === 'Bodyweight' ? `+${unit}` : unit

  return (
    <section className="ss-card ss-card-active" aria-label={we.name}>
      <div className="ss-stage" data-active-set="true">
        <Gauge we={we} ex={ex} at={si} unit={unit} onUndo={onTick} />
        <div className="ss-numbers">
          <h3 data-long={we.name.length > 28 || undefined}>{we.name}</h3>
          <div className="ss-acts">
            {onHowTo && <button type="button" className="btn quiet" aria-label={`How to do ${we.name}`} aria-haspopup="dialog" onClick={onHowTo}>How to</button>}
            <button type="button" className="btn quiet" aria-label={`Swap ${we.name}`} onClick={onSwap}>Swap</button>
            <button type="button" className="btn quiet" aria-label={`Skip ${we.name}`} onClick={() => actions.skipExercise(ei, true)}>Skip</button>
            <button type="button" className="btn quiet ss-more" aria-haspopup="dialog" onClick={onMore}>More</button>
          </div>
          <Lift label={`Set ${si + 1} weight`} value={displayWeight(set.weight, unit)} unit={unitLabel} step={step}
            less={`Minus ${step} ${unit}, set ${si + 1}`} more={`Plus ${step} ${unit}, set ${si + 1}`} onChange={n => actions.logSet(ei, si, { weight: toKg(n, unit) })} />
          <Lift label={`Set ${si + 1} ${hold ? 'seconds' : 'reps'}`} value={set.reps} unit={hold ? 'sec' : 'reps'} step={1} max={1000}
            less={`Minus 1 ${hold ? 'second' : 'rep'}, set ${si + 1}`} more={`Plus 1 ${hold ? 'second' : 'rep'}, set ${si + 1}`} onChange={n => actions.logSet(ei, si, { reps: Math.round(n) })} />
        </div>
        {dock(
          <button type="button" className="btn primary check set-go" aria-pressed="false" aria-label={`Complete set ${si + 1}`} onClick={() => onTick(si)}>Complete set {si + 1}</button>,
        )}
      </div>
    </section>
  )
}
