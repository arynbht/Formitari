import { useState } from 'react'
import { Trophy } from 'lucide-react'
import type { Unit, WorkoutExercise, WorkoutRecord } from '../../types'
import { BY_ID } from '../../data/exercises'
import { beats, bestSet } from '../../lib/pr'
import { doneSets } from '../../lib/stats'
import { displayWeight, fmtWeight } from '../../lib/units'
import { MainButton, Notice, QuietButton, Seg, Sheet } from '../kit'
import { MuscleMap, muscleLoad } from '../MuscleMap'

const plural = (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`

/** The set that beats every one logged before, if one of today's does. */
function record(we: WorkoutExercise, history: WorkoutRecord[]) {
  const top = doneSets(we).reduce((a, b) => (beats(a, b.weight, b.reps) ? b : a))
  return beats(bestSet(history, we.exerciseId), top.weight, top.reps) ? top : null
}

/** The end of a workout: what was done, how it felt, and saving it or throwing it away. */
export function Finish({ cur, history, minutes, unit, feedback, onFeedback, onSave, onCancel }: {
  cur: WorkoutRecord; history: WorkoutRecord[]; minutes: number; unit: Unit
  feedback: NonNullable<WorkoutRecord['feedback']>
  onFeedback: (f: NonNullable<WorkoutRecord['feedback']>) => void
  /** With no set done this discards the workout and keeps its place in the plan. */
  onSave: () => void
  onCancel: () => void
}) {
  const [asking, setAsking] = useState(false)
  const lifted = cur.exercises.filter(we => doneSets(we).length > 0)
  const done = lifted.reduce((n, we) => n + doneSets(we).length, 0)
  const load = muscleLoad(lifted.flatMap(we => {
    const ex = BY_ID[we.exerciseId]
    return ex ? [{ muscle: ex.muscle, secondary: ex.secondary, sets: doneSets(we).length }] : []
  }))
  const muscles = Object.entries(load).sort(([, a], [, b]) => b - a).map(([m]) => m)

  return (
    <section id="wrap-up" className="ss-end" aria-label="Finish workout">
      <h2>Wrap up</h2>
      {done === 0
        ? <Notice tone="info"><span>No sets are marked done yet. Finishing now discards this workout and keeps your place in the plan.</span></Notice>
        : (
          <>
            <p className="ss-tally"><b>{done}</b> <span>{done === 1 ? 'set' : 'sets'} in {minutes} min</span></p>
            <p className="ss-ask">How did it feel?</p>
            <Seg label="How did it feel" value={feedback} onChange={onFeedback}
              options={[{ value: 'too-much', label: 'Too much' }, { value: 'about-right', label: 'About right' }, { value: 'too-little', label: 'Too little' }]} />
            <ul className="ss-did" aria-label="What you did">
              {lifted.map((we, i) => {
                const best = record(we, history)
                const hold = BY_ID[we.exerciseId]?.hold ? ' s' : ''
                const weighted = doneSets(we).some(s => s.weight > 0)
                return (
                  <li key={we.exerciseId + i}>
                    <b>{we.name}</b>
                    <span>{doneSets(we).map(s => `${s.weight > 0 ? `${displayWeight(s.weight, unit)} × ` : ''}${s.reps}${hold}`).join(', ')}{weighted ? ` ${unit}` : ''}</span>
                    {best && <span className="ss-record"><Trophy size={16} aria-hidden="true" />New record: {best.weight > 0 ? `${fmtWeight(best.weight, unit)} × ` : ''}{best.reps}{hold}</span>}
                  </li>
                )
              })}
            </ul>
            <div className="ss-worked">
              <MuscleMap load={load} />
              <p>Worked: {muscles.join(', ')}</p>
            </div>
          </>
        )}
      {done > 0 && <QuietButton onClick={() => setAsking(true)}>Cancel workout</QuietButton>}
      <div className="ss-dock">
        {done === 0
          ? <MainButton onClick={() => setAsking(true)}>Discard workout</MainButton>
          : <MainButton onClick={onSave}>Save workout</MainButton>}
      </div>
      <Sheet open={asking} onClose={() => setAsking(false)} title="Throw this workout away?">
        <p>{done === 0
          ? 'No sets are marked done, so nothing reaches History. Swaps, notes and ticks made today are lost. Your place in the plan stays.'
          : `You lose ${plural(done)} (${lifted.map(we => `${we.name}: ${doneSets(we).length}`).join(', ')}), with today’s notes and swaps. Nothing is added to History.`}</p>
        <div className="ss-btns ss-confirm">
          <button type="button" className="btn danger" onClick={done === 0 ? onSave : onCancel}>Yes, throw it away</button>
          <QuietButton onClick={() => setAsking(false)}>Keep going</QuietButton>
        </div>
      </Sheet>
    </section>
  )
}
