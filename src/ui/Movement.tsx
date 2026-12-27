import { Undo2 } from 'lucide-react'
import type { AppState } from '../types'
import { movementTarget, programSessions, weekMovement } from '../lib/foundation'
import { actions } from '../lib/store'
import { todayISO } from '../lib/units'
import './foundation.css'

const QUICK = [10, 20, 30]

/** The week's movement against a target that grows with the program. Log a walk in one tap. */
export function Movement({ state }: { state: AppState }) {
  const today = todayISO()
  const target = movementTarget(programSessions(state.history).length)
  const m = weekMovement(state, today)
  const last = (state.moves ?? []).find(x => x.date === today)
  return (
    <section className="fd-move td-move" aria-label="Movement this week">
      <div className="fd-move-head">
        <h2>Movement this week</h2>
        <span className="fd-move-num num"><b>{m.minutes}</b> / {target} min</span>
      </div>
      <div className="bar fd-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (m.minutes / target) * 100)}%` }} /></div>
      <p className="muted xs">{m.minutes >= target
        ? 'Target reached for the week. Anything more is a bonus.'
        : 'Walks, rides, swims: anything that gets you a little out of breath. Stretch sessions and cardio ticked off after workouts count too.'}</p>
      <div className="fd-move-add" role="group" aria-label="Log cardio">
        {QUICK.map(n => <button key={n} type="button" className="chip" aria-label={`+${n} min of walking or cardio`} onClick={() => actions.logMove(n)}>+{n} min</button>)}
        {last && <button type="button" className="chip fd-undo" aria-label={`Undo the ${last.minutes} min just logged`} onClick={() => actions.removeMove(last.id)}><Undo2 size={16} aria-hidden="true" /> Undo</button>}
      </div>
    </section>
  )
}
