import { useMemo, useState, type FormEvent } from 'react'
import { Ban, ThumbsDown, ThumbsUp } from 'lucide-react'
import type { AppState, CustomWeek as SavedWeek, Exercise, Follow, Muscle, Profile, SplitStyle } from '../types'
import { canPerform, capabilities } from '../lib/kit'
import { autoWeek, emptyWeek } from '../lib/custom'
import { useAccount } from '../lib/auth'
import { LOCKED, SPLIT_LABEL, SPLITS, slotsFor } from '../lib/plan'
import { DOW, trainingDays, weekStrip } from '../lib/schedule'
import { actions } from '../lib/store'
import { todayISO } from '../lib/units'
import { redeemCode } from '../lib/unlocks'
import { BodyFigure } from './BodyFigure'
import { Chip, MainButton, Notice, QuietButton, ScreenHeader, Seg, Sheet, State } from './kit'
import { CustomWeek } from './custom/CustomWeek'
import { Library } from './plan/Library'
import { Week } from './plan/Week'
import './plan.css'

const STYLES: SplitStyle[] = ['auto', 'full-body', 'upper-lower', 'ppl', 'special']
const VIEWS: { value: 'week' | 'exercises'; label: string }[] = [{ value: 'week', label: 'Week' }, { value: 'exercises', label: 'Exercises' }]
const FOLLOWS: { value: Follow; label: string }[] = [{ value: 'auto', label: 'Auto' }, { value: 'custom', label: 'Custom' }]
const ABOUT: Partial<Record<SplitStyle, string>> = {
  special: 'Full body and joint-friendly: seated, supported or standing lifts with no jumping, and cardio after every session that starts easy and adds short bike intervals after about four weeks. Today tracks your weekly movement toward 150 minutes, rising to 250 as you go. If you have a health condition, check with your doctor before you start.',
}
const list = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`)

/** Enter a code once; the program it unlocks stays on the account. */
function ProgramCode({ onUnlocked }: { onUnlocked: (style: SplitStyle) => void }) {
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
    if (style) onUnlocked(style)
    setMsg({ tone: 'ok', text: `${style ? SPLIT_LABEL[style] : 'Program'} is unlocked and selected. Save to switch to it. It stays with your account on every device you sign in on.` })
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

/** A draft of the split and weekdays, saved only by the button under what it will do to the running plan. */
function SplitForm({ state, profile, onSaved }: { state: AppState; profile: Profile; onSaved: () => void }) {
  const current = profile.split ?? 'auto'
  const saved = trainingDays(profile)
  const [split, setSplit] = useState(current)
  const [days, setDays] = useState(saved)
  const unlocked = new Set(state.unlocks ?? [])
  const styles = STYLES.filter(s => !LOCKED[s] || unlocked.has(LOCKED[s]!) || s === current)
  const autoNames = [...new Set(SPLITS[profile.daysPerWeek].map(d => d.name.replace(/ [AB]$/, '')))].join(' / ')
  const splitChanged = split !== current
  const daysChanged = days.join() !== saved.join()
  const short = days.length !== profile.daysPerWeek
  const nextNow = slotsFor(profile)[state.cursor % slotsFor(profile).length].name
  const nextThen = slotsFor({ ...profile, split })[0].name
  const open = state.current && (state.current.kind ?? 'lift') === 'lift' && !state.current.custom

  return (
    <div className="plan-sheet">
      <div className="plan-styles" role="group" aria-label="Split">
        {styles.map(s => <Chip key={s} on={split === s} onClick={() => setSplit(s)}>{SPLIT_LABEL[s]}</Chip>)}
      </div>
      <p className="muted small">{split === 'auto' ? `${SPLIT_LABEL.auto} uses ${autoNames} for ${profile.daysPerWeek} days a week.` : ABOUT[split] ?? 'Your days rotate through this split whatever the days per week.'}</p>
      <h3>Training weekdays</h3>
      <div className="plan-days-pick" role="group" aria-label="Training weekdays">
        {DOW.map((d, i) => (
          <Chip key={d} on={days.includes(i)} onClick={() => setDays(days.includes(i) ? days.filter(x => x !== i) : [...days, i].sort())}>{d}</Chip>
        ))}
      </div>
      {short && <p className="plan-warn">Pick exactly {profile.daysPerWeek} days to save.</p>}
      <div className="plan-effect" role="status">
        {!splitChanged && !daysChanged && <p>Changing the split starts it at day 1. Changing weekdays keeps your place.</p>}
        {splitChanged && <p>Saving starts the split at day 1: next up will be {nextThen}{nextThen !== nextNow && ` instead of ${nextNow}`}. Workouts you have logged stay.</p>}
        {splitChanged && open && <p>The workout you have open stays as it is, and finishing it counts as day 1.</p>}
        {daysChanged && !short && <p>{!splitChanged && `Next up stays ${nextNow}. `}Lifting days will be {list(days.map(d => DOW[d]))}.</p>}
      </div>
      <MainButton disabled={short || (!splitChanged && !daysChanged)} onClick={() => {
        actions.patchProfile({ ...(splitChanged && { split }), ...(daysChanged && { weekdays: days }) })
        onSaved()
      }}>Save</MainButton>
      <ProgramCode onUnlocked={setSplit} />
    </div>
  )
}

export function Plan({ state, profile }: { state: AppState; profile: Profile }) {
  const today = todayISO()
  const week = useMemo(() => weekStrip(profile, state, today), [profile, state, today])
  const slots = slotsFor(profile)
  const split = profile.split ?? 'auto'
  const [view, setView] = useState<'week' | 'exercises'>('week')
  const [sheet, setSheet] = useState<'split' | 'exercise' | null>(null)
  // Kept after the sheet closes, so its title stays put while it slides away.
  const [picked, setPicked] = useState<Exercise | null>(null)
  const nextIdx = state.cursor % slots.length
  // The rotation reads from the next day on.
  const upcoming = [...slots.slice(nextIdx), ...slots.slice(0, nextIdx)]
  const closeSheet = () => setSheet(null)
  // Custom with no week yet is only a look at the offer: what Today follows changes once there is a week.
  const [offered, setOffered] = useState(false)
  const follow: Follow = profile.follow === 'custom' || (offered && !profile.custom) ? 'custom' : 'auto'
  const choose = (next: Follow) => {
    setOffered(next === 'custom' && !profile.custom)
    if (next === 'custom' ? profile.custom : profile.follow === 'custom') actions.patchProfile({ follow: next })
  }
  const start = (custom: SavedWeek) => actions.patchProfile({ custom, follow: 'custom' })

  return (
    <div className="plan">
      <ScreenHeader title="Plan" sub={<div className="plan-words">{view === 'week'
        ? <Seg label="Who picks your week" value={follow} options={FOLLOWS} onChange={choose} />
        : <Seg label="Plan view" value={view} options={VIEWS} onChange={setView} />}</div>} />

      {/* All stay mounted, so the search and the picked days are still there on the way back. */}
      <div className="plan-view" hidden={view !== 'week' || follow !== 'auto'}>
        <Week state={state} profile={profile} week={week} today={today} />

        <div className="plan-lead">
          <p className="plan-sentence">
            <button type="button" aria-haspopup="dialog" aria-label={`Split and weekdays: ${SPLIT_LABEL[split]}`} onClick={() => setSheet('split')}>
              <span>{SPLIT_LABEL[split]}</span>, <span>{trainingDays(profile).map(d => DOW[d]).join(' ')}</span>
            </button>
          </p>
          <p className="plan-sub">{profile.daysPerWeek} days a week · next up {slots[nextIdx].name}</p>
        </div>

        <section className="plan-split" aria-label="Your split">
          <h2>Your split, in order</h2>
          <ol className="plan-rot">
            {upcoming.map((s, i) => (
              <li key={s.name + i}>
                <span className="plan-rot-name">{s.name}</span>
                {i === 0 && <span className="plan-next">Next</span>}
                <span className="plan-focus">{s.focus.slice(0, 3).join(' · ')}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
      {profile.custom && (
        <div hidden={view !== 'week' || follow !== 'custom'}>
          <CustomWeek week={profile.custom} profile={profile} />
        </div>
      )}
      {view === 'week' && follow === 'custom' && !profile.custom && (
        <State kind="empty" title="Build your own week" action={<>
          <MainButton onClick={() => start(autoWeek(profile, state.history, state.cursor))}>Start from my Auto week</MainButton>
          <QuietButton float onClick={() => start(emptyWeek())}>Start empty</QuietButton>
        </>}>You choose what each day is. Formitari keeps it that way and only suggests the weight.</State>
      )}
      {view === 'week' && (follow === 'auto' || profile.custom) && (
        <div className="plan-more" role="group" aria-label="Plan view">
          <QuietButton float onClick={() => setView('exercises')}>Exercises</QuietButton>
        </div>
      )}
      <div hidden={view !== 'exercises'}>
        <Library profile={profile} onPick={e => { setPicked(e); setSheet('exercise') }} />
      </div>

      <Sheet open={sheet === 'split'} onClose={closeSheet} title="Split and weekdays">
        <SplitForm state={state} profile={profile} onSaved={closeSheet} />
      </Sheet>

      <Sheet open={sheet === 'exercise'} onClose={closeSheet} title={picked?.name ?? 'Exercise'}>
        {picked && <ExercisePage exercise={picked} profile={profile} />}
      </Sheet>
    </div>
  )
}

function ExercisePage({ exercise, profile }: { exercise: Exercise; profile: Profile }) {
  const load: Partial<Record<Muscle, number>> = Object.fromEntries([...exercise.secondary.map(m => [m, 0.5]), [exercise.muscle, 1]])
  const pref = profile.prefs[exercise.id]
  return (
    <div className="plan-sheet">
      <div className="plan-figure"><BodyFigure load={load} crop="full" /></div>
      <dl className="plan-facts">
        <div><dt>Works</dt><dd>{exercise.muscle}</dd></div>
        {exercise.secondary.length > 0 && <div><dt>Also</dt><dd>{exercise.secondary.join(', ')}</dd></div>}
        <div><dt>Gear</dt><dd>{exercise.equipment}{canPerform(exercise, capabilities(profile)) ? '' : ', which you don’t have'}</dd></div>
      </dl>
      <div><h3>How to</h3><p>{exercise.cue}</p></div>
      <div className="plan-pref" role="group" aria-label="How often to program it">
        <button type="button" className="plan-choice" aria-pressed={pref === 'more'} aria-label={`More ${exercise.name}`} onClick={() => actions.setPref(exercise.id, pref === 'more' ? null : 'more')}><ThumbsUp size={18} aria-hidden="true" />More</button>
        <button type="button" className="plan-choice" aria-pressed={pref === 'less'} aria-label={`Less ${exercise.name}`} onClick={() => actions.setPref(exercise.id, pref === 'less' ? null : 'less')}><ThumbsDown size={18} aria-hidden="true" />Less</button>
        <button type="button" className="plan-choice never" aria-pressed={profile.exclusions.includes(exercise.id)} aria-label={`Never program ${exercise.name}`} onClick={() => actions.toggleExclusion(exercise.id)}><Ban size={18} aria-hidden="true" />Never</button>
      </div>
      <p className="muted small">Workouts follow your choice. Never wins over More or Less.</p>
    </div>
  )
}
