import { useMemo, useState } from 'react'
import { BY_ID } from '../data/exercises'
import type { AppState, Profile } from '../types'
import { doneSets, e1rmSeries, WEEKLY_TARGET, weekStreak, weeklyVolume } from '../lib/stats'
import { muscleStrength } from '../lib/strength'
import { weeklyReview } from '../lib/review'
import { displayWeight, fmtWeight, todayISO } from '../lib/units'

const MUSCLE_ORDER = ['Chest', 'Back', 'Shoulders', 'Side Delts', 'Rear Delts', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core']

export function Chart({ points, unit, label = 'Estimated one-rep max' }: { points: { date: string; v: number }[]; unit: Profile['unit']; label?: string }) {
  const W = 320, H = 140, pad = { l: 36, r: 10, t: 10, b: 22 }
  const ys = points.map(p => p.v); const min = Math.min(...ys), max = Math.max(...ys)
  const lo = Math.floor(min * 0.95), hi = Math.max(lo + 1, Math.ceil(max * 1.03))
  const x = (i: number) => pad.l + (points.length === 1 ? (W - pad.l - pad.r) / 2 : (i / (points.length - 1)) * (W - pad.l - pad.r))
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label} over ${points.length} sessions, from ${displayWeight(min, unit)} to ${displayWeight(max, unit)} ${unit}`}>
      {[lo, (lo + hi) / 2, hi].map(v => <g key={v}><line className="grid" x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} /><text x={pad.l - 6} y={y(v) + 4} textAnchor="end">{displayWeight(v, unit)}</text></g>)}
      <path className="line" d={d} />
      {points.map((p, i) => <circle key={p.date + i} className="dot" cx={x(i)} cy={y(p.v)} r={3.5} />)}
      <text x={pad.l} y={H - 4}>{points[0].date.slice(5)}</text><text x={W - pad.r} y={H - 4} textAnchor="end">{points[points.length - 1].date.slice(5)}</text>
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
    return [...ids.entries()].filter(([id]) => BY_ID[id]?.equipment !== 'Bodyweight' || e1rmSeries(state.history, id).some(p => p.e1rm > 0)).sort((a, b) => b[1] - a[1]).map(([id]) => id)
  }, [done, state.history])
  const [pick, setPick] = useState<string | null>(null)
  const selected = pick && trained.includes(pick) ? pick : trained[0]
  const series = selected ? e1rmSeries(state.history, selected).filter(p => p.e1rm > 0) : []
  const target = WEEKLY_TARGET[profile.experience]
  const streak = weekStreak(state.history, profile.daysPerWeek, today)
  const [open, setOpen] = useState<string | null>(null)
  const review = useMemo(() => weeklyReview(state.history, today), [state.history, today])
  const strength = useMemo(() => muscleStrength(state.history, profile), [state.history, profile])

  if (done.length === 0) {
    return (
      <div className="stack-lg">
        <div className="page-head"><h1>Progress</h1></div>
        <div className="panel empty"><h2>Your first session starts the chart</h2><p>After you save a workout you’ll see weekly sets per muscle, a strength line for each lift, and your streak here.</p></div>
      </div>
    )
  }
  return (
    <div className="stack-lg">
      <div className="page-head"><h1>Progress</h1><p className="muted">{done.length} workouts · {streak}-week streak (a week counts at {Math.max(1, profile.daysPerWeek - 1)}+ sessions)</p></div>

      <section className="panel pad stack-sm" aria-label="Weekly review">
        <h2>This week</h2>
        <p>{review.sessions} {review.sessions === 1 ? 'session' : 'sessions'} · {review.sets} sets · {review.prs} {review.prs === 1 ? 'personal record' : 'personal records'}</p>
        {review.highVolume && <p className="muted small">That’s a high-volume week, about {Math.round((review.sets / review.avgSets - 1) * 100)}% above your 4-week average. Sleep and food matter more than usual.</p>}
        {!review.highVolume && review.avgSets > 0 && <p className="muted small">Your 4-week average is {Math.round(review.avgSets)} sets a week.</p>}
      </section>

      <section className="panel pad stack-sm" aria-label="Weekly volume">
        <div><h2>Last 7 days</h2><p className="muted small">Hard sets per muscle. The marker is your weekly target ({target}); secondary muscles count half.</p></div>
        <div>
          {MUSCLE_ORDER.map(m => {
            const t = m === 'Core' ? 6 : target; const v = vol[m] ?? 0
            return (
              <div className="vol" key={m}>
                <span>{m}</span>
                <div className="bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (v / (t * 1.4)) * 100)}%` }} /><span className="mark" style={{ left: `${(t / (t * 1.4)) * 100}%` }} /></div>
                <span className="num muted" style={{ textAlign: 'right' }}>{Math.round(v * 2) / 2}</span>
              </div>
            )
          })}
        </div>
      </section>

      {strength.length > 0 && (
        <section className="panel pad stack-sm" aria-label="Strength by muscle">
          <div><h2>Strength by muscle</h2><p className="muted small">Your best lift per muscle against a typical intermediate lifter at your bodyweight.</p></div>
          <ul className="list">{strength.map(m => (
            <li key={m.muscle} className="row between" style={{ padding: 'var(--s2) 0' }}>
              <span><b>{m.muscle}</b><span className="muted small" style={{ display: 'block' }}>{m.lift}</span></span>
              <span className={`tag ${m.level === 'Building' ? '' : 'ok'}`}>{m.level}</span>
            </li>))}</ul>
        </section>
      )}

      {selected && (
        <section className="panel pad stack-sm" aria-label="Strength over time">
          <h2>Strength</h2>
          <select aria-label="Exercise" value={selected} onChange={e => setPick(e.target.value)}>
            {trained.map(id => <option key={id} value={id}>{BY_ID[id].name}</option>)}
          </select>
          {series.length >= 2
            ? <Chart points={series.map(s => ({ date: s.date, v: s.e1rm }))} unit={profile.unit} />
            : <p className="muted small">One more session of this lift and the line appears. Estimated 1RM so far: {series[0] ? fmtWeight(series[0].e1rm, profile.unit) : 'n/a'}.</p>}
          {series.length > 0 && <p className="muted small">Best top set: {fmtWeight(Math.max(...series.map(s => s.top)), profile.unit)} · estimated 1RM {fmtWeight(Math.max(...series.map(s => s.e1rm)), profile.unit)}</p>}
        </section>
      )}

      <section className="stack-sm" aria-label="History">
        <h2>History</h2>
        <ul className="panel list">
          {done.slice(0, 30).map(h => {
            const sets = h.exercises.reduce((n, e) => n + doneSets(e).length, 0)
            const isOpen = open === h.id
            return (
              <li key={h.id}>
                <button className="ex-row" style={{ gridTemplateColumns: '1fr auto' }} onClick={() => setOpen(isOpen ? null : h.id)} aria-expanded={isOpen}>
                  <span><span className="ex-name">{h.name}</span><span className="ex-meta" style={{ display: 'block' }}>{h.date} · {sets} sets{h.endedAt ? ` · ${Math.max(1, Math.round((h.endedAt - h.startedAt) / 60000))} min` : ''}</span></span>
                  {h.feedback && h.feedback !== 'about-right' && <span className="tag warn">{h.feedback === 'too-much' ? 'Too much' : 'Too little'}</span>}
                </button>
                {isOpen && (
                  <div className="ex-detail" style={{ padding: '0 var(--s4) var(--s3)' }}>
                    {h.exercises.filter(e => doneSets(e).length).map(e => (
                      <span key={e.exerciseId}><strong>{e.name}</strong> · {doneSets(e).map(s => `${s.weight > 0 ? displayWeight(s.weight, profile.unit) + '×' : ''}${s.reps}`).join(', ')}</span>
                    ))}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
