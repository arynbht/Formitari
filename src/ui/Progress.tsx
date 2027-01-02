import { useMemo, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import './progress.css'
import { Dock, EmptyState, MainButton, ScreenHeader, Seg, State } from './kit'
import { BodyFigure } from './BodyFigure'
import { MuscleMap, muscleLoad } from './MuscleMap'
import { Chart } from './Chart'
import { BY_ID } from '../data/exercises'
import type { AppState, Muscle, Profile, WorkoutRecord } from '../types'
import { doneSets, e1rmSeries, WEEKLY_TARGET, weeklyTarget, weekStreak, weeklyVolume } from '../lib/stats'
import { muscleStrength } from '../lib/strength'
import { extraTime } from '../lib/mobility'
import { weeklyReview } from '../lib/review'
import { bestSet, beats } from '../lib/pr'
import { spot, viewOf } from '../lib/figure'
import { displayWeight, fmtWeight, todayISO } from '../lib/units'
import { BeyondScale } from './BeyondScale'

const MUSCLE_ORDER: Muscle[] = ['Chest', 'Back', 'Traps', 'Shoulders', 'Side Delts', 'Rear Delts', 'Biceps', 'Triceps', 'Forearms', 'Quads', 'Hamstrings', 'Glutes', 'Adductors', 'Abductors', 'Calves', 'Core']
/** Each muscle's number stands on the side of the body that shows it, in the order the muscles run down it. */
const height = (m: Muscle) => spot(m, 'full')?.y ?? 0
const SIDES = (['front', 'back'] as const).map(view => ({ view, muscles: MUSCLE_ORDER.filter(m => viewOf(m) === view).sort((a, b) => height(a) - height(b)) }))

type View = 'week' | 'strength' | 'history'
const VIEWS: { value: View; label: string }[] = [{ value: 'week', label: 'Week' }, { value: 'strength', label: 'Strength' }, { value: 'history', label: 'History' }]

const dayNumber = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000 }
const shortDate = (iso: string, today: string) => {
  const diff = dayNumber(today) - dayNumber(iso)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  return new Date(dayNumber(iso) * 86400000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

const toToday = () => document.querySelector<HTMLButtonElement>('nav[aria-label="Main"] button')?.click()

function Week({ state, profile, today }: { state: AppState; profile: Profile; today: string }) {
  const vol = useMemo(() => weeklyVolume(state.history, today), [state.history, today])
  const review = useMemo(() => weeklyReview(state.history, today), [state.history, today])
  const target = WEEKLY_TARGET[profile.experience]
  const streak = weekStreak(state.history, profile.daysPerWeek, today)
  return (
    <div className="prog-view prog-week">
      <section className="prog-volume" aria-label="Weekly volume">
        <h2 className="prog-gone">Last 7 days</h2>
        <div className="prog-map">
          <div className="prog-body"><MuscleMap load={Object.fromEntries(MUSCLE_ORDER.map(m => [m, Math.min(1, (vol[m] ?? 0) / (weeklyTarget(m, profile.experience) || target))]))} /></div>
          {SIDES.map(side => (
            <ul key={side.view} className={`prog-side prog-${side.view}`} aria-label={`Sets per muscle, ${side.view}`}>
              {side.muscles.map(m => {
                // A muscle with no weekly target (traps, forearms, inner and outer hip) is extra work, never a miss.
                const t = weeklyTarget(m, profile.experience); const v = Math.round((vol[m] ?? 0) * 2) / 2
                const met = t > 0 && v >= t
                return (
                  <li className={`prog-vol${met ? ' met' : ''}`} key={m}>
                    <span className="prog-count"><span className="prog-val">{t ? `${v} / ${t}` : v}</span>{met && <Check size={14} aria-label="target met" />}</span>
                    <span className="prog-name"><span className="prog-muscle">{m}</span>{!t && <span className="prog-extra">extra</span>}</span>
                  </li>
                )
              })}
            </ul>
          ))}
        </div>
      </section>

      <section className="prog-review" aria-label="Weekly review">
        <h2 className="prog-gone">This week</h2>
        <div className="prog-nums">
          <div><span className="prog-num">{review.sessions}</span><span className="prog-label">{review.sessions === 1 ? 'session' : 'sessions'}</span></div>
          <div><span className="prog-num">{review.sets}</span><span className="prog-label">sets</span></div>
          <div><span className="prog-num">{review.prs}</span><span className="prog-label">{review.prs === 1 ? 'record' : 'records'}</span></div>
        </div>
        <p className="prog-note"><b>{streak}-week streak</b> (a week counts at {Math.max(1, profile.daysPerWeek - 1)}+ sessions)</p>
        {review.highVolume && <p className="prog-note">That’s a high-volume week, about {Math.round((review.sets / review.avgSets - 1) * 100)}% above your 4-week average. Sleep and food matter more than usual.</p>}
        {!review.highVolume && review.avgSets > 0 && <p className="prog-note">Your 4-week average is {Math.round(review.avgSets)} sets a week.</p>}
      </section>

      <p className="prog-note">Hard sets per muscle over the last 7 days against your weekly target. Secondary muscles count half.</p>

      {profile.split === 'special' && <BeyondScale state={state} profile={profile} />}
    </div>
  )
}

function Strength({ state, profile, today }: { state: AppState; profile: Profile; today: string }) {
  const trained = useMemo(() => {
    const ids = new Map<string, number>()
    for (const h of state.history) if (h.status === 'completed') for (const e of h.exercises) if (doneSets(e).length) ids.set(e.exerciseId, (ids.get(e.exerciseId) ?? 0) + 1)
    return [...ids.entries()].filter(([id]) => BY_ID[id] && (BY_ID[id].equipment !== 'Bodyweight' || e1rmSeries(state.history, id).some(p => p.e1rm > 0))).sort((a, b) => b[1] - a[1]).map(([id]) => id)
  }, [state.history])
  const [pick, setPick] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const selected = pick && trained.includes(pick) ? pick : trained[0]
  const series = selected ? e1rmSeries(state.history, selected).filter(p => p.e1rm > 0) : []
  const latest = series.at(-1)
  const strength = useMemo(() => muscleStrength(state.history, profile), [state.history, profile])

  return (
    <div className="prog-view">
      {selected ? (
        <section className="prog-strength" aria-label="Strength over time">
          <h2 className="prog-gone">Strength over time</h2>
          <div className="prog-lead">
            <select className="prog-select" aria-label="Exercise" value={selected} onChange={e => setPick(e.target.value)}>
              {trained.map(id => <option key={id} value={id}>{BY_ID[id].name}</option>)}
            </select>
            {latest && (
              <p className="prog-latest">
                <span className="prog-huge">{displayWeight(latest.e1rm, profile.unit)}</span>
                <span className="prog-label">{profile.unit} estimated 1RM · {shortDate(latest.date, today)}</span>
              </p>
            )}
            {series.length >= 2
              ? <Chart points={series.map(s => ({ date: s.date, v: s.e1rm }))} unit={profile.unit} />
              : <p className="prog-note">One more session of this lift and the line appears. Estimated 1RM so far: {latest ? fmtWeight(latest.e1rm, profile.unit) : 'n/a'}.</p>}
          </div>
          {series.length > 0 && <p className="prog-note prog-best">Best top set <b>{fmtWeight(Math.max(...series.map(s => s.top)), profile.unit)}</b> · estimated 1RM <b>{fmtWeight(Math.max(...series.map(s => s.e1rm)), profile.unit)}</b></p>}
        </section>
      ) : <State kind="empty" title="No strength line yet">Save a workout with a weighted lift and its line shows up here.</State>}

      {strength.length > 0 && (
        <section className="prog-levels" aria-label="Strength by muscle">
          <h2>Strength by muscle</h2>
          <p className="prog-note">Your best lift per muscle against a typical intermediate lifter at your bodyweight.</p>
          <ul className="prog-list">{(showAll ? strength : strength.slice(0, 4)).map(m => (
            <li key={m.muscle} className="prog-level">
              <span className="prog-text"><b>{m.muscle}</b><span className="prog-label">{m.lift}</span></span>
              <span className={`tag ${m.level === 'Building' ? '' : 'ok'}`}>{m.level}</span>
            </li>))}</ul>
          {strength.length > 4 && <button type="button" className="prog-more" aria-expanded={showAll} onClick={() => setShowAll(v => !v)}>{showAll ? 'Show fewer' : `Show all ${strength.length} muscles`}<ChevronDown size={16} aria-hidden="true" /></button>}
        </section>
      )}
    </div>
  )
}

/** What a session worked: a lift's done sets, or a circuit's stations. A stretch names no muscle. */
function worked(h: WorkoutRecord) {
  const items = h.kind === 'circuit'
    ? (h.circuit?.stations ?? []).flatMap(st => (BY_ID[st.exerciseId] ? [{ ...BY_ID[st.exerciseId], sets: 1 }] : []))
    : h.exercises.flatMap(e => (BY_ID[e.exerciseId] && doneSets(e).length ? [{ ...BY_ID[e.exerciseId], sets: doneSets(e).length }] : []))
  return { load: muscleLoad(items), names: [...new Set(items.map(i => i.muscle))] }
}

function History({ state, profile, today }: { state: AppState; profile: Profile; today: string }) {
  const done = state.history.filter(h => h.status === 'completed')
  const [open, setOpen] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const hasPr = (h: WorkoutRecord) => h.exercises.some(we => {
    if (!BY_ID[we.exerciseId]) return false
    const prev = bestSet(state.history, we.exerciseId, h.date)
    const top = doneSets(we).reduce<{ weight: number; reps: number } | null>((b, s) => (!b || s.weight > b.weight || (s.weight === b.weight && s.reps > b.reps) ? { weight: s.weight, reps: s.reps } : b), null)
    return !!(top && prev && beats(prev, top.weight, top.reps))
  })

  return (
    <section className="prog-view prog-history" aria-label="History">
      <ul className="prog-list">
        {done.slice(0, showAll ? 30 : 5).map(h => {
          const sets = h.exercises.reduce((n, e) => n + doneSets(e).length, 0)
          // A stretch session lists the stretches held instead of sets; a circuit, the stations worked.
          const held = h.kind === 'mobility' ? (h.extras ?? []).filter(x => x.done) : null
          const stations = h.kind === 'circuit' ? (h.extras ?? []).filter(x => x.done) : null
          const count = held ? `${held.length} ${held.length === 1 ? 'stretch' : 'stretches'}` : stations ? `${stations.length} of ${(h.extras ?? []).length} stations` : `${sets} sets`
          const isOpen = open === h.id
          const fb = h.feedback && h.feedback !== 'about-right' ? (h.feedback === 'too-much' ? 'Too much' : 'Too little') : null
          const { load, names } = worked(h)
          return (
            <li key={h.id}>
              <button type="button" className="prog-row" onClick={() => setOpen(isOpen ? null : h.id)} aria-expanded={isOpen}>
                <span className="prog-thumb" data-outline={names.length === 0 || undefined}><BodyFigure load={load} /></span>
                <span className="prog-text">
                  <span className="ex-name">{h.name}</span>
                  <span className="ex-meta">{shortDate(h.date, today)} · {count}{h.endedAt ? ` · ${Math.max(1, Math.round((h.endedAt - h.startedAt) / 60000))} min` : ''}</span>
                  {names.length > 0 && <span className="prog-label">{names.join(', ')}</span>}
                </span>
                {(hasPr(h) || fb) && <span className="prog-tags">{hasPr(h) && <span className="tag ok">PR</span>}{fb && <span className="tag warn">{fb}</span>}</span>}
              </button>
              {isOpen && (
                <div className="m-open"><div><div className="ex-detail prog-detail">
                  {held?.map(x => <span key={x.id}><strong>{x.name}</strong> · {extraTime(x)}</span>)}
                  {stations && h.circuit?.stations.map((st, k, all) => {
                    // the extras run round by round, so station k is every item at k, k + n, k + 2n, ...
                    const rounds = (h.extras ?? []).filter((x, j) => x.done && j % all.length === k).length
                    return rounds > 0 && <span key={st.exerciseId}><strong>{st.name}</strong> · {rounds} of {h.circuit!.rounds} rounds{st.weight > 0 ? ` at ${fmtWeight(st.weight, profile.unit)}` : ''}</span>
                  })}
                  {h.exercises.filter(e => doneSets(e).length).map(e => (
                    <span key={e.exerciseId}><strong>{e.name}</strong> · {doneSets(e).map(s => `${s.weight > 0 ? displayWeight(s.weight, profile.unit) + '×' : ''}${s.reps}`).join(', ')}</span>
                  ))}
                </div></div></div>
              )}
            </li>
          )
        })}
      </ul>
      {Math.min(done.length, 30) > 5 && <button type="button" className="prog-more" aria-expanded={showAll} onClick={() => setShowAll(v => !v)}>{showAll ? 'Show fewer' : `Show ${Math.min(done.length, 30) - 5} more`}<ChevronDown size={16} aria-hidden="true" /></button>}
    </section>
  )
}

export function Progress({ state, profile }: { state: AppState; profile: Profile }) {
  const today = todayISO()
  const [view, setView] = useState<View>('week')

  if (!state.history.some(h => h.status === 'completed')) {
    return (
      <div className="prog prog-first">
        <ScreenHeader title="Progress" />
        <EmptyState title="Log your first workout to see your numbers here">Weekly sets per muscle, a strength line for each lift and your streak show up after you save a workout.</EmptyState>
        <Dock><MainButton onClick={toToday}>Go to Today</MainButton></Dock>
      </div>
    )
  }
  const Panel = view === 'week' ? Week : view === 'strength' ? Strength : History
  return (
    <div className="prog">
      <ScreenHeader title="Progress" sub={<div className="prog-words"><Seg label="Progress view" value={view} options={VIEWS} onChange={setView} /></div>} />
      <Panel state={state} profile={profile} today={today} />
    </div>
  )
}
