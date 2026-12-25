import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeftRight, Check, ChevronDown, Dumbbell, Minus, Pencil, Plus, RotateCcw, SkipForward, X } from 'lucide-react'
import type { AppState, Profile, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { rankedReplacements } from '../lib/generator'
import { freeWeightOptions, isMachineLike, withLoad, type FreeWeightOption } from '../lib/freeweight'
import { actions } from '../lib/store'
import { describePlates } from '../lib/plates'
import { bestSet, beats } from '../lib/pr'
import { doneSets, lastNote } from '../lib/stats'
import { SWITCH_SEC } from '../lib/supersets'
import { describeRamp, rampSets } from '../lib/warmup'
import { extraTime } from '../lib/mobility'
import { displayWeight, fmtWeight, toKg } from '../lib/units'
import './session.css'
import { setMachinesBusy, useMachinesBusy } from './busy'
import { Dock, fmtDuration, NumField, Notice, Seg, Sheet } from './kit'
import { MuscleThumb } from './MuscleMap'
import { PlateStack, platesText } from './plate'
import { useWakeLock } from '../lib/wakelock'

/** The second line under a one-tap option: its load and any snap note. */
function optionLine(o: FreeWeightOption, unit: Profile['unit']): string {
  if (o.exercise.equipment === 'Bodyweight') return 'Bodyweight · can be a bigger jump'
  const load = o.load > 0 ? fmtWeight(o.load, unit) : 'Pick a load'
  const note = o.capped ? ' · capped at your heaviest dumbbell' : o.floored ? ' · raised to your lightest dumbbell' : ''
  return `${o.exercise.equipment} · ${load}${note}`
}

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [active])
  return now
}

export function Session({ state, profile, onDone }: { state: AppState; profile: Profile; onDone: (saved: boolean) => void }) {
  const cur = state.current as WorkoutRecord
  const [rest, setRest] = useState<{ end: number; total: number } | null>(null)
  const [swapIdx, setSwapIdx] = useState<number | null>(null)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [feedback, setFeedback] = useState<WorkoutRecord['feedback']>('about-right')
  const [hintsOpen, setHintsOpen] = useState<Record<number, boolean>>({})
  const [reopened, setReopened] = useState<Record<number, boolean>>({})
  const [moreOpen, setMoreOpen] = useState<Record<number, boolean>>({})
  const pendingScroll = useRef(false)
  const now = useNow(true)
  useWakeLock(true)

  const totalSets = cur.exercises.reduce((n, e) => n + (e.skipped ? 0 : e.performed.length), 0)
  const done = cur.exercises.reduce((n, e) => n + (e.skipped ? 0 : doneSets(e).length), 0)
  const elapsed = Math.floor((now - cur.startedAt) / 1000)
  const remaining = rest ? Math.max(0, Math.ceil((rest.end - now) / 1000)) : 0
  useEffect(() => { if (rest && now >= rest.end + 4000) setRest(null) }, [now, rest])
  // A short buzz when rest ends (phones that support it), so the timer works with the screen face-down.
  const restOver = !!rest && remaining === 0
  useEffect(() => { if (restOver) navigator.vibrate?.([200, 100, 200]) }, [restOver])

  const swapList = useMemo(
    () => (swapIdx === null ? [] : rankedReplacements(cur.exercises[swapIdx], cur.exercises, profile, cur.setup)),
    [swapIdx, cur, profile],
  )
  const unit = profile.unit
  const [noMatch, setNoMatch] = useState<number | null>(null)
  const takenOptions = useMemo(() => {
    if (swapIdx === null) return []
    const r = freeWeightOptions(cur.exercises[swapIdx], cur.exercises, profile, cur.setup)
    return r.kind === 'options' ? r.options : []
  }, [swapIdx, cur, profile])

  // Swap in a free-weight option, then set its converted load on every set not yet done.
  const [askBusyId, setAskBusyId] = useState<string | null>(null)
  const applyOption = (ei: number, o: FreeWeightOption) => {
    const from = cur.exercises[ei].exerciseId
    actions.swap(ei, o.exercise)
    // Never write a 0 load on a weighted exercise: fall back to the converted load, else keep the planned one.
    const bw = o.exercise.equipment === 'Bodyweight'
    const load = bw ? o.load : o.load > 0 ? o.load : o.converted
    if (bw || load > 0) actions.patchCurrent(r => {
      const ni = r.exercises.findIndex(e => e.exerciseId === o.exercise.id && e.swappedFrom === from)
      if (ni >= 0) r.exercises[ni] = withLoad(r.exercises[ni], load)
    })
    setAskBusyId(o.exercise.id)
    setNoMatch(null)
    setSwapIdx(null)
  }
  const busy = useMachinesBusy(cur.id)
  const machineTaken = (ei: number) => {
    const r = freeWeightOptions(cur.exercises[ei], cur.exercises, profile, cur.setup)
    if (r.kind === 'options') applyOption(ei, r.options[0])
    else { setNoMatch(ei); setSwapIdx(ei) }
  }

  // The active exercise is the first one that is not skipped and still has an undone set; its first undone set is the active set.
  // In a superset, when the partner has fewer done sets the partner's next set is active, so A1, B1, A2, B2 run in order.
  const firstOpen = cur.exercises.findIndex(e => !e.skipped && e.performed.some(x => !x.done))
  const partnerIdx = firstOpen < 0 || cur.exercises[firstOpen].pair === undefined ? -1
    : cur.exercises.findIndex((e, i) => i !== firstOpen && e.pair === cur.exercises[firstOpen].pair && !e.skipped && e.performed.some(x => !x.done))
  const activeEx = partnerIdx >= 0 && doneSets(cur.exercises[partnerIdx]).length < doneSets(cur.exercises[firstOpen]).length ? partnerIdx : firstOpen
  const activeSet = activeEx < 0 ? -1 : cur.exercises[activeEx].performed.findIndex(x => !x.done)
  // The set in hand. Its button lives in the dock, so ticking it never needs a scroll.
  const tickSet = (ei: number, si: number) => {
    const we = cur.exercises[ei]
    const wasDone = we.performed[si].done
    actions.toggleDone(ei, si)
    if (wasDone) { setRest(null); return }
    pendingScroll.current = true
    const pairFirst = we.pair !== undefined && cur.exercises[ei + 1]?.pair === we.pair
    const sec = pairFirst ? SWITCH_SEC : we.restSec
    setRest({ end: Date.now() + sec * 1000, total: sec })
  }
  const shiftRest = (sec: number) => setRest(r => r && { end: Math.max(Date.now(), r.end + sec * 1000), total: Math.max(1, r.total + sec) })
  // After a tick the page stays put, unless the next set's name or steppers are under the head or the dock.
  useEffect(() => {
    if (!pendingScroll.current) return
    pendingScroll.current = false
    // Measure once a finished card above has folded, or the target is wrong.
    const t = setTimeout(() => {
      const el = document.querySelector('[data-active-set="true"]')
      const card = el?.closest('.ss-card')
      const reps = el?.querySelectorAll('.set-adj')[1]
      if (!card || !reps) return
      const head = document.querySelector('.ss-head')
      const top = head && getComputedStyle(head).position === 'sticky' ? head.getBoundingClientRect().bottom : 0
      const bottom = document.querySelector('.dock')?.getBoundingClientRect().top ?? window.innerHeight
      if (card.getBoundingClientRect().top >= top && reps.getBoundingClientRect().bottom <= bottom) return
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      card.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' })
    }, 260)
    return () => clearTimeout(t)
  }, [activeEx, activeSet, done])
  // A tap focuses the field before the keyboard opens, and nothing moves it again when the keyboard or the dock
  // then covers it. Both publish their height on the root's style, so watch that.
  useEffect(() => {
    const root = document.documentElement
    const heights = () => `${root.style.getPropertyValue('--kb')} ${root.style.getPropertyValue('--dock-h')}`
    let last = heights()
    const watch = new MutationObserver(() => {
      const next = heights()
      if (next === last) return
      last = next
      // Only with the keyboard up: closing it must leave the page where it is.
      if (!(parseFloat(root.style.getPropertyValue('--kb')) > 0)) return
      const field = document.activeElement
      if (field?.matches('.ss-page input:not([type="checkbox"]), .ss-page select')) field.scrollIntoView({ block: 'nearest' })
    })
    watch.observe(root, { attributeFilter: ['style'] })
    return () => watch.disconnect()
  }, [])
  const liveEx = cur.exercises.filter(e => !e.skipped)
  const where = activeEx < 0 ? 'All sets done' : `exercise ${liveEx.indexOf(cur.exercises[activeEx]) + 1} of ${liveEx.length}`
  const nextSet = activeEx < 0 ? null : cur.exercises[activeEx].performed[activeSet]

  // Warm-up drills sit above the first lift. They fold to one row once ticked off, skipped, or the lifting has started;
  // nothing waits on them. extras keep their stored order, so each row toggles by its index there.
  const indexed = (cur.extras ?? []).map((x, i) => ({ x, i }))
  const warm = indexed.filter(w => w.x.kind === 'warmup')
  const after = indexed.filter(w => w.x.kind !== 'warmup')
  const [warmSkipped, setWarmSkipped] = useState(false)
  const [warmOpen, setWarmOpen] = useState<boolean | null>(null)
  const warmDone = warm.filter(w => w.x.done).length
  const autoFold = warmSkipped || warmDone === warm.length || done > 0
  const warmFolded = warmOpen === null ? autoFold : !warmOpen
  // A fresh session opens at the warm-up; once a set is done, the scroll to the active set (above) takes over.
  useEffect(() => {
    if (warm.length && !warmFolded && done === 0) document.querySelector('.ss-warm')?.scrollIntoView({ block: 'start' })
  }, []) // on opening only

  return (
    <>
      <div className="ss-head">
        <div className="ss-head-in">
          <div className="ss-head-row">
            <div className="ss-head-text">
              <h2>{cur.name}</h2>
              <p className="ss-meta">{done}/{totalSets} sets · {fmtDuration(elapsed)} · {where}</p>
            </div>
            <button className="btn ss-finish" onClick={() => document.getElementById('wrap-up')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>Finish</button>
          </div>
          <div className="ss-progress" role="progressbar" aria-valuemin={0} aria-valuemax={totalSets} aria-valuenow={done} aria-label="Sets completed">
            <i style={{ width: `${totalSets ? Math.round((done / totalSets) * 100) : 0}%` }} />
          </div>
        </div>
      </div>

      {(nextSet || rest) && (
        <Dock>
          <div className="ss-dock">
            {rest && (
              <div className="ss-rest">
                <div className="ss-rest-row">
                  <span className="ss-count num" role="timer" aria-label="Rest timer">{remaining > 0 ? fmtDuration(remaining) : 'Go'}</span>
                  <button type="button" className="btn ss-rest-btn" aria-label="Minus 15 seconds" onClick={() => shiftRest(-15)}>−15s</button>
                  <button type="button" className="btn ss-rest-btn" aria-label="Plus 15 seconds" onClick={() => shiftRest(15)}>+15s</button>
                  <button type="button" className="btn ss-rest-btn ss-dismiss" aria-label="Dismiss rest timer" onClick={() => setRest(null)}><X size={20} aria-hidden="true" /></button>
                </div>
                <div className="ss-dock-bar"><i style={{ width: `${Math.min(100, (1 - remaining / Math.max(1, rest.total)) * 100)}%` }} /></div>
              </div>
            )}
            {nextSet && <button type="button" className="check set-go" aria-pressed={nextSet.done} aria-label={`Complete set ${activeSet + 1}`} onClick={() => tickSet(activeEx, activeSet)}><Check size={22} strokeWidth={3} aria-hidden="true" /><span aria-hidden="true">Complete set {activeSet + 1}</span></button>}
          </div>
        </Dock>
      )}

      <div className="stack-lg ss-page">

      {warm.length > 0 && (
        <section className="panel ss-warm" aria-labelledby="ss-warm-h" data-folded={warmFolded ? 'true' : undefined}>
          <div className="ss-warm-head">
            <div className="ss-warm-title">
              <h2 id="ss-warm-h">Warm-up</h2>
              <p className="ss-warm-meta">{!warmFolded
                ? `${warm.length} drills · about ${Math.max(1, Math.round(warm.reduce((t, w) => t + w.x.seconds, 0) / 60))} min`
                : warmDone === warm.length ? <><Check size={16} strokeWidth={3} aria-hidden="true" className="ss-done-ic" />All {warm.length} done</>
                : warmDone > 0 ? `${warmDone} of ${warm.length} done` : warmSkipped ? 'Skipped' : 'None ticked'}</p>
            </div>
            {warmFolded
              ? <button type="button" className="btn ss-warm-btn" aria-expanded="false" aria-label="Show warm-up" onClick={() => setWarmOpen(true)}>Show<ChevronDown size={16} aria-hidden="true" /></button>
              : autoFold
                ? <button type="button" className="btn ss-warm-btn" aria-expanded="true" aria-controls="ss-warm-list" aria-label="Hide warm-up" onClick={() => setWarmOpen(false)}>Hide<ChevronDown size={16} aria-hidden="true" className="ss-warm-chev-up" /></button>
                : <button type="button" className="btn ss-warm-btn" onClick={() => { setWarmSkipped(true); setWarmOpen(null) }}><SkipForward size={16} aria-hidden="true" />Skip warm-up</button>}
          </div>
          {/* Folded drills are not rendered, and the rows are not .check-row: e2e ticks every .check-row input after the sets. */}
          {!warmFolded && (
            <div id="ss-warm-list">
              {warm.map(({ x, i }) => (
                <label key={x.id} className="ss-warm-row">
                  <input type="checkbox" checked={x.done} onChange={() => actions.toggleExtra(i)} />
                  <span className="grow"><b>{x.name}</b><span className="muted small ss-warm-cue"><span className="ss-x-time">{extraTime(x)}.</span> {x.cue}</span></span>
                </label>))}
            </div>
          )}
        </section>
      )}

      {busy && (
        <div className="ss-busy">
          <button type="button" className="btn ss-busy-btn" aria-pressed={busy} onClick={() => { setMachinesBusy(cur.id, !busy); setAskBusyId(null) }}><Dumbbell size={18} aria-hidden="true" />Machines busy</button>
          <p className="muted xs">{busy ? 'Later machine and cable exercises offer a dumbbell version. Nothing swaps on its own.' : 'Offer dumbbell versions of the machine exercises still to come.'}</p>
        </div>
      )}

      {cur.exercises.map((we, ei) => {
        const ex = BY_ID[we.exerciseId]
        const hold = !!ex?.hold
        const first = we.planned[0]
        const ramp = ex && !we.skipped && first && we.performed.every(x => !x.done) && (we.role === 'lead' || we.role === 'compound') ? rampSets(ex, first.weight, profile) : []
        const plates = ex?.equipment === 'Barbell' && first?.weight > 0 ? describePlates(first.weight, profile.unit) : null
        const best = first && first.weight > 0 ? bestSet(state.history, we.exerciseId) : null
        const prevNote = lastNote(state.history, we.exerciseId)
        const hintParts = [
          ramp.length > 0 ? `Warm up: ${describeRamp(ramp, profile)}` : null,
          plates,
          best && first ? `Best so far ${fmtWeight(best.weight, unit)} × ${best.reps}` : null,
        ].filter((t): t is string => !!t)
        const finished = !we.skipped && we.performed.length > 0 && we.performed.every(x => x.done)
        // Only the exercise in hand is open; finished and upcoming ones fold to one row until tapped.
        const upcoming = !we.skipped && !finished && ei !== firstOpen && ei !== activeEx
        const collapsed = (finished || upcoming) && !reopened[ei]
        const doneFold = collapsed && finished
        const topLoad = Math.max(0, ...we.performed.map(x => x.weight))
        const summary = `${we.performed.length} × ${we.performed[0]?.reps ?? 0}${hold ? ' s' : ''}${topLoad > 0 ? ` · ${fmtWeight(topLoad, unit)}` : ''}`
        const inFocus = ei === activeEx
        const hint = (hintParts.length > 0 || !!we.why) && !we.skipped && (
          <button type="button" className="ss-hint" aria-expanded={!!hintsOpen[ei]} onClick={() => setHintsOpen(h => ({ ...h, [ei]: !h[ei] }))}>
            <span className="ss-hint-text">{hintsOpen[ei] ? [we.why, ...hintParts].filter((t): t is string => !!t).map((t, i) => <span key={i}>{t}</span>) : <span>Why this weight and warm-up sets</span>}</span>
            <ChevronDown size={16} aria-hidden="true" className="ss-hint-chev" />
          </button>
        )
        const bwJump = !!we.swappedFrom && ex?.equipment === 'Bodyweight' && isMachineLike(BY_ID[we.swappedFrom])
        const offer = busy && isMachineLike(ex) && !we.skipped && !doneFold && we.performed.every(x => !x.done)
          ? (() => { const r = freeWeightOptions(we, cur.exercises, profile, cur.setup); return r.kind === 'options' ? r.options[0] : null })()
          : null
        const wStep = unit === 'lb' ? 5 : 2.5
        return (
          <section key={we.exerciseId + ei} className={`panel ss-card ${ei === activeEx ? 'ss-card-active' : ''} ${doneFold ? 'ss-card-done' : ''} ${collapsed && upcoming ? 'ss-card-next' : ''} ${we.skipped ? 'ex-skipped' : ''}`} aria-label={we.name}>
            <div className="ss-ex-head">
              {ex && !(collapsed && upcoming) && <MuscleThumb className="ss-thumb" muscle={ex.muscle} secondary={ex.secondary} />}
              <div className="ss-ex-title">
                <h3>{we.name}</h3>
                <div className="ss-sub">
                  {we.pair !== undefined && !(collapsed && upcoming) && <span className="tag pair-tag">Superset</span>}
                  {best && first && beats(best, first.weight, first.reps) && !(collapsed && upcoming) && <span className="tag ok">PR target</span>}
                  {doneFold && <span className="ss-done-sum"><Check size={16} strokeWidth={3} aria-hidden="true" className="ss-done-ic" />{summary}</span>}
                  {!doneFold && !(inFocus && !we.skipped) && <span className="ss-target">{we.swappedFrom ? 'Swapped in · ' : ''}{we.skipped ? 'Skipped' : we.planned.length ? `Target ${we.planned[0].reps}${hold ? ' s' : ' reps'}${we.planned[0].weight > 0 ? ` @ ${fmtWeight(we.planned[0].weight, unit)}` : ''}` : 'Sets done before the swap'}</span>}
                </div>
                {upcoming && <button type="button" className="ss-open" aria-expanded={!collapsed} onClick={() => setReopened(r => ({ ...r, [ei]: !r[ei] }))}>{collapsed ? 'Show sets' : 'Hide sets'}<ChevronDown size={16} aria-hidden="true" /></button>}
              </div>
              <div className="ss-actions" hidden={collapsed && upcoming}>
                {doneFold && <button className="icon-btn" aria-label={`Edit ${we.name}`} onClick={() => setReopened(r => ({ ...r, [ei]: true }))}><Pencil size={18} /></button>}
                {!we.skipped && !doneFold && <button className="icon-btn" aria-label={`Swap ${we.name}`} onClick={() => setSwapIdx(ei)}><ArrowLeftRight size={18} /></button>}
                {!doneFold && <button className="icon-btn" aria-label={we.skipped ? `Restore ${we.name}` : `Skip ${we.name}`} onClick={() => actions.skipExercise(ei, !we.skipped)}>
                  {we.skipped ? <RotateCcw size={18} /> : <SkipForward size={18} />}
                </button>}
              </div>
            </div>
            {askBusyId === we.exerciseId && !!we.swappedFrom && !busy && !collapsed && (
              <div className="ss-ask">
                <Notice tone="info">
                  <span className="ss-busy-ask">
                    <span>Machine taken for the rest of today?</span>
                    <span className="ss-busy-ask-btns">
                      <button type="button" className="btn sm" onClick={() => { setMachinesBusy(cur.id, true); setAskBusyId(null) }}>Yes, for today</button>
                      <button type="button" className="btn quiet sm" onClick={() => setAskBusyId(null)}>Not now</button>
                    </span>
                  </span>
                </Notice>
              </div>
            )}
            {isMachineLike(ex) && !we.skipped && !collapsed && !offer && !(inFocus && !moreOpen[ei]) && (
              <div className="ss-taken">
                <button type="button" className="btn quiet ss-taken-btn" aria-label={`Machine taken: ${we.name}`} onClick={() => machineTaken(ei)}><Dumbbell size={18} aria-hidden="true" />Machine taken</button>
              </div>
            )}
            {offer && (
              <div className="ss-offer">
                <span className="ss-offer-text">{offer.exercise.name}{offer.exercise.equipment !== 'Bodyweight' && offer.load > 0 ? `, ${fmtWeight(offer.load, unit)}` : ''}{offer.exercise.equipment === 'Bodyweight' && <span className="muted xs ss-offer-sub">Bodyweight · can be a bigger jump</span>}</span>
                <button type="button" className="btn sm ss-offer-btn" aria-label={`Use it: ${offer.exercise.name} instead of ${we.name}`} onClick={() => applyOption(ei, offer)}>Use it</button>
              </div>
            )}
            {bwJump && !we.skipped && !collapsed && <p className="muted xs ss-bw-note">Bodyweight can be a bigger jump than the machine. Start easy.</p>}
            <div className="ss-body" data-collapsed={collapsed ? 'true' : undefined}><div className="ss-body-in">
            {!inFocus && hint}
            {!we.skipped && (
              <>
                <div className="set head" aria-hidden="true" hidden={inFocus}><span>Set</span><span style={{ textAlign: 'center' }}>{ex?.equipment === 'Bodyweight' ? `+${unit}` : unit}</span><span style={{ textAlign: 'center' }}>{hold ? 'Sec' : 'Reps'}</span><span style={{ textAlign: 'center' }}>RIR</span><span /></div>
                {inFocus && we.performed.some(x => x.done) && (
                  <div className="ss-done-line">
                    <Check size={16} strokeWidth={3} aria-hidden="true" className="ss-done-ic" />
                    {we.performed.map((s, si) => s.done && (
                      <button type="button" className="ss-undo" key={si} aria-pressed="true" aria-label={`Undo set ${si + 1}`} onClick={() => tickSet(ei, si)}>
                        <span>{s.weight > 0 ? `${displayWeight(s.weight, unit)} × ` : ''}{s.reps}{hold ? ' s' : ''}{s.rir !== undefined && <small>{s.rir === 4 ? '4+' : s.rir} left</small>}</span>
                        <RotateCcw size={14} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                )}
                {we.performed.map((s, si) => {
                  const isActive = inFocus && si === activeSet
                  if (inFocus && !isActive) return null
                  const stepW = (dir: 1 | -1) => actions.logSet(ei, si, { weight: toKg(Math.max(0, Math.round((displayWeight(s.weight, unit) + dir * wStep) * 100) / 100), unit) })
                  const stepR = (dir: 1 | -1) => actions.logSet(ei, si, { reps: Math.min(1000, Math.max(0, s.reps + dir)) })
                  if (isActive) return (
                    <div className="set-active" key={si} data-active-set="true">
                      <div className="set-active-head"><b>Set {si + 1} of {we.performed.length}</b>{best && !hold && <span>Best {fmtWeight(best.weight, unit)} × {best.reps}</span>}</div>
                      <div className="set-adj">
                        <button type="button" className="set-step" aria-label={`Minus ${wStep} ${unit}, set ${si + 1}`} onClick={() => stepW(-1)}><Minus size={22} aria-hidden="true" /></button>
                        <div className="set-val">
                          <NumField className="set-xl" label={`Set ${si + 1} weight`} value={displayWeight(s.weight, unit)} step={wStep} onCommit={n => actions.logSet(ei, si, { weight: toKg(n, unit) })} />
                          <span className="set-unit" aria-hidden="true">{ex?.equipment === 'Bodyweight' ? `+${unit}` : unit}</span>
                        </div>
                        <button type="button" className="set-step" aria-label={`Plus ${wStep} ${unit}, set ${si + 1}`} onClick={() => stepW(1)}><Plus size={22} aria-hidden="true" /></button>
                      </div>
                      {ex?.equipment === 'Barbell' && s.weight > 0 && platesText(s.weight, unit) && (
                        <div className="set-plates"><PlateStack totalKg={s.weight} unit={unit} size="lg" /><span>{platesText(s.weight, unit)}</span></div>
                      )}
                      <div className="set-adj">
                        <button type="button" className="set-step" aria-label={`Minus 1 ${hold ? 'second' : 'rep'}, set ${si + 1}`} onClick={() => stepR(-1)}><Minus size={22} aria-hidden="true" /></button>
                        <div className="set-val">
                          <NumField className="set-lg" label={`Set ${si + 1} ${hold ? 'seconds' : 'reps'}`} value={s.reps} max={1000} onCommit={n => actions.logSet(ei, si, { reps: Math.round(n) })} />
                          <span className="set-unit" aria-hidden="true">{hold ? 'sec' : 'reps'}</span>
                        </div>
                        <button type="button" className="set-step" aria-label={`Plus 1 ${hold ? 'second' : 'rep'}, set ${si + 1}`} onClick={() => stepR(1)}><Plus size={22} aria-hidden="true" /></button>
                      </div>
                      <p className="set-rir-label" aria-hidden="true">Reps left in the tank <span>(optional)</span></p>
                      <Seg label={`Set ${si + 1} reps in reserve`} value={s.rir ?? -1}
                        onChange={v => actions.logSet(ei, si, { rir: v === s.rir ? undefined : v })}
                        options={[0, 1, 2, 3, 4].map(n => ({ value: n, label: n === 4 ? '4+' : String(n) }))} />
                    </div>
                  )
                  return (
                    <div className="set" key={si} data-done={s.done}>
                      <span className="setno">{si + 1}</span>
                      <NumField label={`Set ${si + 1} weight`} value={displayWeight(s.weight, unit)} step={wStep}
                        onCommit={n => actions.logSet(ei, si, { weight: toKg(n, unit) })} />
                      <NumField label={`Set ${si + 1} ${hold ? 'seconds' : 'reps'}`} value={s.reps} max={1000} onCommit={n => actions.logSet(ei, si, { reps: Math.round(n) })} />
                      <select className="input rir" aria-label={`Set ${si + 1} reps in reserve`} value={s.rir ?? ''} onChange={e => actions.logSet(ei, si, { rir: e.target.value === '' ? undefined : Number(e.target.value) })}>
                        <option value="">–</option><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4+</option>
                      </select>
                      <button className="check" aria-pressed={s.done} aria-label={s.done ? `Undo set ${si + 1}` : `Complete set ${si + 1}`} onClick={() => tickSet(ei, si)}><Check size={20} strokeWidth={3} aria-hidden="true" /></button>
                    </div>
                  )
                })}
                {inFocus && (() => {
                  const later = we.performed.filter((x, i) => !x.done && i !== activeSet)
                  if (!later.length) return null
                  const same = later.every(x => x.weight === later[0].weight && x.reps === later[0].reps)
                  const one = (x: (typeof later)[number]) => `${x.weight > 0 ? `${fmtWeight(x.weight, unit)} × ` : ''}${x.reps}${hold ? ' s' : ''}`
                  return <p className="ss-later">Then {same ? `${later.length} more · ${one(later[0])}` : later.map(one).join(', ')}</p>
                })()}
                {inFocus && hint}
                {inFocus && (
                  <button type="button" className="ss-more" aria-expanded={!!moreOpen[ei]} onClick={() => setMoreOpen(m => ({ ...m, [ei]: !m[ei] }))}>More<ChevronDown size={16} aria-hidden="true" className={moreOpen[ei] ? 'ss-more-up' : undefined} /></button>
                )}
                <div className="ss-more-body" hidden={inFocus && !moreOpen[ei]}>
                <div style={{ padding: 'var(--s2) var(--s4) 0' }}>
                  <input type="text" className="note" maxLength={120} aria-label={`Note for ${we.name}`} placeholder={prevNote ? `Last time: ${prevNote}` : 'Note for next time (seat height, grip…)'} value={we.note ?? ''} onChange={e => actions.setNote(ei, e.target.value)} />
                </div>
                <div className="row" style={{ padding: 'var(--s2) var(--s4) var(--s3)' }}>
                  <button className="btn quiet sm" onClick={() => actions.addSet(ei)}><Plus size={16} /> Add set</button>
                  {we.performed.length > 1 && <button className="btn quiet sm" onClick={() => actions.removeSet(ei, we.performed.length - 1)}>Remove last</button>}
                </div>
                </div>
              </>
            )}
            </div></div>
          </section>
        )
      })}

      {after.length > 0 && (
        <section className="panel ss-fin" aria-label="Finisher and cool-down">
          <h2 className="ss-fin-h">After the lifting</h2>
          {after.map(({ x, i }) => (
            <label key={x.id} className="check-row">
              <input type="checkbox" checked={x.done} onChange={() => actions.toggleExtra(i)} />
              <span className="grow"><b>{x.name}</b><span className="muted small ss-fin-cue"><span className="ss-x-time">{extraTime(x)}.</span> {x.cue}</span></span>
            </label>))}
        </section>
      )}

      <section id="wrap-up" className="panel pad stack ss-wrap" aria-label="Finish workout">
        <h2>Wrap up</h2>
        {done === 0
          ? <Notice tone="info"><span>No sets are marked done yet. Finishing now discards this workout and keeps your place in the plan.</span></Notice>
          : <p className="ss-wrap-sum"><b>{done} {done === 1 ? 'set' : 'sets'}</b> in {Math.max(1, Math.round(elapsed / 60))} min. How did it feel?</p>}
        <Seg label="How did it feel" value={feedback ?? 'about-right'} onChange={setFeedback}
          options={[{ value: 'too-much', label: 'Too much' }, { value: 'about-right', label: 'About right' }, { value: 'too-little', label: 'Too little' }]} />
        <button className="btn primary block" onClick={() => { actions.finish(feedback); onDone(done > 0) }}>{done === 0 ? 'Discard workout' : 'Save workout'}</button>
        {!confirmCancel
          ? <button className="btn quiet ss-cancel" onClick={() => setConfirmCancel(true)}>Cancel workout</button>
          : <div className="row ss-cancel-row"><button className="btn danger grow" onClick={() => { actions.cancel(); onDone(false) }}>Yes, throw it away</button><button className="btn grow" onClick={() => setConfirmCancel(false)}>Keep going</button></div>}
      </section>

      </div>

      <Sheet open={swapIdx !== null} onClose={() => { setSwapIdx(null); setNoMatch(null) }} title="Swap exercise">
        {swapIdx !== null && noMatch === swapIdx && <div className="ss-sheet-note"><Notice tone="info"><span>No close free-weight match. Pick any swap instead.</span></Notice></div>}
        {takenOptions.length > 0 && swapIdx !== null && (
          <>
          <p className="ss-taken-h" id="ss-taken-h">Machine taken? Swap to:</p>
          <ul className="list ss-taken-list" aria-labelledby="ss-taken-h">{takenOptions.map((o, i) => (
            <li key={o.exercise.id}><button className="k-swap-row ss-taken-row" onClick={() => applyOption(swapIdx, o)}>
              <MuscleThumb muscle={o.exercise.muscle} secondary={o.exercise.secondary} />
              <span className="k-swap-text"><span className="ex-name">{o.exercise.name}</span><span className="ex-meta">{optionLine(o, unit)}</span></span><span className="tag k-swap-tag">{i === 0 ? 'Best fit' : 'Option'}</span>
            </button></li>))}</ul>
          </>
        )}
        {swapList.length === 0
          ? <p className="muted">No other exercise for this muscle fits your gear. Add equipment in Settings.</p>
          : <ul className="list">{swapList.map(r => (
            <li key={r.id}><button className="ex-row k-swap-row" onClick={() => { actions.swap(swapIdx as number, r); setNoMatch(null); setSwapIdx(null) }}>
              <MuscleThumb muscle={r.muscle} secondary={r.secondary} />
              <span className="k-swap-text"><span className="ex-name">{r.name}</span><span className="ex-meta">{r.equipment} · {r.cue}</span></span><span className="tag k-swap-tag">{r.tier}</span>
            </button></li>))}</ul>}
      </Sheet>
    </>
  )
}
