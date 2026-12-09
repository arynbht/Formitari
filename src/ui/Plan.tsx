import { useMemo, useState } from 'react'
import { Ban, Check, CircleDot, Minus, ThumbsDown, ThumbsUp } from 'lucide-react'
import type { AppState, Muscle, Profile } from '../types'
import { EXERCISES } from '../data/exercises'
import { canPerform, capabilities } from '../lib/kit'
import { slotsFor } from '../lib/plan'
import { DOW, trainingDays, weekStrip } from '../lib/schedule'
import { actions } from '../lib/store'
import { todayISO } from '../lib/units'
import { Chip, ScreenHeader } from './kit'
import './plan.css'

const MUSCLES: Muscle[] = ['Chest', 'Back', 'Shoulders', 'Side Delts', 'Rear Delts', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core']

/** Short day labels; every split name gets its own so no two cells in a week read alike. */
const ABBR: Record<string, string> = {
  'Push': 'Ps', 'Pull': 'Pl', 'Legs': 'Lg', 'Upper': 'Up', 'Lower': 'Lo',
  'Push A': 'PsA', 'Pull A': 'PlA', 'Legs A': 'LgA', 'Push B': 'PsB', 'Pull B': 'PlB', 'Legs B': 'LgB',
  'Upper A': 'UA', 'Upper B': 'UB', 'Lower A': 'LA', 'Lower B': 'LB', 'Full Body A': 'FA', 'Full Body B': 'FB',
}
const initials = (name: string) => ABBR[name] ?? name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
const GLYPH = { done: Check, today: CircleDot, missed: Minus, upcoming: null, rest: null } as const
const STATE_WORD = { done: 'done', today: 'today', missed: 'missed', upcoming: 'upcoming', rest: 'rest day' } as const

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
  const selected = week.find(c => c.date === today) ?? week[0]
  const shown = all || q || muscle !== 'All' ? list : list.slice(0, 20)

  return (
    <div className="stack-lg">
      <ScreenHeader title="Plan" sub={<p>{profile.daysPerWeek} days a week. Next up: {nextName}.</p>} />

      <div className="plan-top">
        <section className="stack-sm" aria-label="This week">
          <h2 className="plan-h">This week</h2>
          <div className="plan-week">
            {week.map(c => {
              const Glyph = GLYPH[c.state]
              return (
                <div key={c.date} className="plan-day" data-state={c.state} role="img" aria-label={`${DOW[c.dow]}: ${c.name ?? 'rest'} (${c.state})`}>
                  <span className="plan-dow">{DOW[c.dow]}</span>
                  <span className="plan-abbr" aria-hidden="true">{c.name ? initials(c.name) : ''}</span>
                  <span className="plan-glyph" aria-hidden="true">{Glyph ? <Glyph size={16} /> : <span className="plan-dot" />}</span>
                </div>
              )
            })}
          </div>
          {selected && <p className="plan-selected">{selected.name ? `${DOW[selected.dow]}: ${selected.name}, ${STATE_WORD[selected.state]}` : `${DOW[selected.dow]}: ${selected.state === 'rest' ? 'rest day' : STATE_WORD[selected.state]}`}</p>}
          <details className="small">
            <summary className="muted plan-summary">Choose training weekdays</summary>
            <div className="plan-days-pick">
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
          <h2 className="plan-h">Your split</h2>
          <ol className="panel list plan-split">
            {slots.map((s, i) => {
              const next = i === state.cursor % slots.length
              return (
                <li key={s.name} className="plan-slot" data-next={next}>
                  <span className="plan-marker" aria-hidden="true" />
                  <span className="plan-slot-text"><b>{s.name}</b><span className="plan-focus">{s.focus.slice(0, 4).join(' · ')}</span></span>
                  {next && <span className="plan-next">Next</span>}
                </li>
              )
            })}
          </ol>
          <p className="muted xs">Dates never skip you ahead: the plan moves on when you finish or skip a day.</p>
        </section>
      </div>

      <section className="stack-sm" aria-label="Exercise library">
        <div className="k-section-head"><h2 className="plan-h">Exercise library</h2><span className="muted small">{list.length} exercises</span></div>
        <p className="muted small">Tell the generator what you like. “More” makes an exercise a first pick; “Less” and “Never” keep it out of your days.</p>
        <input type="search" placeholder="Search exercises" aria-label="Search exercises" value={q} onChange={e => setQ(e.target.value)} />
        <div className="plan-chips">
          <Chip on={muscle === 'All'} onClick={() => setMuscle('All')}>All</Chip>
          {MUSCLES.map(m => <Chip key={m} on={muscle === m} onClick={() => setMuscle(m)}>{m}</Chip>)}
        </div>
        {list.length === 0
          ? <div className="panel empty"><h3>No match</h3><p>Try a different name or muscle.</p></div>
          : <ul className="plan-lib">
            {shown.map(e => {
              const pref = profile.prefs[e.id]; const excluded = profile.exclusions.includes(e.id); const can = canPerform(e, caps)
              return (
                <li key={e.id} className="plan-ex" data-excluded={excluded}>
                  <span className="plan-ex-text"><span className="ex-name">{e.name}</span>
                    <span className="ex-meta">{e.muscle}, {e.equipment}, {e.tier}{can ? '' : ' · needs gear you don’t have'}</span></span>
                  <span className="plan-pref">
                    <button className="plan-btn" aria-pressed={pref === 'more'} aria-label={`More ${e.name}`} onClick={() => actions.setPref(e.id, pref === 'more' ? null : 'more')}><ThumbsUp size={16} aria-hidden="true" />More</button>
                    <button className="plan-btn" aria-pressed={pref === 'less'} aria-label={`Less ${e.name}`} onClick={() => actions.setPref(e.id, pref === 'less' ? null : 'less')}><ThumbsDown size={16} aria-hidden="true" />Less</button>
                    <button className="plan-btn never" aria-pressed={excluded} aria-label={`Never program ${e.name}`} onClick={() => actions.toggleExclusion(e.id)}><Ban size={16} aria-hidden="true" />Never</button>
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
