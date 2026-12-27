import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, BookmarkPlus, ChevronDown, Copy, GripVertical, Plus, Trash2, TriangleAlert, Undo2 } from 'lucide-react'
import { BY_ID } from '../../data/exercises'
import { addExercise, copyDay, count, dayInfo, fromSaved, MAX_EXERCISES, MAX_SETS, setDay, weekSets } from '../../lib/custom'
import { DOW } from '../../lib/schedule'
import { actions } from '../../lib/store'
import { dow, todayISO } from '../../lib/units'
import type { CustomDay, CustomExercise, CustomWeek as Week, Exercise, Muscle, Profile, SavedDay } from '../../types'
import { BodyFigure } from '../BodyFigure'
import { Chip, Dock, MainButton, Notice, QuietButton, Sheet, Stepper } from '../kit'
import { Library } from '../plan/Library'
import { SetsMap } from '../plan/SetsMap'
import { SavedForm, SavedList } from './SavedDays'
import { useDrag } from './useDrag'
import './custom.css'

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const REST: CustomDay = { kind: 'rest' }
const MAX_REPS = 100
const MAX_SECONDS = 600

type Workout = Extract<CustomDay, { kind: 'workout' }>

const dayName = (d: CustomDay) => (d.kind === 'workout' ? d.name : d.kind === 'stretch' ? 'Stretch' : 'Rest')
/** The exercises this copy of the app can name, by place. One added by a newer copy is kept where it is, unseen. */
const named = (list: CustomExercise[]) => list.flatMap((x, i) => (BY_ID[x.exerciseId] ? [i] : []))
/** Moves a named exercise to another's place, counting named ones only. */
const reorder = (list: CustomExercise[], from: number, to: number) => {
  const places = named(list), order = [...places], next = [...list]
  order.splice(to, 0, ...order.splice(from, 1))
  order.forEach((was, i) => { next[places[i]] = list[was] })
  return next
}
const save = (week: Week) => actions.patchProfile({ custom: week })

/** The user's own week: seven bodies, then the picked day beside the sets the week adds up to. */
export function CustomWeek({ week, profile }: { week: Week; profile: Profile }) {
  const today = dow(todayISO())
  const [at, setAt] = useState(today)
  const [sheet, setSheet] = useState<'day' | 'copy' | 'add' | 'lift' | null>(null)
  // Kept after the sheet closes, so its title stays put while it slides away.
  const [lift, setLift] = useState({ i: 0, id: '' })
  // Offered back only while nothing else has changed the week since, so an undo can't bring back anything stale.
  const [removed, setRemoved] = useState<{ at: number; i: number; item: CustomExercise; stamp: number } | null>(null)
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
  const close = () => {
    // A typed number saves on blur, and Back would take its field away before it has one.
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
    setSheet(null)
  }
  // What adding to the picked day adds to: a rest or stretch day becomes a workout with its first exercise.
  const workout: Workout = day.kind === 'workout' ? day : { kind: 'workout', name: 'Workout', exercises: [] }
  const undo = removed && removed.at === at && removed.stamp === week.editedAt ? removed : null
  const setExercises = (exercises: CustomExercise[], now?: number) => save(setDay(week, at, { ...workout, exercises }, now))
  const shown = named(workout.exercises)
  const openLift = (i: number) => { setLift({ i, id: workout.exercises[i].exerciseId }); setSheet('lift') }
  // Said to a screen reader, which can't see a row land.
  const [landed, setLanded] = useState('')
  const drag = useDrag((from, to) => {
    if (!workout.exercises[shown[from]] || shown[to] === undefined) return
    setExercises(reorder(workout.exercises, from, to))
    setLanded(`${BY_ID[workout.exercises[shown[from]].exerciseId].name}, ${to + 1} of ${shown.length}`)
  })
  const remove = (i: number) => {
    const stamp = Date.now()
    setRemoved({ at, i, item: workout.exercises[i], stamp })
    setExercises(workout.exercises.filter((_, j) => j !== i), stamp)
    close()
  }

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
          {day.kind === 'workout' && day.exercises.length >= MAX_EXERCISES && <p className="cw-limit">{MAX_EXERCISES} exercises, the most a day holds.</p>}
          {shown.length > 0 && (
            <ul className="plan-lifts" ref={drag.list}>
              {shown.map((i, n) => {
                const x = workout.exercises[i], ex = BY_ID[x.exerciseId]
                const twin = shown.slice(0, n).filter(j => workout.exercises[j].exerciseId === ex.id).length
                return (
                  <li key={`${ex.id} ${twin}`} className="cw-row">
                    <button type="button" className="cw-grip" aria-haspopup="dialog" aria-label={`Move ${ex.name}`} {...drag.handle(n, () => openLift(i))}>
                      <GripVertical size={20} aria-hidden="true" />
                    </button>
                    <button type="button" className="cw-lift" aria-haspopup="dialog" onClick={() => openLift(i)}>
                      <span>{ex.name}</span>
                      <span className="plan-dose">{x.sets} × {x.reps}{ex.hold && ' s'}</span>
                      {info!.missing.some(m => m.exerciseId === ex.id) && <span className="cw-gear"><TriangleAlert size={14} aria-hidden="true" />Needs gear you don’t have</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="plan-gone" role="status">{landed}</p>
        </div>
        {rows.length > 0 && <SetsMap sets={rows} />}
      </div>

      <div className="plan-told">
        {!!info?.muscles.length && <p className="plan-works">Works {info.muscles.join(', ')}{info.helpers.length > 0 && `. Helps ${info.helpers.join(', ')}`}</p>}
        {rows.length === 0
          ? <p className="cw-note">No sets for any muscle yet.</p>
          : none.length > 0 && <p className="cw-note">No sets this week for {none.join(', ')}.</p>}
      </div>

      <div role="status">
        {undo && (
          <div className="cw-undo">
            <span>Removed {BY_ID[undo.item.exerciseId].name}.</span>
            <QuietButton onClick={() => { setExercises([...workout.exercises.slice(0, undo.i), undo.item, ...workout.exercises.slice(undo.i)]); setRemoved(null) }}>
              <Undo2 size={18} aria-hidden="true" />Undo
            </QuietButton>
          </div>
        )}
      </div>
      <Dock>
        <MainButton aria-label="Add exercise" aria-haspopup="dialog" onClick={() => setSheet('add')}><Plus size={22} aria-hidden="true" />Add</MainButton>
      </Dock>

      <Sheet open={sheet === 'add'} onClose={close} title="Add exercise">
        <AddSheet profile={profile} day={workout} dayName={DAY_NAMES[at]} onAdd={ex => save(setDay(week, at, addExercise(profile, workout, ex)))} />
      </Sheet>
      <Sheet open={sheet === 'lift'} onClose={close} title={BY_ID[lift.id]?.name ?? 'Exercise'}>
        {workout.exercises[lift.i]?.exerciseId === lift.id && (
          <LiftSheet profile={profile} day={workout} at={lift.i} swap={info?.missing.find(m => m.exerciseId === lift.id)?.swap}
            onChange={setExercises} onPlace={(i, id) => setLift({ i, id })} onRemove={() => remove(lift.i)} onDone={close} />
        )}
      </Sheet>
      <Sheet open={sheet === 'day'} onClose={close} title={DAY_NAMES[at]}>
        <DaySheet week={week} at={at} onDone={close} />
      </Sheet>
      <Sheet open={sheet === 'copy'} onClose={close} title={`Copy ${dayName(day)} to`}>
        <CopySheet week={week} from={at} onDone={close} />
      </Sheet>
    </section>
  )
}

/** The library, staying open so several can be added in a row. */
function AddSheet({ profile, day, dayName, onAdd }: { profile: Profile; day: Workout; dayName: string; onAdd: (ex: Exercise) => void }) {
  const [last, setLast] = useState<string | null>(null)
  const added = new Set(day.exercises.map(x => x.exerciseId))
  const full = day.exercises.length >= MAX_EXERCISES
  return (
    <div className="cw-add">
      <p className="cw-said" role="status">
        {full ? `${dayName} is full: ${MAX_EXERCISES} exercises is the most a day holds. Remove one to add another.`
          : last && `Added ${last}. ${count(day.exercises.length)} on ${dayName}.`}
      </p>
      <Library profile={profile} added={added} onPick={ex => {
        if (full || added.has(ex.id)) return
        onAdd(ex)
        setLast(ex.name)
      }} />
    </div>
  )
}

/** One exercise of the day: its sets and reps, its place, and a swap when the gear for it is missing. */
function LiftSheet({ profile, day, at, swap, onChange, onPlace, onRemove, onDone }: {
  profile: Profile; day: Workout; at: number
  /** undefined: the gear is there. null: it isn't, and nothing else fits. */
  swap: Exercise | null | undefined
  onChange: (exercises: CustomExercise[]) => void
  onPlace: (i: number, id: string) => void
  onRemove: () => void
  onDone: () => void
}) {
  const item = day.exercises[at]
  const hold = !!BY_ID[item.exerciseId].hold
  const set = (next: CustomExercise) => onChange(day.exercises.map((x, i) => (i === at ? next : x)))
  const shown = named(day.exercises)
  const place = shown.indexOf(at)
  const move = (to: number) => { onChange(reorder(day.exercises, place, to)); onPlace(shown[to], item.exerciseId) }
  const unit = hold ? 'seconds' : 'reps'
  const step = hold ? 5 : 1
  const max = hold ? MAX_SECONDS : MAX_REPS

  return (
    <div className="plan-sheet cw-edit">
      {swap !== undefined && (
        <Notice tone="warn">
          {swap ? (
            <>
              <span>You don’t have the gear for this. {swap.name} works the same muscle.</span>
              <span className="cw-pair">
                <QuietButton float onClick={() => {
                  // A hold counts seconds, so its number means nothing as reps, nor the other way round.
                  const reps = !!swap.hold === hold ? item.reps : addExercise(profile, { ...day, exercises: [] }, swap).exercises[0].reps
                  set({ exerciseId: swap.id, sets: item.sets, reps })
                  onPlace(at, swap.id)
                }}>Swap to {swap.name}</QuietButton>
                <QuietButton onClick={onDone}>Keep it</QuietButton>
              </span>
            </>
          ) : <span>You don’t have the gear for this, and no other exercise for this muscle fits yours. It stays unless you remove it.</span>}
        </Notice>
      )}
      <div>
        <Stepper label="Sets" unit="sets" value={item.sets} min={1} max={MAX_SETS} onChange={n => set({ ...item, sets: Math.round(n) })} />
        {item.sets >= MAX_SETS && <p className="cw-limit">{MAX_SETS} sets is the most.</p>}
        {item.sets <= 1 && <p className="cw-limit">1 set is the fewest.</p>}
      </div>
      <div>
        <Stepper label={hold ? 'Seconds' : 'Reps'} unit={unit} value={item.reps} min={step} max={max} step={step} onChange={n => set({ ...item, reps: Math.round(n) })} />
        {item.reps >= max && <p className="cw-limit">{max} {unit} is the most.</p>}
        {item.reps <= step && <p className="cw-limit">{hold ? '5 seconds' : '1 rep'} is the fewest.</p>}
      </div>
      <p className="cw-limit" role="status">Exercise {place + 1} of {shown.length}</p>
      <div className="cw-pair">
        <QuietButton float disabled={place === 0} onClick={() => move(place - 1)}><ArrowUp size={18} aria-hidden="true" />Move up</QuietButton>
        <QuietButton float disabled={place === shown.length - 1} onClick={() => move(place + 1)}><ArrowDown size={18} aria-hidden="true" />Move down</QuietButton>
      </div>
      <QuietButton onClick={onRemove}><Trash2 size={18} aria-hidden="true" />Remove from {day.name}</QuietButton>
    </div>
  )
}

/** What a day is, and its name. Anything that would throw exercises away asks first, and so does clearing. */
function DaySheet({ week, at, onDone }: { week: Week; at: number; onDone: () => void }) {
  const day = week.days[at]
  const [asking, setAsking] = useState<{ next: CustomDay; clear: boolean } | null>(null)
  // The day being saved under a name, or the saved one being changed.
  const [keeping, setKeeping] = useState<SavedDay | Workout | null>(null)
  const [said, setSaid] = useState('')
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

  const put = (s: SavedDay) => {
    const next = fromSaved(s)
    if (JSON.stringify(next) === JSON.stringify(day)) onDone()
    else choose(next)
  }

  const body = () => {
    if (asking) {
      const lost = day.kind === 'workout' && day.exercises.length > 0 ? `${day.name} and its ${count(day.exercises.length)}` : dayName(day)
      return (
        <>
          <p role="alert">{asking.clear ? 'Clear' : 'Change'} {DAY_NAMES[at]}? {lost} will be removed from it.</p>
          <button type="button" className="btn danger" onClick={() => apply(asking.next)}>{asking.clear ? 'Clear day' : 'Change day'}</button>
          <QuietButton onClick={() => setAsking(null)}>Keep it</QuietButton>
        </>
      )
    }
    if (keeping) return <SavedForm week={week} target={keeping} onDone={text => { setSaid(text); setKeeping(null) }} />
    return (
      <>
        <div className="plan-styles" role="group" aria-label="What this day is">
          <Chip on={day.kind === 'rest'} onClick={() => choose(REST)}>Rest</Chip>
          <Chip on={day.kind === 'stretch'} onClick={() => choose({ kind: 'stretch' })}>Stretch</Chip>
          <Chip on={false} onClick={() => choose({ kind: 'workout', name: 'Workout', exercises: [] })}>New workout</Chip>
          {others.map(d => <Chip key={JSON.stringify(d)} on={false} onClick={() => choose(structuredClone(d))}>{d.name}, {count(d.exercises.length)}</Chip>)}
        </div>
        {day.kind === 'workout' && <NameField day={day} onName={name => save(setDay(week, at, { ...day, name }))} />}
        {day.kind === 'workout' && day.exercises.length > 0 && (
          <QuietButton float onClick={() => setKeeping(day)}><BookmarkPlus size={18} aria-hidden="true" />Save this day</QuietButton>
        )}
        {!!week.saved?.length && <SavedList saved={week.saved} onPut={put} onEdit={setKeeping} />}
        {day.kind !== 'rest' && <QuietButton onClick={() => setAsking({ next: REST, clear: true })}>Clear day</QuietButton>}
      </>
    )
  }

  return (
    <div className="plan-sheet">
      <p className="plan-gone" role="status">{said}</p>
      {body()}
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
