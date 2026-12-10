import { useMemo, useState } from 'react'
import { Ban, Check, CircleDot, Minus, Search, ThumbsDown, ThumbsUp } from 'lucide-react'
import type { AppState, Muscle, Profile, SplitStyle } from '../types'
import { EXERCISES } from '../data/exercises'
import { canPerform, capabilities } from '../lib/kit'
import { SPLIT_LABEL, SPLITS, slotsFor } from '../lib/plan'
import { DOW, trainingDays, weekStrip } from '../lib/schedule'
import { actions } from '../lib/store'
import { todayISO } from '../lib/units'
import { Chip, ScreenHeader } from './kit'
import { MuscleThumb } from './MuscleMap'
import './plan.css'

const MUSCLES: Muscle[] = ['Chest', 'Back', 'Shoulders', 'Side Delts', 'Rear Delts', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core']
const STYLES: SplitStyle[] = ['auto', 'full-body', 'upper-lower', 'ppl']

/** Short day labels; every split name gets its own so no two cells in a week read alike. */
const ABBR: Record<string, string> = {
  'Push': 'Ps', 'Pull': 'Pl', 'Legs': 'Lg', 'Upper': 'Up', 'Lower': 'Lo',
  'Push A': 'PsA', 'Pull A': 'PlA', 'Legs A': 'LgA', 'Push B': 'PsB', 'Pull B': 'PlB', 'Legs B': 'LgB',
  'Upper A': 'UA', 'Upper B': 'UB', 'Lower A': 'LA', 'Lower B': 'LB', 'Full Body A': 'FA', 'Full Body B': 'FB',
}
const initials = (name: string) => ABBR[name] ?? name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
const GLYPH = { done: Check, today: CircleDot, missed: Minus, upcoming: null, rest: null } as const
const STATE_WORD = { done: 'done', today: 'today', missed: 'missed', upcoming: 'upcoming', rest: 'rest day' } as const
const PREVIEW = 6

export function Plan({ state, profile }: { state: AppState; profile: Profile }) {
  const today = todayISO()
  const week = weekStrip(profile, state, today)
  const slots = slotsFor(profile)
  const split = profile.split ?? 'auto'
  const [muscle, setMuscle] = useState<Muscle | 'All'>('All')
  const [q, setQ] = useState('')
  const [all, setAll] = useState(false)
  const caps = useMemo(() => capabilities(profile), [profile])
  const list = useMemo(() => EXERCISES.filter(e =>
    (muscle === 'All' || e.muscle === muscle) && e.name.toLowerCase().includes(q.trim().toLowerCase())), [muscle, q])
  const nextIdx = state.cursor % slots.length
  const days = new Set(trainingDays(profile))
  const selected = week.find(c => c.date === today) ?? week[0]
  const filtered = !!q || muscle !== 'All'
  const shown = all || filtered ? list : list.slice(0, PREVIEW)
  const autoNames = [...new Set(SPLITS[profile.daysPerWeek].map(d => d.name.replace(/ [AB]$/, '')))].join(' / ')

  return (
    <div className="stack-lg">
      <ScreenHeader title="Plan" sub={<p>{profile.daysPerWeek} days a week · next up {slots[nextIdx].name}</p>} />

      <section className="panel plan-card" aria-label="Your split">
        <h2 className="plan-h">Your split</h2>
        <div className="plan-styles" role="group" aria-label="Split">
          {STYLES.map(s => <Chip key={s} on={split === s} onClick={() => { if (s !== split) actions.patchProfile({ split: s }) }}>{SPLIT_LABEL[s]}</Chip>)}
        </div>
        <p className="muted xs">{split === 'auto' ? `Auto uses ${autoNames} for ${profile.daysPerWeek} days a week.` : 'Your days rotate through this split whatever the days per week.'} Changing it starts the split at day 1.</p>
        <ol className="plan-rot">
          {slots.map((s, i) => (
            <li key={s.name + i} data-next={i === nextIdx}>
              <span className="plan-rot-name">{s.name}</span>
              <span className="plan-focus">{s.focus.slice(0, 3).join(' · ')}</span>
              {i === nextIdx && <span className="plan-next">Next</span>}
            </li>
          ))}
        </ol>
      </section>

      <section className="panel plan-card" aria-label="This week">
        <h2 className="plan-h">This week</h2>
        <div className="plan-week">
          {week.map(c => {
            const Glyph = GLYPH[c.state]
            return (
              <div key={c.date} className="plan-day" data-state={c.state} role="img" aria-label={`${DOW[c.dow]}: ${c.name ?? 'rest'} (${c.state})`}>
                <span className="plan-dow">{DOW[c.dow]}</span>
                <span className="plan-abbr" aria-hidden="true">{c.name ? initials(c.name) : ''}</span>
                <span className="plan-glyph" aria-hidden="true">{Glyph ? <Glyph size={14} /> : <span className="plan-dot" />}</span>
              </div>
            )
          })}
        </div>
        {selected && <p className="plan-selected">{selected.name ? `${DOW[selected.dow]}: ${selected.name}, ${STATE_WORD[selected.state]}` : `${DOW[selected.dow]}: ${selected.state === 'rest' ? 'rest day' : STATE_WORD[selected.state]}`}</p>}
        <details className="plan-days">
          <summary className="plan-summary">Choose training weekdays</summary>
          <div className="plan-days-pick">
            {DOW.map((d, i) => (
              <Chip key={d} on={days.has(i)} onClick={() => {
                const next = new Set(days); if (next.has(i)) next.delete(i); else next.add(i)
                actions.patchProfile({ weekdays: [...next].sort() })
              }}>{d}</Chip>
            ))}
          </div>
          {days.size !== profile.daysPerWeek && <p className="muted xs">Pick exactly {profile.daysPerWeek} days; until then the default spread is used.</p>}
        </details>
      </section>

      <section className="stack-sm" aria-label="Exercise library">
        <div className="k-section-head"><h2 className="plan-h">Exercise library</h2><span className="muted small">{list.length}</span></div>
        <p className="muted small">Mark what you like and the generator follows it.</p>
        <label className="plan-search"><Search size={18} aria-hidden="true" /><input type="search" placeholder="Search exercises" aria-label="Search exercises" value={q} onChange={e => setQ(e.target.value)} /></label>
        <div className="plan-chips">
          <Chip on={muscle === 'All'} onClick={() => setMuscle('All')}>All</Chip>
          {MUSCLES.map(m => <Chip key={m} on={muscle === m} onClick={() => setMuscle(m)}>{m}</Chip>)}
        </div>
        {list.length === 0
          ? <div className="panel empty"><h3>No match</h3><p>Try a different name or muscle.</p></div>
          : <ul className="panel list plan-lib">
            {shown.map(e => {
              const pref = profile.prefs[e.id]; const excluded = profile.exclusions.includes(e.id); const can = canPerform(e, caps)
              return (
                <li key={e.id} className="plan-ex" data-excluded={excluded}>
                  <MuscleThumb className="plan-thumb" muscle={e.muscle} secondary={e.secondary} />
                  <span className="plan-ex-text"><span className="ex-name">{e.name}</span>
                    <span className="ex-meta">{e.equipment}{can ? '' : ' · needs gear you don’t have'}{excluded ? ' · never' : pref ? ` · ${pref}` : ''}</span></span>
                  <span className="plan-pref">
                    <button className="plan-btn" aria-pressed={pref === 'more'} aria-label={`More ${e.name}`} onClick={() => actions.setPref(e.id, pref === 'more' ? null : 'more')}><ThumbsUp size={18} aria-hidden="true" /></button>
                    <button className="plan-btn" aria-pressed={pref === 'less'} aria-label={`Less ${e.name}`} onClick={() => actions.setPref(e.id, pref === 'less' ? null : 'less')}><ThumbsDown size={18} aria-hidden="true" /></button>
                    <button className="plan-btn never" aria-pressed={excluded} aria-label={`Never program ${e.name}`} onClick={() => actions.toggleExclusion(e.id)}><Ban size={18} aria-hidden="true" /></button>
                  </span>
                </li>
              )
            })}
          </ul>}
        {!all && !filtered && list.length > PREVIEW && <button className="btn block" onClick={() => setAll(true)}>Show all {list.length} exercises</button>}
      </section>
    </div>
  )
}
