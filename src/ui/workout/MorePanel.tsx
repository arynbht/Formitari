import { Dumbbell, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Exercise, Unit, WorkoutExercise } from '../../types'
import { actions } from '../../lib/store'
import { addRest } from '../../lib/rest'
import { Seg } from '../kit'
import { PlateStack, platesText } from '../plate'

/** Everything about an exercise that its first view leaves out. */
export function MorePanel({ we, ex, ei, si, unit, meta, ramp, best, aim, prevNote, resting, notices, onTaken }: {
  we: WorkoutExercise; ex?: Exercise; ei: number; si: number; unit: Unit
  meta: string; ramp: string | null; best: string | null
  /** The load and reps that would beat the best so far, when this exercise is set to. */
  aim: string | null
  prevNote?: string | null
  resting: boolean
  notices: ReactNode
  /** Only for a machine or cable exercise. */
  onTaken?: () => void
}) {
  const set = we.performed[si]
  const plates = ex?.equipment === 'Barbell' && set.weight > 0 ? platesText(set.weight, unit) : null
  return (
    <div className="ss-panel">
      <p>{meta}</p>
      {ex && <p>{[ex.muscle, ...ex.secondary].join(', ')}{we.pair !== undefined && <span className="tag pair-tag">Superset</span>}</p>}
      {notices}
      {aim && <p className="ss-aim">New best to aim for: {aim}</p>}
      <div className="ss-why">
        {plates && <div className="set-plates"><PlateStack totalKg={set.weight} unit={unit} size="lg" /><span>{plates}</span></div>}
        {we.why && <p>{we.why}</p>}
        {ramp && <p>Warm up: {ramp}</p>}
        {best && <p>Best so far {best}</p>}
      </div>
      <p aria-hidden="true">Reps left in the tank (optional)</p>
      <Seg label={`Set ${si + 1} reps in reserve`} value={set.rir ?? -1}
        onChange={v => actions.logSet(ei, si, { rir: v === set.rir ? undefined : v })}
        options={[0, 1, 2, 3, 4].map(n => ({ value: n, label: n === 4 ? '4+' : String(n) }))} />
      <input type="text" className="note" maxLength={120} aria-label={`Note for ${we.name}`} placeholder={prevNote ? `Last time: ${prevNote}` : 'Note for next time (seat height, grip…)'} value={we.note ?? ''} onChange={e => actions.setNote(ei, e.target.value)} />
      <div className="ss-panel-row">
        <button type="button" className="btn" onClick={() => actions.addSet(ei)}><Plus size={16} aria-hidden="true" />Add set</button>
        {we.performed.length > 1 && <button type="button" className="btn quiet" disabled={we.performed.every(s => s.done)} onClick={() => actions.removeSet(ei, we.performed.length - 1)}>Remove last</button>}
        {onTaken && <button type="button" className="btn" aria-label={`Machine taken: ${we.name}`} onClick={onTaken}><Dumbbell size={18} aria-hidden="true" />Machine taken</button>}
        {resting && <button type="button" className="btn quiet" onClick={() => addRest(30)}>+30s rest</button>}
      </div>
    </div>
  )
}
