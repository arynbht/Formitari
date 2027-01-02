import { useMemo, useState } from 'react'
import { Check, PersonStanding } from 'lucide-react'
import { EXERCISES } from '../../data/exercises'
import { emphasisFor } from '../../lib/emphasis'
import { generateWorkout } from '../../lib/generator'
import { DOW, type WeekCell } from '../../lib/schedule'
import type { AppState, Muscle, Profile, WorkoutExercise } from '../../types'
import { BodyFigure } from '../BodyFigure'
import { SetsMap } from './SetsMap'

const STATE_WORD = { done: 'done', today: 'today', missed: 'missed', upcoming: 'upcoming', rest: 'rest day' } as const
/** Seven columns leave no room for the long day names. */
const short = (name: string) => name.replace('Full Body', 'Full').replace('Foundation', 'Base')
/** How a day reads, in its label and beside its lifts. A stretch session or a circuit adds to a day without filling it. */
const circuitWord = (c: WeekCell) => (c.circuit ? (c.name || c.stretched ? ', plus a circuit' : ', circuit done') : '')
const stretchWord = (c: WeekCell) => (c.stretched ? (c.name ? ', plus a stretch' : ', stretched') : '') + circuitWord(c)
const dayLabel = (c: WeekCell, next: boolean) => (c.name
  ? `${c.name}, ${STATE_WORD[c.state]}${stretchWord(c)}`
  : c.stretch ? `stretch day${c.stretched ? ', done' : ''}${circuitWord(c)}`
  : `${c.state === 'rest' ? 'rest day' : STATE_WORD[c.state]}${stretchWord(c)}`) + (next ? ', next' : '')

type Lift = { name: string; muscle?: Muscle; secondary: Muscle[]; sets: number; reps?: number }

const lift = (x: WorkoutExercise, sets: number): Lift => {
  const known = EXERCISES.find(e => e.id === x.exerciseId)
  return { name: x.name, muscle: known?.muscle, secondary: known?.secondary ?? [], sets, reps: x.planned[0]?.reps }
}

type Day = { lifts: Lift[]; minutes?: number }

/** A done day's lifts are what was logged; a day still to come is what Formitari would build for it now. */
function weekLifts(state: AppState, profile: Profile, week: WeekCell[], today: string): Day[] {
  const choice = state.todayMinutes?.date === today ? state.todayMinutes : undefined
  let ahead = 0
  return week.map(c => {
    if (c.state === 'done') {
      const record = state.history.find(h => h.date === c.date && h.status === 'completed' && h.name === c.name)
      const lifts = (record?.exercises ?? []).map(x => lift(x, x.performed.filter(s => s.done).length)).filter(l => l.sets > 0)
      return { lifts, minutes: record?.endedAt ? Math.max(1, Math.round((record.endedAt - record.startedAt) / 60000)) : record?.minutes }
    }
    if (c.state !== 'today' && c.state !== 'upcoming') return { lifts: [] }
    const seq = state.cursor + ahead++
    const open = c.date === today && state.current && (state.current.kind ?? 'lift') === 'lift' ? state.current : undefined
    const todays = c.date === today && choice
      ? { minutes: choice.minutes, setup: choice.setup === 'dumbbells' && !profile.equipment.includes('Dumbbell') ? 'home' as const : choice.setup, emphasis: emphasisFor(choice, today) }
      : {}
    const built = open ? undefined : generateWorkout({ profile, history: state.history, seq, today: c.date, weightPlan: state.weightPlan, ...todays })
    const lifts = (open ?? built!).exercises.map(x => lift(x, x.planned.length))
    return { lifts, minutes: open ? open.minutes : Math.round(built!.seconds / 60) }
  })
}

const muscles = (lifts: Lift[]) => {
  const works = [...new Set(lifts.flatMap(l => (l.muscle ? [l.muscle] : [])))]
  return { works, helps: [...new Set(lifts.flatMap(l => l.secondary))].filter(m => !works.includes(m)) }
}
const loadOf = (works: Muscle[], helps: Muscle[]): Partial<Record<Muscle, number>> =>
  Object.fromEntries([...helps.map(m => [m, 0.5]), ...works.map(m => [m, 1])])

/** Sets per muscle: a muscle the lift is for counts each set, one that helps counts half. */
function setsBy(lifts: Lift[]): [Muscle, number][] {
  const total = new Map<Muscle, number>()
  const add = (m: Muscle, n: number) => total.set(m, (total.get(m) ?? 0) + n)
  for (const l of lifts) {
    if (l.muscle) add(l.muscle, l.sets)
    for (const m of l.secondary) add(m, l.sets / 2)
  }
  return [...total].sort((a, b) => b[1] - a[1])
}

/** Seven bodies, each lit by its day, then the picked day's lifts beside the sets the week adds up to. */
export function Week({ state, profile, week, today }: { state: AppState; profile: Profile; week: WeekCell[]; today: string }) {
  const days = useMemo(() => weekLifts(state, profile, week, today), [state, profile, week, today])
  const [picked, setPicked] = useState(today)
  const at = Math.max(0, week.findIndex(c => c.date === picked))
  const cell = week[at], { lifts, minutes } = days[at], worked = muscles(lifts)
  const next = week.find(c => c.state === 'today' || c.state === 'upcoming')?.date
  const sets = setsBy(days.flatMap(d => d.lifts))

  return (
    <section className="plan-week-view" aria-label="This week">
      <h2 className="plan-gone">This week</h2>
      <div className="plan-week">
        {week.map((c, i) => {
          const { works, helps } = muscles(days[i].lifts)
          const stretchDay = c.stretch && !c.name
          const done = c.state === 'done'
          return (
            <button key={c.date} type="button" className="plan-day" data-state={c.state} aria-current={c.date === today ? 'date' : undefined}
              data-stretch={stretchDay ? (c.stretched ? 'done' : 'planned') : undefined}
              aria-pressed={i === at} aria-label={`${DOW[c.dow]}: ${dayLabel(c, c.date === next)}`} onClick={() => setPicked(c.date)}>
              <BodyFigure load={loadOf(works, helps)} />
              <span className="plan-dow">
                {DOW[c.dow]}
                {(done || c.stretched || c.circuit) && <Check size={12} aria-hidden="true" />}
                {done && c.stretched && <PersonStanding size={12} aria-hidden="true" />}
              </span>
              <span className="plan-name">{c.state === 'missed' ? 'Missed' : c.name ? short(c.name) : stretchDay ? 'Stretch' : 'Rest'}</span>
            </button>
          )
        })}
      </div>

      <div className="plan-halves">
        <div className="plan-picked">
          <h3>{cell.name ?? (cell.stretch ? 'Stretch' : cell.state === 'missed' ? 'Missed' : 'Rest')}</h3>
          {minutes !== undefined && <p className="plan-mins">{minutes} min</p>}
          {cell.state === 'rest' && !cell.stretch && <p className="plan-mins">Nothing planned</p>}
          {lifts.length > 0 && (
            <ul className="plan-lifts">
              {lifts.map((l, i) => <li key={l.name + i}><span>{l.name}</span><span className="plan-dose">{l.sets} × {l.reps}</span></li>)}
            </ul>
          )}
        </div>
        {sets.length > 0 && <SetsMap sets={sets} />}
      </div>
      <div className="plan-told">
        {lifts.length > 0 && <p className="plan-works">Works {worked.works.join(', ')}{worked.helps.length > 0 && `. Helps ${worked.helps.join(', ')}`}</p>}
        <p className="plan-selected">{DOW[cell.dow]}: {dayLabel(cell, cell.date === next)}</p>
        {cell.stretch && !cell.name && <p className="plan-key"><PersonStanding size={14} aria-hidden="true" /> Stretch day. Pick them in Settings, under Schedule.</p>}
      </div>
    </section>
  )
}
