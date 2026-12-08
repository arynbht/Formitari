import { useMemo, useState } from 'react'
import { Ban, ThumbsDown, ThumbsUp } from 'lucide-react'
import type { AppState, Muscle, Profile } from '../types'
import { EXERCISES } from '../data/exercises'
import { canPerform, capabilities } from '../lib/kit'
import { slotsFor } from '../lib/plan'
import { DOW, trainingDays, weekStrip } from '../lib/schedule'
import { actions } from '../lib/store'
import { todayISO } from '../lib/units'
import { Chip } from './kit'

const MUSCLES: Muscle[] = ['Chest', 'Back', 'Shoulders', 'Side Delts', 'Rear Delts', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core']

export function Plan({ state, profile }: { state: AppState; profile: Profile }) {
  const today = todayISO()
  const week = weekStrip(profile, state, today)
  const slots = slotsFor(profile)
  const [muscle, setMuscle] = useState<Muscle | 'All'>('All')
  const [q, setQ] = useState('')
  const [all, setAll] = useState(false)
  const caps = useMemo(() => capabilities(profile), [profile])
  const list = useMemo(() => EXERCISES.filter(e =>
    (muscle === 'All' || e.muscle === muscle) && e.name.toLowerCase().includes(q.trim().toLowerCase())), [muscle, q])
  const nextName = slots[state.cursor % slots.length].name
  const days = new Set(trainingDays(profile))

  return (
    <div className="stack-lg">
      <div className="page-head"><h1>Plan</h1><p className="muted">{profile.daysPerWeek} days a week. Next up: {nextName}.</p></div>

      <section className="stack-sm" aria-label="This week">
        <h2>This week</h2>
        <div className="week">
          {week.map(c => (
            <div key={c.date} className="day" data-state={c.state} aria-label={`${DOW[c.dow]}: ${c.name ?? 'rest'} (${c.state})`}>
              <span className="d">{DOW[c.dow]}</span>
              <span className="n">{c.name ?? (c.state === 'rest' ? 'Rest' : '')}</span>
              {c.state === 'done' && <span className="tag ok">Done</span>}
              {c.state === 'today' && <span className="tag">Today</span>}
              {c.state === 'missed' && <span className="tag">Missed</span>}
            </div>
          ))}
        </div>
        <details className="small">
          <summary className="muted" style={{ cursor: 'pointer', minHeight: 32, display: 'flex', alignItems: 'center' }}>Choose training weekdays</summary>
          <div className="row wrap" style={{ marginTop: 'var(--s2)' }}>
            {DOW.map((d, i) => (
              <Chip key={d} on={days.has(i)} onClick={() => {
                const next = new Set(days); if (next.has(i)) next.delete(i); else next.add(i)
                actions.patchProfile({ weekdays: [...next].sort() })
              }}>{d}</Chip>
            ))}
          </div>
          {days.size !== profile.daysPerWeek && <p className="muted xs" style={{ marginTop: 'var(--s2)' }}>Pick exactly {profile.daysPerWeek} days; until then the default spread is used.</p>}
        </details>
      </section>

      <section className="stack-sm" aria-label="Your split">
        <h2>Your split</h2>
        <ol className="panel list" style={{ paddingLeft: 0 }}>
          {slots.map((s, i) => (
            <li key={s.name} className="row between" style={{ padding: 'var(--s3) var(--s4)' }}>
              <span><b>{s.name}</b><span className="muted small" style={{ display: 'block' }}>{s.focus.slice(0, 4).join(' · ')}</span></span>
              {i === state.cursor % slots.length && <span className="tag">Next</span>}
            </li>
          ))}
        </ol>
        <p className="muted xs">Dates never skip you ahead: the plan moves on when you finish or skip a day.</p>
      </section>

      <section className="stack-sm" aria-label="Exercise library">
        <h2>Exercise library</h2>
        <p className="muted small">Tell the generator what you like. “More” makes an exercise a first pick; “Less” and “Never” keep it out of your days.</p>
        <input type="search" placeholder="Search exercises" aria-label="Search exercises" value={q} onChange={e => setQ(e.target.value)} />
        <div className="row wrap">
          <Chip on={muscle === 'All'} onClick={() => setMuscle('All')}>All</Chip>
          {MUSCLES.map(m => <Chip key={m} on={muscle === m} onClick={() => setMuscle(m)}>{m}</Chip>)}
        </div>
        {list.length === 0
          ? <div className="panel empty"><h3>No match</h3><p>Try a different name or muscle.</p></div>
          : <ul className="panel list">
            {(all || q || muscle !== 'All' ? list : list.slice(0, 20)).map(e => {
              const pref = profile.prefs[e.id]; const excluded = profile.exclusions.includes(e.id); const can = canPerform(e, caps)
              return (
                <li key={e.id} className="row between" style={{ padding: 'var(--s2) var(--s3) var(--s2) var(--s4)', opacity: excluded ? 0.55 : 1 }}>
                  <span className="grow"><span className="ex-name">{e.name}</span>
                    <span className="ex-meta" style={{ display: 'block' }}>{e.muscle} · {e.equipment} · {e.tier}{can ? '' : ' · needs gear you don’t have'}</span></span>
                  <span className="row" style={{ gap: 0 }}>
                    <button className="icon-btn" aria-pressed={pref === 'more'} aria-label={`More ${e.name}`} style={{ color: pref === 'more' ? 'var(--accent)' : undefined }} onClick={() => actions.setPref(e.id, pref === 'more' ? null : 'more')}><ThumbsUp size={18} /></button>
                    <button className="icon-btn" aria-pressed={pref === 'less'} aria-label={`Less ${e.name}`} style={{ color: pref === 'less' ? 'var(--accent)' : undefined }} onClick={() => actions.setPref(e.id, pref === 'less' ? null : 'less')}><ThumbsDown size={18} /></button>
                    <button className="icon-btn" aria-pressed={excluded} aria-label={`Never program ${e.name}`} style={{ color: excluded ? 'var(--bad)' : undefined }} onClick={() => actions.toggleExclusion(e.id)}><Ban size={18} /></button>
                  </span>
                </li>
              )
            })}
          </ul>}
        {!all && !q && muscle === 'All' && list.length > 20 && <button className="btn block" onClick={() => setAll(true)}>Show all {list.length} exercises</button>}
      </section>
    </div>
  )
}
