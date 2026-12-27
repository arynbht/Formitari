import { useMemo, useState } from 'react'
import { Check, PersonStanding } from 'lucide-react'
import { EXERCISES } from '../../data/exercises'
import { emphasisFor } from '../../lib/emphasis'
import { generateWorkout } from '../../lib/generator'
import { DOW, type WeekCell } from '../../lib/schedule'
import type { AppState, Muscle, Profile, WorkoutExercise } from '../../types'
import { BodyFigure } from '../BodyFigure'

const STATE_WORD = { done: 'done', today: 'today', missed: 'missed', upcoming: 'upcoming', rest: 'rest day' } as const
/** Seven columns leave no room for the long day names. */
const short = (name: string) => name.replace('Full Body', 'Full').replace('Foundation', 'Base')
/** How a day reads, in its label and beside its lifts. A stretch session or a circuit adds to a day without filling it. */
const circuitWord = (c: WeekCell) => (c.circuit ? (c.name || c.stretched ? ', plus a circuit' : ', circuit done') : '')
const stretchWord = (c: WeekCell) => (c.stretched ? (c.name ? ', plus a stretch' : ', stretched') : '') + circuitWord(c)
const dayLabel = (c: WeekCell) => c.name
  ? `${c.name}, ${STATE_WORD[c.state]}${stretchWord(c)}`
  : c.stretch ? `stretch day${c.stretched ? ', done' : ''}${circuitWord(c)}`
  : `${c.state === 'rest' ? 'rest day' : STATE_WORD[c.state]}${stretchWord(c)}`

type Lift = { name: string; muscle?: Muscle; secondary: Muscle[]; sets: number; reps?: number }

const lift = (x: WorkoutExercise, sets: number): Lift => {
  const known = EXERCISES.find(e => e.id === x.exerciseId)
  return { name: x.name, muscle: known?.muscle, secondary: known?.secondary ?? [], sets, reps: x.planned[0]?.reps }
}

/** A done day's lifts are what was logged; a day still to come is what WorkStep would build for it now. */
function weekLifts(state: AppState, profile: Profile, week: WeekCell[], today: string): Lift[][] {
  const choice = state.todayMinutes?.date === today ? state.todayMinutes : undefined
  let ahead = 0
  return week.map(c => {
    if (c.state === 'done') {
      const record = state.history.find(h => h.date === c.date && h.status === 'completed' && h.name === c.name)
      return (record?.exercises ?? []).map(x => lift(x, x.performed.filter(s => s.done).length)).filter(l => l.sets > 0)
    }
    if (c.state !== 'today' && c.state !== 'upcoming') return []
    const seq = state.cursor + ahead++
    const open = c.date === today && state.current && (state.current.kind ?? 'lift') === 'lift' ? state.current.exercises : undefined
    const todays = c.date === today && choice
      ? { minutes: choice.minutes, setup: choice.setup === 'dumbbells' && !profile.equipment.includes('Dumbbell') ? 'home' as const : choice.setup, emphasis: emphasisFor(choice, today) }
      : {}
    const exercises = open ?? generateWorkout({ profile, history: state.history, seq, today: c.date, weightPlan: state.weightPlan, ...todays }).exercises
    return exercises.map(x => lift(x, x.planned.length))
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
  const cell = week[at], lifts = days[at], worked = muscles(lifts)
  const next = week.find(c => c.state === 'today' || c.state === 'upcoming')?.date
  const sets = setsBy(days.flat())

  return (
    <section className="plan-week-view" aria-label="This week">
      <h2 className="plan-gone">This week</h2>
      <div className="plan-week">
        {week.map((c, i) => {
          const { works, helps } = muscles(days[i])
          const stretchDay = c.stretch && !c.name
          const mark = c.state === 'done' ? 'Done' : c.state === 'missed' ? 'Missed' : c.date === next ? 'Next' : ''
          return (
            <button key={c.date} type="button" className="plan-day" data-state={c.state} data-today={c.date === today}
              data-stretch={stretchDay ? (c.stretched ? 'done' : 'planned') : undefined}
              aria-pressed={i === at} aria-label={`${DOW[c.dow]}: ${dayLabel(c)}`} onClick={() => setPicked(c.date)}>
              <BodyFigure load={loadOf(works, helps)} />
              <span className="plan-dow">{DOW[c.dow]}</span>
              <span className="plan-name">{c.name ? short(c.name) : stretchDay ? 'Stretch' : c.state === 'missed' ? '' : 'Rest'}</span>
              <span className="plan-mark">
                {c.state === 'done' && <Check size={12} aria-hidden="true" />}
                {mark}
                {(c.stretched || c.circuit) && c.state !== 'done' && <Check className="plan-extra" size={12} aria-hidden="true" />}
                {c.stretched && c.state === 'done' && <PersonStanding size={12} aria-hidden="true" />}
              </span>
            </button>
          )
        })}
      </div>

      <div className="plan-halves">
        <div className="plan-picked">
          <h3>{cell.name ?? (cell.stretch ? 'Stretch' : cell.state === 'missed' ? 'Missed' : 'Rest')}</h3>
          <p className="plan-selected">{DOW[cell.dow]}: {dayLabel(cell)}</p>
          {lifts.length > 0 && <>
            <p className="plan-works">Works {worked.works.join(', ')}{worked.helps.length > 0 && `. Helps ${worked.helps.join(', ')}`}</p>
            <ul className="plan-lifts">
              {lifts.map((l, i) => <li key={l.name + i}><span>{l.name}</span><span className="plan-dose">{l.sets} × {l.reps}</span></li>)}
            </ul>
          </>}
        </div>
        {sets.length > 0 && (
          <div className="plan-sets">
            <h3>Sets this week</h3>
            <BodyFigure load={loadOf(sets.filter(([, n]) => n >= 10).map(([m]) => m), sets.filter(([, n]) => n < 10).map(([m]) => m))} crop="full" />
            <dl>{sets.map(([m, n]) => <div key={m}><dt>{m}</dt><dd>{n}</dd></div>)}</dl>
          </div>
        )}
      </div>
      {week.some(c => c.stretch) && <p className="plan-key"><PersonStanding size={14} aria-hidden="true" /> Stretch day. Pick them in Settings, under Schedule.</p>}
    </section>
  )
}
