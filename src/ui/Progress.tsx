import { useMemo, useState } from 'react'
import { ChevronDown, LineChart } from 'lucide-react'
import './progress.css'
import { EmptyState } from './kit'
import { MuscleMap } from './MuscleMap'
import { BY_ID } from '../data/exercises'
import type { AppState, Muscle, Profile } from '../types'
import { doneSets, e1rmSeries, WEEKLY_TARGET, weeklyTarget, weekStreak, weeklyVolume } from '../lib/stats'
import { muscleStrength } from '../lib/strength'
import { extraTime } from '../lib/mobility'
import { weeklyReview } from '../lib/review'
import { bestSet, beats } from '../lib/pr'
import { displayWeight, fmtWeight, todayISO } from '../lib/units'
import { BeyondScale } from './BeyondScale'

const MUSCLE_ORDER: Muscle[] = ['Chest', 'Back', 'Traps', 'Shoulders', 'Side Delts', 'Rear Delts', 'Biceps', 'Triceps', 'Forearms', 'Quads', 'Hamstrings', 'Glutes', 'Adductors', 'Abductors', 'Calves', 'Core']

const dayNumber = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000 }
const shortDate = (iso: string, today: string) => {
  const diff = dayNumber(today) - dayNumber(iso)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  return new Date(dayNumber(iso) * 86400000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

export function Chart({ points, unit, label = 'Estimated one-rep max' }: { points: { date: string; v: number }[]; unit: Profile['unit']; label?: string }) {
  const W = 320, H = 140, pad = { l: 36, r: 10, t: 22, b: 22 }
  const ys = points.map(p => p.v); const min = Math.min(...ys), max = Math.max(...ys)
  const lo = Math.floor(min * 0.95), hi = Math.max(lo + 1, Math.ceil(max * 1.03))
  const x = (i: number) => pad.l + (points.length === 1 ? (W - pad.l - pad.r) / 2 : (i / (points.length - 1)) * (W - pad.l - pad.r))
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')
  const last = points[points.length - 1]
  return (
    <svg className="chart prog-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label} over ${points.length} sessions, from ${displayWeight(min, unit)} to ${displayWeight(max, unit)} ${unit}`}>
      {[lo, (lo + hi) / 2, hi].map(v => <g key={v}><line className="grid" x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} /><text x={pad.l - 6} y={y(v) + 4} textAnchor="end">{displayWeight(v, unit)}</text></g>)}
      <path className="area" d={`${d} L${x(points.length - 1).toFixed(1)},${y(lo).toFixed(1)} L${x(0).toFixed(1)},${y(lo).toFixed(1)} Z`} />
      <path className="line" d={d} />
      {points.map((p, i) => <circle key={p.date + i} className="dot" cx={x(i)} cy={y(p.v)} r={3.5} />)}
      <text className="last" x={W - pad.r} y={y(last.v) - 9} textAnchor="end">{displayWeight(last.v, unit)} {unit}</text>
      <text x={pad.l} y={H - 4}>{points[0].date.slice(5)}</text><text x={W - pad.r} y={H - 4} textAnchor="end">{last.date.slice(5)}</text>
    </svg>
  )
}

export function Progress({ state, profile }: { state: AppState; profile: Profile }) {
  const today = todayISO()
  const vol = useMemo(() => weeklyVolume(state.history, today), [state.history, today])
  const done = state.history.filter(h => h.status === 'completed')
  const trained = useMemo(() => {
    const ids = new Map<string, number>()
    for (const h of done) for (const e of h.exercises) if (doneSets(e).length) ids.set(e.exerciseId, (ids.get(e.exerciseId) ?? 0) + 1)
    return [...ids.entries()].filter(([id]) => BY_ID[id] && (BY_ID[id].equipment !== 'Bodyweight' || e1rmSeries(state.history, id).some(p => p.e1rm > 0))).sort((a, b) => b[1] - a[1]).map(([id]) => id)
  }, [done, state.history])
  const [pick, setPick] = useState<string | null>(null)
  const selected = pick && trained.includes(pick) ? pick : trained[0]
  const series = selected ? e1rmSeries(state.history, selected).filter(p => p.e1rm > 0) : []
  const target = WEEKLY_TARGET[profile.experience]
  const streak = weekStreak(state.history, profile.daysPerWeek, today)
  const hasPr = (h: AppState['history'][number]) => h.exercises.some(we => {
    if (!BY_ID[we.exerciseId]) return false
    const prev = bestSet(state.history, we.exerciseId, h.date)
    const top = doneSets(we).reduce<{ weight: number; reps: number } | null>((b, s) => (!b || s.weight > b.weight || (s.weight === b.weight && s.reps > b.reps) ? { weight: s.weight, reps: s.reps } : b), null)
    return !!(top && prev && beats(prev, top.weight, top.reps))
  })
  const [open, setOpen] = useState<string | null>(null)
  // Long lists start short; each opens on request.
  const [showVol, setShowVol] = useState(false)
  const [showAllStrength, setShowAllStrength] = useState(false)
  const [showAllHistory, setShowAllHistory] = useState(false)
  const review = useMemo(() => weeklyReview(state.history, today), [state.history, today])
  const strength = useMemo(() => muscleStrength(state.history, profile), [state.history, profile])

  if (done.length === 0) {
    return (
      <div className="stack-lg">
        <div className="page-head"><h1>Progress</h1></div>
        <EmptyState icon={<LineChart size={24} />} title="Log your first workout to see your numbers here">Weekly sets per muscle, a strength line for each lift and your streak show up after you save a workout.</EmptyState>
      </div>
    )
  }
  return (
    <div className="stack-lg">
      <div className="page-head"><h1>Progress</h1></div>

      <div className="prog-cols">
        <div className="stack-lg">
          {profile.split === 'special' && <BeyondScale state={state} profile={profile} />}
          <section className="panel pad stack-sm" aria-label="Weekly review">
            <h2>This week</h2>
            <div className="prog-nums">
              <div><span className="prog-num num">{review.sessions}</span><span className="prog-label">{review.sessions === 1 ? 'session' : 'sessions'}</span></div>
              <div><span className="prog-num num">{review.sets}</span><span className="prog-label">sets</span></div>
              <div><span className="prog-num num">{review.prs}</span><span className="prog-label">{review.prs === 1 ? 'record' : 'records'}</span></div>
            </div>
            <p className="small prog-streak"><b>{streak}-week streak</b> <span className="muted">(a week counts at {Math.max(1, profile.daysPerWeek - 1)}+ sessions)</span></p>
            {review.highVolume && <p className="muted small">That’s a high-volume week, about {Math.round((review.sets / review.avgSets - 1) * 100)}% above your 4-week average. Sleep and food matter more than usual.</p>}
            {!review.highVolume && review.avgSets > 0 && <p className="muted small">Your 4-week average is {Math.round(review.avgSets)} sets a week.</p>}
          </section>

          <section className="panel pad stack-sm" aria-label="Weekly volume">
            <div><h2>Last 7 days</h2><p className="muted small">Hard sets per muscle against your weekly target. Secondary muscles count half.</p></div>
            <div className="prog-map"><MuscleMap load={Object.fromEntries(MUSCLE_ORDER.map(m => [m, Math.min(1, (vol[m] ?? 0) / (weeklyTarget(m, profile.experience) || target))]))} /></div>
            <button type="button" className="prog-more" aria-expanded={showVol} onClick={() => setShowVol(v => !v)}>{showVol ? 'Hide sets per muscle' : 'Sets per muscle'}<ChevronDown size={16} aria-hidden="true" /></button>
            {showVol && <div className="m-open"><div>
              {MUSCLE_ORDER.map(m => {
                // Muscles with no target (traps, forearms, inner and outer hip) show their sets without a mark.
                const t = weeklyTarget(m, profile.experience), scale = t || target; const v = Math.round((vol[m] ?? 0) * 2) / 2
                return (
                  <div className={`vol prog-vol${t && v >= t ? ' met' : ''}`} key={m}>
                    <span className="prog-muscle">{m}</span>
                    <div className="bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (v / (scale * 1.4)) * 100)}%` }} />{t > 0 && <span className="mark" style={{ left: `${(t / (t * 1.4)) * 100}%` }} />}</div>
                    <span className="num prog-val">{t ? `${v} / ${t}` : v}</span>
                  </div>
                )
              })}
            </div></div>}
          </section>

          {strength.length > 0 && (
            <section className="panel pad stack-sm" aria-label="Strength by muscle">
              <div><h2>Strength by muscle</h2><p className="muted small">Your best lift per muscle against a typical intermediate lifter at your bodyweight.</p></div>
              <ul className="list">{(showAllStrength ? strength : strength.slice(0, 4)).map(m => (
                <li key={m.muscle} className="row between" style={{ padding: 'var(--s2) 0' }}>
                  <span><b>{m.muscle}</b><span className="muted small" style={{ display: 'block' }}>{m.lift}</span></span>
                  <span className={`tag ${m.level === 'Building' ? '' : 'ok'}`}>{m.level}</span>
                </li>))}</ul>
              {strength.length > 4 && <button type="button" className="prog-more" aria-expanded={showAllStrength} onClick={() => setShowAllStrength(v => !v)}>{showAllStrength ? 'Show fewer' : `Show all ${strength.length} muscles`}<ChevronDown size={16} aria-hidden="true" /></button>}
            </section>
          )}
        </div>

        <div className="stack-lg">
          {selected && (
            <section className="panel pad stack-sm" aria-label="Strength over time">
              <h2>Strength</h2>
              <select className="prog-select" aria-label="Exercise" value={selected} onChange={e => setPick(e.target.value)}>
                {trained.map(id => <option key={id} value={id}>{BY_ID[id].name}</option>)}
              </select>
              {series.length >= 2
                ? <Chart points={series.map(s => ({ date: s.date, v: s.e1rm }))} unit={profile.unit} />
                : <p className="muted small">One more session of this lift and the line appears. Estimated 1RM so far: {series[0] ? fmtWeight(series[0].e1rm, profile.unit) : 'n/a'}.</p>}
              {series.length > 0 && <p className="small prog-best">Best top set <b>{fmtWeight(Math.max(...series.map(s => s.top)), profile.unit)}</b> · estimated 1RM <b>{fmtWeight(Math.max(...series.map(s => s.e1rm)), profile.unit)}</b></p>}
            </section>
          )}

          <section className="stack-sm" aria-label="History">
            <h2>History</h2>
            <ul className="panel list">
              {done.slice(0, showAllHistory ? 30 : 5).map(h => {
                const sets = h.exercises.reduce((n, e) => n + doneSets(e).length, 0)
                // A stretch session lists the stretches held instead of sets; a circuit, the stations worked.
                const held = h.kind === 'mobility' ? (h.extras ?? []).filter(x => x.done) : null
                const worked = h.kind === 'circuit' ? (h.extras ?? []).filter(x => x.done) : null
                const count = held ? `${held.length} ${held.length === 1 ? 'stretch' : 'stretches'}` : worked ? `${worked.length} of ${(h.extras ?? []).length} stations` : `${sets} sets`
                const isOpen = open === h.id
                const fb = h.feedback && h.feedback !== 'about-right' ? (h.feedback === 'too-much' ? 'Too much' : 'Too little') : null
                return (
                  <li key={h.id}>
                    <button className="ex-row prog-row" onClick={() => setOpen(isOpen ? null : h.id)} aria-expanded={isOpen}>
                      <span className="prog-row-text"><span className="ex-name">{h.name}</span><span className="ex-meta" style={{ display: 'block' }}>{shortDate(h.date, today)} · {count}{h.endedAt ? ` · ${Math.max(1, Math.round((h.endedAt - h.startedAt) / 60000))} min` : ''}</span></span>
                      {(hasPr(h) || fb) && <span className="prog-tags">{hasPr(h) && <span className="tag ok">PR</span>}{fb && <span className="tag warn">{fb}</span>}</span>}
                    </button>
                    {isOpen && (
                      <div className="m-open"><div><div className="ex-detail" style={{ padding: '0 var(--s4) var(--s3)' }}>
                        {held?.map(x => <span key={x.id}><strong>{x.name}</strong> · {extraTime(x)}</span>)}
                        {worked && h.circuit?.stations.map((st, k, all) => {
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
            {Math.min(done.length, 30) > 5 && <button type="button" className="prog-more" aria-expanded={showAllHistory} onClick={() => setShowAllHistory(v => !v)}>{showAllHistory ? 'Show fewer' : `Show ${Math.min(done.length, 30) - 5} more`}<ChevronDown size={16} aria-hidden="true" /></button>}
          </section>
        </div>
      </div>
    </div>
  )
}
