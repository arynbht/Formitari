import { useRef, useState } from 'react'
import { ChevronDown, Copy } from 'lucide-react'
import { BY_ID } from '../../data/exercises'
import { copyDay, dayInfo, setDay, weekSets } from '../../lib/custom'
import { DOW } from '../../lib/schedule'
import { actions } from '../../lib/store'
import { dow, todayISO } from '../../lib/units'
import type { CustomDay, CustomWeek as Week, Muscle, Profile } from '../../types'
import { BodyFigure } from '../BodyFigure'
import { Chip, MainButton, QuietButton, Sheet } from '../kit'
import { SetsMap } from '../plan/SetsMap'
import './custom.css'

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const REST: CustomDay = { kind: 'rest' }

type Workout = Extract<CustomDay, { kind: 'workout' }>

const dayName = (d: CustomDay) => (d.kind === 'workout' ? d.name : d.kind === 'stretch' ? 'Stretch' : 'Rest')
const count = (n: number) => `${n} ${n === 1 ? 'exercise' : 'exercises'}`
const save = (week: Week) => actions.patchProfile({ custom: week })

/** The user's own week: seven bodies, then the picked day beside the sets the week adds up to. */
export function CustomWeek({ week, profile }: { week: Week; profile: Profile }) {
  const today = dow(todayISO())
  const [at, setAt] = useState(today)
  const [sheet, setSheet] = useState<'day' | 'copy' | null>(null)
  const days = week.days.map(d => {
    const info = d.kind === 'workout' ? dayInfo(profile, d) : null
    const load: Partial<Record<Muscle, number>> = Object.fromEntries([
      ...(info?.helpers ?? []).map(m => [m, 0.5]), ...(info?.muscles ?? []).map(m => [m, 1]),
    ])
    return { info, load }
  })
  const day = week.days[at], { info } = days[at]
  const { sets, none } = weekSets(week)
  const rows = (Object.entries(sets) as [Muscle, number][]).sort((a, b) => b[1] - a[1])
  const close = () => setSheet(null)

  return (
    <section className="plan-week-view" aria-label="Your week">
      <h2 className="plan-gone">Your week</h2>
      <div className="plan-week">
        {week.days.map((d, i) => {
          const { info, load } = days[i]
          const said = [dayName(d), ...(info?.muscles.length ? [`${info.minutes} min`, info.muscles.join(', ')] : [])]
          return (
            <button key={DOW[i]} type="button" className="plan-day" aria-current={i === today ? 'date' : undefined}
              data-stretch={d.kind === 'stretch' ? 'planned' : undefined}
              aria-pressed={i === at} aria-label={`${DOW[i]}: ${said.join(', ')}`} onClick={() => setAt(i)}>
              <BodyFigure load={load} />
              <span className="plan-dow">{DOW[i]}</span>
              <span className="plan-name">{dayName(d)}</span>
            </button>
          )
        })}
      </div>

      <div className="plan-halves">
        <div className="plan-picked">
          <div className="cw-head">
            <h3>
              <button type="button" className="cw-name" aria-haspopup="dialog" aria-label={`${DAY_NAMES[at]}: ${dayName(day)}. Change`} onClick={() => setSheet('day')}>
                {dayName(day)}<ChevronDown size={20} aria-hidden="true" />
              </button>
            </h3>
            {day.kind !== 'rest' && (
              <button type="button" className="icon-btn cw-copy" aria-haspopup="dialog" aria-label={`Copy ${dayName(day)} to other days`} onClick={() => setSheet('copy')}>
                <Copy size={20} aria-hidden="true" />
              </button>
            )}
          </div>
          {day.kind === 'workout' && <p className="plan-mins">{info!.muscles.length ? `${info!.minutes} min` : 'No exercises yet'}</p>}
          {day.kind === 'workout' && day.exercises.length > 0 && (
            <ul className="plan-lifts">
              {day.exercises.map((x, i) => {
                const ex = BY_ID[x.exerciseId]
                // One added by a newer copy of the app is kept, though it can't be named here.
                return ex && <li key={x.exerciseId + i}><span>{ex.name}</span><span className="plan-dose">{x.sets} × {x.reps}{ex.hold && ' s'}</span></li>
              })}
            </ul>
          )}
        </div>
        {rows.length > 0 && <SetsMap sets={rows} />}
      </div>

      <div className="plan-told">
        {!!info?.muscles.length && <p className="plan-works">Works {info.muscles.join(', ')}{info.helpers.length > 0 && `. Helps ${info.helpers.join(', ')}`}</p>}
        {rows.length === 0
          ? <p className="cw-note">No sets for any muscle yet.</p>
          : none.length > 0 && <p className="cw-note">No sets this week for {none.join(', ')}.</p>}
      </div>

      <Sheet open={sheet === 'day'} onClose={close} title={DAY_NAMES[at]}>
        <DaySheet week={week} at={at} onDone={close} />
      </Sheet>
      <Sheet open={sheet === 'copy'} onClose={close} title={`Copy ${dayName(day)} to`}>
        <CopySheet week={week} from={at} onDone={close} />
      </Sheet>
    </section>
  )
}

/** What a day is, and its name. Anything that would throw exercises away asks first, and so does clearing. */
function DaySheet({ week, at, onDone }: { week: Week; at: number; onDone: () => void }) {
  const day = week.days[at]
  const [asking, setAsking] = useState<{ next: CustomDay; clear: boolean } | null>(null)
  // The other days' workouts, one of each: two days that hold the same are one choice.
  const others = [...new Map(week.days.flatMap(d => (d.kind === 'workout' && JSON.stringify(d) !== JSON.stringify(day) ? [[JSON.stringify(d), d] as const] : []))).values()]

  const apply = (next: CustomDay) => {
    save(setDay(week, at, next))
    setAsking(null)
    // A new workout stays open to be named.
    if (!(next.kind === 'workout' && next.exercises.length === 0)) onDone()
  }
  const choose = (next: CustomDay) => {
    if (next.kind !== 'workout' && next.kind === day.kind) return onDone()
    if (day.kind === 'workout' && day.exercises.length > 0) setAsking({ next, clear: false })
    else apply(next)
  }

  if (asking) {
    const lost = day.kind === 'workout' && day.exercises.length > 0 ? `${day.name} and its ${count(day.exercises.length)}` : dayName(day)
    return (
      <div className="plan-sheet">
        <p role="alert">{asking.clear ? 'Clear' : 'Change'} {DAY_NAMES[at]}? {lost} will be removed from it.</p>
        <button type="button" className="btn danger" onClick={() => apply(asking.next)}>{asking.clear ? 'Clear day' : 'Change day'}</button>
        <QuietButton onClick={() => setAsking(null)}>Keep it</QuietButton>
      </div>
    )
  }

  return (
    <div className="plan-sheet">
      <div className="plan-styles" role="group" aria-label="What this day is">
        <Chip on={day.kind === 'rest'} onClick={() => choose(REST)}>Rest</Chip>
        <Chip on={day.kind === 'stretch'} onClick={() => choose({ kind: 'stretch' })}>Stretch</Chip>
        <Chip on={false} onClick={() => choose({ kind: 'workout', name: 'Workout', exercises: [] })}>New workout</Chip>
        {others.map(d => <Chip key={JSON.stringify(d)} on={false} onClick={() => choose(structuredClone(d))}>{d.name}, {count(d.exercises.length)}</Chip>)}
      </div>
      {day.kind === 'workout' && <NameField day={day} onName={name => save(setDay(week, at, { ...day, name }))} />}
      {day.kind !== 'rest' && <QuietButton onClick={() => setAsking({ next: REST, clear: true })}>Clear day</QuietButton>}
    </div>
  )
}

/** Saved as it is typed. An emptied field puts back the name from before the edit, not the last letter deleted. */
function NameField({ day, onName }: { day: Workout; onName: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const before = useRef(day.name)
  return (
    <label className="field">
      Name
      <input type="text" maxLength={24} enterKeyHint="done" value={draft ?? day.name}
        onChange={e => {
          if (draft === null) before.current = day.name
          setDraft(e.target.value)
          const name = e.target.value.trim() || before.current
          if (name !== day.name) onName(name)
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />
    </label>
  )
}

function CopySheet({ week, from, onDone }: { week: Week; from: number; onDone: () => void }) {
  const [to, setTo] = useState<number[]>([])
  const replaced = to.filter(i => week.days[i].kind !== 'rest').sort()
  return (
    <div className="plan-sheet">
      <div className="plan-styles" role="group" aria-label="Days to copy to">
        {week.days.map((d, i) => i !== from && (
          <Chip key={DOW[i]} on={to.includes(i)} onClick={() => setTo(to.includes(i) ? to.filter(x => x !== i) : [...to, i])}>{DOW[i]}, {dayName(d)}</Chip>
        ))}
      </div>
      {replaced.length > 0 && <p role="status">Replaces {replaced.map(i => `${dayName(week.days[i])} on ${DAY_NAMES[i]}`).join(', ')}.</p>}
      <MainButton disabled={to.length === 0} onClick={() => { save(copyDay(week, from, to)); onDone() }}>Copy</MainButton>
    </div>
  )
}
