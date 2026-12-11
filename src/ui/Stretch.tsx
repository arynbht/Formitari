import { useEffect, useMemo, useState } from 'react'
import { Check, Pause, PersonStanding, Play, SkipForward } from 'lucide-react'
import type { AppState, Extra, Profile, Setup } from '../types'
import { STRETCH_BY_ID } from '../data/stretches'
import { capabilities, effectiveProfile } from '../lib/kit'
import { AREAS, extraTime, generateMobility, maxLevel, PREP_SEC, STRETCH_MINUTES, stretchTotal, type Area } from '../lib/mobility'
import { STRETCH_DAY_MINUTES } from '../lib/schedule'
import { actions } from '../lib/store'
import { todayISO } from '../lib/units'
import { Chip, fmtDuration, Seg, SetMarks, Sheet } from './kit'
import './stretch.css'

const POSITION = { standing: 'Standing', wall: 'At a wall', seated: 'Seated', floor: 'On the floor' } as const
const SWITCH_MS = 3000
const R = 108, C = 2 * Math.PI * R

/** A stretch session of about `minutes` for this lifter and today's gear, with the 48-hour window ending now. */
function stretchSession(minutes: number, areas: Area[], state: AppState, profile: Profile, setup: Setup) {
  const gentle = profile.split === 'special'
  return generateMobility({
    minutes, areas, history: state.history, today: todayISO(), now: Date.now(),
    ctx: { level: maxLevel(profile, gentle), gentle, caps: capabilities(effectiveProfile(profile, setup)) },
  })
}
const summary = (items: Extra[]) => {
  const moves = items.filter(x => x.kind === 'warmup').length
  return `${moves} ${moves === 1 ? 'move' : 'moves'} to warm up, ${items.length - moves - 1} stretches, then slow breathing.`
}

/** Asks for minutes and optional areas, then starts a stretch session. */
export function StretchPicker({ open, onClose, state, profile, setup }: { open: boolean; onClose: () => void; state: AppState; profile: Profile; setup: Setup }) {
  const [minutes, setMinutes] = useState<number>(20)
  const [areas, setAreas] = useState<Area[]>([])
  // Rebuilt each time the sheet opens, so the 48-hour window ends now. The preview is the session that starts.
  const preview = useMemo(() => stretchSession(minutes, areas, state, profile, setup), [open, minutes, areas, state.history, profile, setup])
  const toggle = (a: Area) => setAreas(list => (list.includes(a) ? list.filter(x => x !== a) : [...list, a]))
  return (
    <Sheet open={open} onClose={onClose} title="Stretch instead">
      <div className="str-pick">
        <div className="str-pick-group">
          <h3>How long</h3>
          <Seg label="Stretch length" value={minutes} options={STRETCH_MINUTES.map(m => ({ value: m as number, label: `${m} min` }))} onChange={setMinutes} />
        </div>
        <div className="str-pick-group">
          <h3>Focus on</h3>
          <p className="muted small">Optional. With nothing picked, it follows what you trained in the last two days.</p>
          <div className="str-areas" role="group" aria-label="Areas to focus on">
            {(Object.keys(AREAS) as Area[]).map(a => <Chip key={a} on={areas.includes(a)} onClick={() => toggle(a)}>{a}</Chip>)}
          </div>
        </div>
        <p className="small str-pick-sum">{summary(preview)}</p>
        <button className="btn primary block str-go" onClick={() => { actions.startStretch(preview, minutes, setup); onClose() }}>
          <Play size={18} fill="currentColor" aria-hidden="true" /> Start stretching · {Math.round(stretchTotal(preview) / 60)} min
        </button>
      </div>
    </Sheet>
  )
}

/**
 * Today's lead on a stretch day: that day's session and the way back to lifting.
 * It runs for the minutes picked on Today (up to the longest stretch session), else the stretch-day default.
 */
export function StretchDay({ state, profile, setup, picked, onLift }: { state: AppState; profile: Profile; setup: Setup; picked?: number; onLift: () => void }) {
  const minutes = Math.min(Math.max(...STRETCH_MINUTES), picked ?? STRETCH_DAY_MINUTES)
  const preview = useMemo(() => stretchSession(minutes, [], state, profile, setup), [minutes, state.history, profile, setup])
  return (
    <section className="panel str-day" aria-labelledby="str-day-h">
      <div className="str-day-head">
        <span className="str-day-ic" aria-hidden="true"><PersonStanding size={24} /></span>
        <div className="str-day-text">
          <h2 id="str-day-h">Stretch day</h2>
          <p className="small muted">{summary(preview)} It follows what you trained in the last two days.</p>
        </div>
      </div>
      <div className="str-day-actions">
        <button className="btn primary" onClick={() => actions.startStretch(preview, minutes, setup)}>
          <Play size={18} fill="currentColor" aria-hidden="true" /> Start stretching · {Math.round(stretchTotal(preview) / 60)} min
        </button>
        <button className="btn quiet" onClick={onLift}>Lift instead</button>
      </div>
    </section>
  )
}

type Clock = { endsAt: number } | { left: number }

/** The stretch runner: one stretch at a time with a countdown, a few seconds to get into position before each. */
export function Stretch({ state, onDone }: { state: AppState; onDone: (saved: boolean) => void }) {
  const items = state.current?.extras ?? []
  const [i, setI] = useState(() => { const n = items.findIndex(x => !x.done); return n < 0 ? items.length : n })
  const [phase, setPhase] = useState<'prep' | 'hold'>('prep')
  const [clock, setClock] = useState<Clock>(() => ({ endsAt: Date.now() + PREP_SEC * 1000 }))
  const [now, setNow] = useState(() => Date.now())
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const paused = 'left' in clock
  const finished = i >= items.length
  const item = items[i]
  const span = (phase === 'prep' ? PREP_SEC : item?.seconds ?? 0) * 1000
  const left = Math.min(span, paused ? clock.left : Math.max(0, clock.endsAt - now))

  useEffect(() => {
    if (paused || finished) return
    const t = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(t)
  }, [paused, finished])

  const go = (n: number) => {
    setI(n); setPhase('prep')
    setClock(paused ? { left: PREP_SEC * 1000 } : { endsAt: Date.now() + PREP_SEC * 1000 })
    setNow(Date.now())
  }
  useEffect(() => {
    if (finished || paused || left > 0) return
    if (phase === 'prep') { setPhase('hold'); setClock({ endsAt: Date.now() + item.seconds * 1000 }); setNow(Date.now()); return }
    if (!item.done) actions.toggleExtra(i)
    go(i + 1)
  })

  const doneCount = items.filter(x => x.done).length
  if (finished) {
    const mins = Math.round(items.filter(x => x.done).reduce((t, x) => t + x.seconds, 0) / 60)
    return (
      <div className="str">
        <div className="str-done">
          <span className="str-done-ic" aria-hidden="true"><Check size={28} strokeWidth={2.5} /></span>
          <h1>{doneCount === items.length ? 'That’s the session' : 'Stretch finished'}</h1>
          <p className="muted">{doneCount
            // Only the Special Circumstance program shows a weekly movement total on Today.
            ? `${doneCount} of ${items.length} done, about ${Math.max(1, mins)} min of stretching.${state.profile?.split === 'special' ? ' It counts toward your movement this week.' : ''}`
            : 'Nothing was held to the end, so there’s nothing to save.'}</p>
          <button className="btn primary block" onClick={() => onDone(actions.finishStretch())}>{doneCount ? 'Save stretch' : 'Close'}</button>
          {doneCount < items.length && <button className="btn block" onClick={() => go(items.findIndex(x => !x.done))}>Back to the stretches</button>}
          {doneCount > 0 && (!confirmDiscard
            ? <button className="btn quiet block" onClick={() => setConfirmDiscard(true)}>Discard stretch</button>
            : <div className="row str-discard-row">
                <button className="btn danger grow" onClick={() => { actions.cancel(); onDone(false) }}>Yes, throw it away</button>
                <button className="btn grow" onClick={() => setConfirmDiscard(false)}>Keep it</button>
              </div>)}
        </div>
      </div>
    )
  }

  const s = STRETCH_BY_ID[item.id.replace(/^(warm|cool)-/, '')]
  const elapsed = span - left
  const twoSides = phase === 'hold' && !!s?.perSide
  const second = twoSides && elapsed >= span / 2
  const switching = second && elapsed - span / 2 < SWITCH_MS
  const label = phase === 'prep' ? 'Get into position' : paused ? 'Paused' : switching ? 'Switch sides' : twoSides ? (second ? 'Second side' : 'First side') : item.kind === 'warmup' ? 'Keep moving' : 'Hold'
  const announce = phase === 'prep' ? `Next: ${item.name}. Get into position.` : switching ? 'Switch sides' : second ? 'Second side' : `Go: ${extraTime(item)}`
  const secsLeft = Math.ceil(left / 1000)
  const minsLeft = Math.ceil((left + stretchTotal(items.slice(i + 1)) * 1000 + (phase === 'prep' ? item.seconds * 1000 : 0)) / 60000)
  const next = items[i + 1]

  return (
    <div className="str" data-phase={phase} data-paused={paused || undefined}>
      <header className="str-head">
        <div className="str-head-row">
          <div className="str-head-text">
            <h1>Stretch</h1>
            <span className="str-meta num">{i + 1} of {items.length} · {minsLeft} min left</span>
          </div>
          <button className="btn sm str-finish" onClick={() => setI(items.length)}>Finish</button>
        </div>
        <SetMarks groups={[items.map((x, n) => (x.done ? 'done' : n === i ? 'active' : 'todo'))]} />
      </header>

      <section className="str-stage" aria-label="Current stretch">
        <div className="str-title" key={i}>
          <p className="str-where">{s ? POSITION[s.position] : 'Sit or lie down'}</p>
          <h2>{item.name}</h2>
        </div>

        <div className="str-clock" role="timer" aria-label={`${label}, ${secsLeft} seconds left`}>
          <svg viewBox="0 0 240 240" aria-hidden="true">
            <circle className="str-track" cx="120" cy="120" r={R} />
            <circle className="str-ring" cx="120" cy="120" r={R} strokeDasharray={C} strokeDashoffset={C * (elapsed / span)} />
            {twoSides && <line className="str-notch" x1={120 - R - 10} y1="120" x2={120 - R + 10} y2="120" />}
          </svg>
          <span className="str-clock-in">
            <span className="str-secs num">{secsLeft >= 60 ? fmtDuration(secsLeft) : secsLeft}</span>
            <span className="str-label" key={label} data-switch={switching || undefined}>{label}</span>
          </span>
        </div>
        <p className="str-sr" role="status">{announce}</p>

        <p className="str-cue" key={`cue-${i}`}>{item.cue}</p>
        {next && <p className="str-next small"><span className="muted">Next</span> <b>{next.name}</b> <span className="muted num">{extraTime(next)}</span></p>}
      </section>

      <div className="str-dock">
        <button className="btn str-skip" onClick={() => go(i + 1)}><SkipForward size={18} aria-hidden="true" /> Skip</button>
        <button className="btn primary str-pause" onClick={() => { setNow(Date.now()); setClock(paused ? { endsAt: Date.now() + clock.left } : { left }) }}>
          {paused ? <><Play size={18} fill="currentColor" aria-hidden="true" /> Resume</> : <><Pause size={18} fill="currentColor" aria-hidden="true" /> Pause</>}
        </button>
      </div>
    </div>
  )
}
