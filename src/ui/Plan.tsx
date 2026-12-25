import { useMemo, useState, type FormEvent } from 'react'
import { Ban, Check, ChevronDown, ChevronRight, CircleDot, Minus, PersonStanding, Search, ThumbsDown, ThumbsUp } from 'lucide-react'
import type { AppState, Exercise, Muscle, Profile, SplitStyle } from '../types'
import { EXERCISES } from '../data/exercises'
import { canPerform, capabilities } from '../lib/kit'
import { useAccount } from '../lib/auth'
import { LOCKED, SPLIT_LABEL, SPLITS, slotsFor } from '../lib/plan'
import { DOW, trainingDays, weekStrip, type WeekCell } from '../lib/schedule'
import { actions } from '../lib/store'
import { todayISO } from '../lib/units'
import { redeemCode } from '../lib/unlocks'
import { Chip, Notice, ScreenHeader, Seg, Sheet } from './kit'
import { MuscleThumb } from './MuscleMap'
import './plan.css'

const MUSCLES: Muscle[] = ['Chest', 'Back', 'Traps', 'Shoulders', 'Side Delts', 'Rear Delts', 'Biceps', 'Triceps', 'Forearms', 'Quads', 'Hamstrings', 'Glutes', 'Adductors', 'Abductors', 'Calves', 'Core']
const STYLES: SplitStyle[] = ['auto', 'full-body', 'upper-lower', 'ppl', 'special']

/** Short day labels; every split name gets its own so no two cells in a week read alike. */
const ABBR: Record<string, string> = {
  'Push': 'Ps', 'Pull': 'Pl', 'Legs': 'Lg', 'Upper': 'Up', 'Lower': 'Lo',
  'Push A': 'PsA', 'Pull A': 'PlA', 'Legs A': 'LgA', 'Push B': 'PsB', 'Pull B': 'PlB', 'Legs B': 'LgB',
  'Upper A': 'UA', 'Upper B': 'UB', 'Lower A': 'LA', 'Lower B': 'LB', 'Full Body A': 'FA', 'Full Body B': 'FB', 'Foundation A': 'FdA', 'Foundation B': 'FdB',
}
const initials = (name: string) => ABBR[name] ?? name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
const GLYPH = { done: Check, today: CircleDot, missed: Minus, upcoming: null, rest: null } as const
const STATE_WORD = { done: 'done', today: 'today', missed: 'missed', upcoming: 'upcoming', rest: 'rest day' } as const
const PREVIEW = 6
const VIEWS: { value: 'week' | 'exercises'; label: string }[] = [{ value: 'week', label: 'Week' }, { value: 'exercises', label: 'Exercises' }]
/** How a day reads, in its label and the line under the week. A stretch session or a circuit adds to a day without filling it. */
const circuitWord = (c: WeekCell) => (c.circuit ? (c.name || c.stretched ? ', plus a circuit' : ', circuit done') : '')
const stretchWord = (c: WeekCell) => (c.stretched ? (c.name ? ', plus a stretch' : ', stretched') : '') + circuitWord(c)
const dayLabel = (c: WeekCell) => c.name
  ? `${c.name}, ${STATE_WORD[c.state]}${stretchWord(c)}`
  : c.stretch ? `stretch day${c.stretched ? ', done' : ''}${circuitWord(c)}`
  : `${c.state === 'rest' ? 'rest day' : STATE_WORD[c.state]}${stretchWord(c)}`
const ABOUT: Partial<Record<SplitStyle, string>> = {
  special: 'Full body and joint-friendly: seated, supported or standing lifts with no jumping, and cardio after every session that starts easy and adds short bike intervals after about four weeks. Today tracks your weekly movement toward 150 minutes, rising to 250 as you go. If you have a health condition, check with your doctor before you start.',
}

/** Enter a code once; the program it unlocks stays on the account. */
function ProgramCode() {
  const { user } = useAccount()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)
  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    if (busy || !code.trim()) return
    setBusy(true); setMsg(null)
    const r = await redeemCode(code)
    setBusy(false)
    if (!r.ok) return setMsg({ tone: 'bad', text: r.error })
    setCode('')
    const style = (Object.keys(LOCKED) as SplitStyle[]).find(s => LOCKED[s] === r.unlocked)
    if (style) actions.patchProfile({ split: style })
    setMsg({ tone: 'ok', text: `${style ? SPLIT_LABEL[style] : 'Program'} is unlocked and selected. It stays with your account on every device you sign in on.` })
  }
  return (
    <details className="plan-days plan-code">
      <summary className="plan-summary">Have a program code?</summary>
      <div className="stack-sm">
        {user
          ? <form className="plan-code-form" onSubmit={submit}>
            <input className="input" type="text" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-label="Program code" placeholder="Program code" value={code} onChange={e => setCode(e.target.value)} />
            <button className="btn" type="submit" disabled={busy || !code.trim()}>{busy ? 'Checking…' : 'Unlock'}</button>
          </form>
          : <p className="muted small">Sign in first (Settings, then Account). After that you only enter the code once: it stays with your account.</p>}
        {msg && <Notice tone={msg.tone}><span>{msg.text}</span></Notice>}
      </div>
    </details>
  )
}

export function Plan({ state, profile }: { state: AppState; profile: Profile }) {
  const today = todayISO()
  const week = weekStrip(profile, state, today)
  const slots = slotsFor(profile)
  const split = profile.split ?? 'auto'
  const [muscle, setMuscle] = useState<Muscle | 'All'>('All')
  const [q, setQ] = useState('')
  const [all, setAll] = useState(false)
  const [view, setView] = useState<'week' | 'exercises'>('week')
  const [sheet, setSheet] = useState<'split' | 'exercise' | null>(null)
  // Kept after the sheet closes, so its title stays put while it slides away.
  const [picked, setPicked] = useState<Exercise | null>(null)
  const caps = useMemo(() => capabilities(profile), [profile])
  const list = useMemo(() => EXERCISES.filter(e =>
    (muscle === 'All' || e.muscle === muscle) && e.name.toLowerCase().includes(q.trim().toLowerCase())), [muscle, q])
  const nextIdx = state.cursor % slots.length
  // The rotation reads from the next day on, so what is next is never below the screen.
  const upcoming = [...slots.slice(nextIdx), ...slots.slice(0, nextIdx)]
  const days = new Set(trainingDays(profile))
  const selected = week.find(c => c.date === today) ?? week[0]
  const filtered = !!q || muscle !== 'All'
  const shown = all || filtered ? list : list.slice(0, PREVIEW)
  const unlocked = new Set(state.unlocks ?? [])
  const styles = STYLES.filter(s => !LOCKED[s] || unlocked.has(LOCKED[s]!) || s === split)
  const autoNames = [...new Set(SPLITS[profile.daysPerWeek].map(d => d.name.replace(/ [AB]$/, '')))].join(' / ')
  const closeSheet = () => setSheet(null)

  return (
    <div className="plan">
      <ScreenHeader title="Plan" sub={<p>{profile.daysPerWeek} days a week · next up {slots[nextIdx].name}</p>} />

      <div className="plan-seg"><Seg label="Plan view" value={view} options={VIEWS} onChange={setView} /></div>

      {view === 'week' ? (<>
        <section className="panel plan-card" aria-label="This week">
          <h2 className="plan-h">This week</h2>
          <div className="plan-week">
            {week.map(c => {
              const Glyph = GLYPH[c.state]
              return (
                <div key={c.date} className="plan-day" data-state={c.state} data-stretch={c.stretch && !c.name ? (c.stretched ? 'done' : 'planned') : undefined}
                  role="img" aria-label={`${DOW[c.dow]}: ${dayLabel(c)}`}>
                  <span className="plan-dow">{DOW[c.dow]}</span>
                  <span className="plan-abbr" aria-hidden="true">{c.name ? initials(c.name) : c.stretch ? <PersonStanding size={16} /> : ''}</span>
                  <span className="plan-glyph" aria-hidden="true">
                    {Glyph ? <Glyph size={14} /> : c.stretched || c.circuit ? <Check className="plan-ok" size={14} /> : <span className="plan-dot" />}
                    {c.stretched && Glyph && <PersonStanding className="plan-also" size={12} />}
                  </span>
                </div>
              )
            })}
          </div>
          {selected && <p className="plan-selected">{DOW[selected.dow]}: {dayLabel(selected)}</p>}
          {week.some(c => c.stretch) && <p className="plan-key muted xs"><PersonStanding size={14} aria-hidden="true" /> Stretch day. Pick them in Settings, under Schedule.</p>}
        </section>

        <section className="panel plan-card" aria-label="Your split">
          <div className="plan-head">
            <h2 className="plan-h">Your split</h2>
            <button type="button" className="plan-pill" aria-haspopup="dialog" aria-label={`Split and weekdays: ${SPLIT_LABEL[split]}`} onClick={() => setSheet('split')}>
              <span>{SPLIT_LABEL[split]}</span><ChevronDown size={16} aria-hidden="true" />
            </button>
          </div>
          <ol className="plan-rot">
            {upcoming.map((s, i) => (
              <li key={s.name + i} data-next={i === 0}>
                <span className="plan-rot-name">{s.name}</span>
                <span className="plan-focus">{s.focus.slice(0, 3).join(' · ')}</span>
                {i === 0 && <span className="plan-next">Next</span>}
              </li>
            ))}
          </ol>
        </section>
      </>) : (
        <section className="stack-sm" aria-label="Exercise library">
          <label className="plan-search"><Search size={18} aria-hidden="true" /><input type="search" placeholder="Search exercises" aria-label="Search exercises" value={q} onChange={e => setQ(e.target.value)} /></label>
          <div className="plan-chips" role="group" aria-label="Muscle">
            <Chip on={muscle === 'All'} onClick={() => setMuscle('All')}>All</Chip>
            {MUSCLES.map(m => <Chip key={m} on={muscle === m} onClick={() => setMuscle(m)}>{m}</Chip>)}
          </div>
          {list.length === 0
            ? <div className="panel empty"><h3>No match</h3><p>Try a different name or muscle.</p></div>
            : <ul className="panel list plan-lib">
              {shown.map(e => {
                const excluded = profile.exclusions.includes(e.id); const pref = excluded ? 'never' : profile.prefs[e.id]
                return (
                  <li key={e.id} data-excluded={excluded}>
                    <button type="button" className="plan-ex" aria-haspopup="dialog" onClick={() => { setPicked(e); setSheet('exercise') }}>
                      <MuscleThumb className="plan-thumb" muscle={e.muscle} secondary={e.secondary} />
                      <span className="plan-ex-text"><span className="ex-name">{e.name}</span>
                        <span className="ex-meta">{e.equipment}{canPerform(e, caps) ? '' : ' · needs gear you don’t have'}{pref ? ` · ${pref}` : ''}</span></span>
                      <ChevronRight className="plan-chev" size={18} aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>}
          {!all && !filtered && list.length > PREVIEW && <button className="btn block" onClick={() => setAll(true)}>Show all {list.length} exercises</button>}
        </section>
      )}

      <Sheet open={sheet === 'split'} onClose={closeSheet} title="Split and weekdays">
        <div className="plan-sheet">
          <div className="plan-styles" role="group" aria-label="Split">
            {styles.map(s => <Chip key={s} on={split === s} onClick={() => { if (s !== split) actions.patchProfile({ split: s }) }}>{SPLIT_LABEL[s]}</Chip>)}
          </div>
          <p className="muted xs">{split === 'auto' ? `Auto uses ${autoNames} for ${profile.daysPerWeek} days a week.` : ABOUT[split] ?? 'Your days rotate through this split whatever the days per week.'} Changing it starts the split at day 1.</p>
          <h3 className="plan-h">Training weekdays</h3>
          <div className="plan-days-pick" role="group" aria-label="Training weekdays">
            {DOW.map((d, i) => (
              <Chip key={d} on={days.has(i)} onClick={() => {
                const next = new Set(days); if (next.has(i)) next.delete(i); else next.add(i)
                actions.patchProfile({ weekdays: [...next].sort() })
              }}>{d}</Chip>
            ))}
          </div>
          {days.size !== profile.daysPerWeek && <p className="muted xs">Pick exactly {profile.daysPerWeek} days; until then the default spread is used.</p>}
          <ProgramCode />
        </div>
      </Sheet>

      <Sheet open={sheet === 'exercise'} onClose={closeSheet} title={picked?.name ?? 'Exercise'}>
        {picked && (
          <div className="plan-sheet">
            <div className="plan-muscles">
              <MuscleThumb className="plan-thumb-lg" muscle={picked.muscle} secondary={picked.secondary} />
              <dl>
                <div><dt>Works</dt><dd>{picked.muscle}</dd></div>
                {picked.secondary.length > 0 && <div><dt>Also</dt><dd>{picked.secondary.join(', ')}</dd></div>}
                <div><dt>Gear</dt><dd>{picked.equipment}{canPerform(picked, caps) ? '' : ', which you don’t have'}</dd></div>
              </dl>
            </div>
            <div><h3 className="plan-h">How to</h3><p>{picked.cue}</p></div>
            <div className="plan-pref" role="group" aria-label="How often to program it">
              <button type="button" className="plan-choice" aria-pressed={profile.prefs[picked.id] === 'more'} aria-label={`More ${picked.name}`} onClick={() => actions.setPref(picked.id, profile.prefs[picked.id] === 'more' ? null : 'more')}><ThumbsUp size={18} aria-hidden="true" />More</button>
              <button type="button" className="plan-choice" aria-pressed={profile.prefs[picked.id] === 'less'} aria-label={`Less ${picked.name}`} onClick={() => actions.setPref(picked.id, profile.prefs[picked.id] === 'less' ? null : 'less')}><ThumbsDown size={18} aria-hidden="true" />Less</button>
              <button type="button" className="plan-choice never" aria-pressed={profile.exclusions.includes(picked.id)} aria-label={`Never program ${picked.name}`} onClick={() => actions.toggleExclusion(picked.id)}><Ban size={18} aria-hidden="true" />Never</button>
            </div>
            <p className="muted xs">Workouts follow your choice. Never wins over More or Less.</p>
          </div>
        )}
      </Sheet>
    </div>
  )
}
