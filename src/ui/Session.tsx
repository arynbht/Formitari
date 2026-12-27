import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowLeftRight, Check, ChevronDown, Dumbbell, Pencil, Plus, RotateCcw, SkipForward } from 'lucide-react'
import type { AppState, Profile, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { rankedReplacements } from '../lib/swaps'
import { freeWeightOptions, isMachineLike, withLoad, type FreeWeightOption } from '../lib/freeweight'
import { actions } from '../lib/store'
import { describePlates } from '../lib/plates'
import { bestSet, beats } from '../lib/pr'
import { clearRest, restView, startRest, useRest } from '../lib/rest'
import { positionOf, progressOf, restAfter, setInHand } from '../lib/session'
import { lastNote } from '../lib/stats'
import { describeRamp, rampSets } from '../lib/warmup'
import { extraTime } from '../lib/mobility'
import { displayWeight, fmtWeight, toKg } from '../lib/units'
import './session.css'
import { setMachinesBusy, useMachinesBusy } from './busy'
import { fmtDuration, NumField, Notice, Seg, Sheet } from './kit'
import { MuscleThumb } from './MuscleMap'
import { useWakeLock } from '../lib/wakelock'
import { WorkoutDock } from './workout/RestTimer'
import { SetPanel } from './workout/SetPanel'
import { MorePanel } from './workout/MorePanel'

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

/** The keyboard and the dock above it leave little room: the field being typed in goes up under the head. */
function useFieldInView() {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current, vv = window.visualViewport
    if (!el || !vv) return
    const reveal = () => requestAnimationFrame(() => {
      const field = document.activeElement
      if (!document.documentElement.hasAttribute('data-kb') || !(field instanceof HTMLInputElement) || !el.contains(field)) return
      // In a sheet, the sheet stands on the keyboard and scrolls itself.
      if (field.closest('dialog')) { field.scrollIntoView({ block: 'nearest' }); return }
      const head = el.querySelector('.ss-head')?.getBoundingClientRect().bottom ?? 0
      const dock = el.querySelector('.ss-dock')?.getBoundingClientRect().top ?? window.innerHeight
      const box = field.getBoundingClientRect()
      if (box.top < head || box.bottom > dock) window.scrollBy(0, box.top - head - 8)
    })
    vv.addEventListener('resize', reveal)
    el.addEventListener('focusin', reveal)
    return () => { vv.removeEventListener('resize', reveal); el.removeEventListener('focusin', reveal) }
  }, [])
  return root
}

export function Session({ state, profile, onDone }: { state: AppState; profile: Profile; onDone: (saved: boolean) => void }) {
  const cur = state.current as WorkoutRecord
  const [swapIdx, setSwapIdx] = useState<number | null>(null)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [feedback, setFeedback] = useState<WorkoutRecord['feedback']>('about-right')
  const [hintsOpen, setHintsOpen] = useState<Record<number, boolean>>({})
  const [reopened, setReopened] = useState<Record<number, boolean>>({})
  const [moreOpen, setMoreOpen] = useState(false)
  // The head is bare over the muscle, and takes the room's colour once the page moves under it.
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const read = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', read, { passive: true })
    return () => window.removeEventListener('scroll', read)
  }, [])
  const pendingScroll = useRef(false)
  const root = useFieldInView()
  const now = useNow(true)
  useWakeLock(true)

  const { done, total: totalSets } =progressOf(cur.exercises)
  const elapsed = Math.floor((now - cur.startedAt) / 1000)
  const rest = restView(useRest(), now)
  // A short buzz when rest ends (phones that support it), so the timer works with the screen face-down.
  const restOver = rest?.remaining === 0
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
    // For the exercise in hand, the question that follows is in More.
    if (ei === activeEx && !busy) setMoreOpen(true)
    setNoMatch(null)
    setSwapIdx(null)
  }
  const busy = useMachinesBusy(cur.id)
  const machineTaken = (ei: number) => {
    const r = freeWeightOptions(cur.exercises[ei], cur.exercises, profile, cur.setup)
    if (r.kind === 'options') applyOption(ei, r.options[0])
    else { setMoreOpen(false); setNoMatch(ei); setSwapIdx(ei) }
  }

  const hand = setInHand(cur.exercises)
  const { exercise: activeEx, set: activeSet } = hand
  // After a tick, the set in hand is back on screen.
  useEffect(() => {
    if (!pendingScroll.current) return
    pendingScroll.current = false
    window.scrollTo(0, 0)
  }, [activeEx, activeSet, done])
  const at = positionOf(cur.exercises, hand)
  const where = at ? `exercise ${at.exercise} of ${at.exercises}` : 'all sets done'

  // The warm-up waits in the dock until it is ticked off, skipped or the lifting starts, then it is a row under the
  // stage; nothing waits on it. extras keep their stored order, so each row toggles by its index there.
  const indexed = (cur.extras ?? []).map((x, i) => ({ x, i }))
  const warm = indexed.filter(w => w.x.kind === 'warmup')
  const after = indexed.filter(w => w.x.kind !== 'warmup')
  const [warmSkipped, setWarmSkipped] = useState(false)
  const [warmOpen, setWarmOpen] = useState(false)
  const warmDone = warm.filter(w => w.x.done).length
  const warmPending = warm.length > 0 && !warmSkipped && warmDone < warm.length && done === 0 && !rest
  const warmStatus = warmPending
    ? `${warm.length} drills · about ${Math.max(1, Math.round(warm.reduce((t, w) => t + w.x.seconds, 0) / 60))} min`
    : warmDone === warm.length ? `All ${warm.length} done`
    : warmDone > 0 ? `${warmDone} of ${warm.length} done` : warmSkipped ? 'Skipped' : 'None ticked'
  const warmRow = warm.length > 0 && (
    <section className="ss-warm" aria-labelledby="ss-warm-h">
      <div className="ss-warm-title">
        <h2 id="ss-warm-h">Warm-up</h2>
        <p className="ss-warm-meta">{warmStatus}</p>
      </div>
      <button type="button" className="btn quiet" aria-label="Show warm-up" onClick={() => setWarmOpen(true)}>Show</button>
      {warmPending && <button type="button" className="btn quiet" aria-label="Skip warm-up" onClick={() => setWarmSkipped(true)}><SkipForward size={16} aria-hidden="true" />Skip</button>}
    </section>
  )

  const toWrapUp = () => document.getElementById('wrap-up')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const next = cur.exercises.find((e, i) => i > activeEx && !e.skipped && e.performed.some(s => !s.done))
  const nextLoad = next?.performed.find(s => !s.done)
  const nextLine = activeEx < 0 ? 'Every set is done'
    : next && nextLoad ? `Next, ${next.name}, ${next.performed.length} × ${nextLoad.reps}${nextLoad.weight > 0 ? ` at ${fmtWeight(nextLoad.weight, unit)}` : ''}`
    : 'Last exercise'
  const dock = (main: ReactNode) => <WorkoutDock rest={rest} next={nextLine} idle={warmPending ? warmRow : null}>{main}</WorkoutDock>

  const tick = (ei: number, si: number) => {
    const wasDone = cur.exercises[ei].performed[si].done
    actions.toggleDone(ei, si)
    if (!wasDone) { pendingScroll.current = true; startRest(restAfter(cur.exercises, ei)) }
    else clearRest()
  }

  const facts = (ei: number) => {
    const we = cur.exercises[ei]
    const ex = BY_ID[we.exerciseId]
    const first = we.planned[0]
    const ramp = ex && !we.skipped && first && we.performed.every(x => !x.done) && (we.role === 'lead' || we.role === 'compound') ? rampSets(ex, first.weight, profile) : []
    const best = first && first.weight > 0 ? bestSet(state.history, we.exerciseId) : null
    return {
      we, ex, first,
      ramp: ramp.length > 0 ? describeRamp(ramp, profile) : null,
      plates: ex?.equipment === 'Barbell' && first?.weight > 0 ? describePlates(first.weight, profile.unit) : null,
      best: best ? `${fmtWeight(best.weight, unit)} × ${best.reps}` : null,
      prTarget: !!(best && first && beats(best, first.weight, first.reps)),
    }
  }

  /** What the gym floor has to say about one exercise: ask about a taken machine, offer a free weight. */
  const notices = (ei: number, open: boolean, doneFold: boolean) => {
    const we = cur.exercises[ei]
    const ex = BY_ID[we.exerciseId]
    const offer = busy && isMachineLike(ex) && !we.skipped && !doneFold && we.performed.every(x => !x.done)
      ? (() => { const r = freeWeightOptions(we, cur.exercises, profile, cur.setup); return r.kind === 'options' ? r.options[0] : null })()
      : null
    const bwJump = !!we.swappedFrom && ex?.equipment === 'Bodyweight' && isMachineLike(BY_ID[we.swappedFrom])
    return (
      <>
        {askBusyId === we.exerciseId && !!we.swappedFrom && !busy && open && (
          <Notice tone="info">
            <span className="ss-busy-ask">
              <span>Machine taken for the rest of today?</span>
              <span className="ss-busy-ask-btns">
                <button type="button" className="btn sm" onClick={() => { setMachinesBusy(cur.id, true); setAskBusyId(null) }}>Yes, for today</button>
                <button type="button" className="btn quiet sm" onClick={() => setAskBusyId(null)}>Not now</button>
              </span>
            </span>
          </Notice>
        )}
        {offer && (
          <div className="ss-offer">
            <span className="ss-offer-text">{offer.exercise.name}{offer.exercise.equipment !== 'Bodyweight' && offer.load > 0 ? `, ${fmtWeight(offer.load, unit)}` : ''}{offer.exercise.equipment === 'Bodyweight' && <span className="muted xs ss-offer-sub">Bodyweight · can be a bigger jump</span>}</span>
            <button type="button" className="btn sm" aria-label={`Use it: ${offer.exercise.name} instead of ${we.name}`} onClick={() => applyOption(ei, offer)}>Use it</button>
          </div>
        )}
        {bwJump && !we.skipped && open && <p className="muted xs">Bodyweight can be a bigger jump than the machine. Start easy.</p>}
      </>
    )
  }

  const stage = () => {
    if (activeEx < 0) return dock(<button type="button" className="btn primary ss-wrap-go" onClick={toWrapUp}>Wrap up</button>)
    const { we, ex } = facts(activeEx)
    return (
      <SetPanel key={we.exerciseId + activeEx} we={we} ex={ex} ei={activeEx} si={activeSet} unit={unit}
        onTick={si => tick(activeEx, si)} onSwap={() => setSwapIdx(activeEx)} onMore={() => setMoreOpen(true)} dock={dock} />
    )
  }

  const more = () => {
    if (activeEx < 0) return null
    const { we, ex, first, ramp, best, prTarget } = facts(activeEx)
    return (
      <MorePanel we={we} ex={ex} ei={activeEx} si={activeSet} unit={unit}
        meta={`${cur.name} · ${fmtDuration(elapsed)} so far · ${done} of ${totalSets} sets done · ${where}`}
        ramp={ramp} best={best} aim={prTarget ? `${fmtWeight(first.weight, unit)} × ${first.reps}` : null}
        prevNote={lastNote(state.history, we.exerciseId)} resting={!!rest} notices={notices(activeEx, true, false)}
        onTaken={isMachineLike(ex) ? () => machineTaken(activeEx) : undefined} />
    )
  }

  /** Any exercise but the one in hand: a row, opened to type ahead or to correct. */
  const row = (ei: number) => {
    const { we, ex, first, ramp, plates, best, prTarget } = facts(ei)
    const hold = !!ex?.hold
    const prevNote = lastNote(state.history, we.exerciseId)
    const hintParts = [ramp ? `Warm up: ${ramp}` : null, plates, best ? `Best so far ${best}` : null]
    const finished = !we.skipped && we.performed.length > 0 && we.performed.every(x => x.done)
    const upcoming = !we.skipped && !finished
    const open = !we.skipped && !!reopened[ei]
    const doneFold = finished && !open
    const topLoad = Math.max(0, ...we.performed.map(x => x.weight))
    const summary = `${we.performed.length} × ${we.performed[0]?.reps ?? 0}${hold ? ' s' : ''}${topLoad > 0 ? ` · ${fmtWeight(topLoad, unit)}` : ''}`
    const wStep = unit === 'lb' ? 5 : 2.5
    return (
      <section key={we.exerciseId + ei} className={`ss-card ${we.skipped ? 'ex-skipped' : ''}`} aria-label={we.name}>
        <div className="ss-ex-head">
          {ex && <MuscleThumb className="ss-thumb" muscle={ex.muscle} secondary={ex.secondary} />}
          <div className="ss-ex-title">
            <h3>{we.name}</h3>
            <div className="ss-sub">
              {we.pair !== undefined && <span className="tag pair-tag">Superset</span>}
              {prTarget && <span className="tag ok">PR target</span>}
              {doneFold
                ? <><Check size={16} strokeWidth={3} aria-hidden="true" className="ss-done-ic" />{summary}</>
                : <span>{we.swappedFrom ? 'Swapped in · ' : ''}{we.skipped ? 'Skipped' : we.planned.length ? `Target ${first.reps}${hold ? ' s' : ' reps'}${first.weight > 0 ? ` @ ${fmtWeight(first.weight, unit)}` : ''}` : 'Sets done before the swap'}</span>}
            </div>
            {upcoming && <button type="button" className="ss-open" aria-expanded={open} onClick={() => setReopened(r => ({ ...r, [ei]: !r[ei] }))}>{open ? 'Hide sets' : 'Show sets'}<ChevronDown size={16} aria-hidden="true" /></button>}
          </div>
          <div className="ss-actions">
            {doneFold && <button type="button" className="icon-btn" aria-label={`Edit ${we.name}`} onClick={() => setReopened(r => ({ ...r, [ei]: true }))}><Pencil size={18} /></button>}
            {open && <button type="button" className="icon-btn" aria-label={`Swap ${we.name}`} onClick={() => setSwapIdx(ei)}><ArrowLeftRight size={18} /></button>}
            {(open || we.skipped) && <button type="button" className="icon-btn" aria-label={we.skipped ? `Restore ${we.name}` : `Skip ${we.name}`} onClick={() => actions.skipExercise(ei, !we.skipped)}>
              {we.skipped ? <RotateCcw size={18} /> : <SkipForward size={18} />}
            </button>}
          </div>
        </div>
        {notices(ei, open, doneFold)}
        {open && (
          <div className="ss-body">
            {isMachineLike(ex) && !finished && <button type="button" className="btn quiet sm" aria-label={`Machine taken: ${we.name}`} onClick={() => machineTaken(ei)}><Dumbbell size={18} aria-hidden="true" />Machine taken</button>}
            <button type="button" className="ss-hint" aria-expanded={!!hintsOpen[ei]} onClick={() => setHintsOpen(h => ({ ...h, [ei]: !h[ei] }))}>
              {hintsOpen[ei] ? [we.why, ...hintParts].filter(t => !!t).map((t, i) => <span key={i}>{t}</span>) : 'Why this weight and warm-up sets'}
            </button>
            <div className="set head" aria-hidden="true"><span>Set</span><span style={{ textAlign: 'center' }}>{ex?.equipment === 'Bodyweight' ? `+${unit}` : unit}</span><span style={{ textAlign: 'center' }}>{hold ? 'Sec' : 'Reps'}</span><span style={{ textAlign: 'center' }}>RIR</span><span /></div>
            {we.performed.map((s, si) => (
              <div className="set" key={si} data-done={s.done}>
                <span className="setno">{si + 1}</span>
                <NumField label={`Set ${si + 1} weight`} value={displayWeight(s.weight, unit)} step={wStep}
                  onCommit={n => actions.logSet(ei, si, { weight: toKg(n, unit) })} />
                <NumField label={`Set ${si + 1} ${hold ? 'seconds' : 'reps'}`} value={s.reps} max={1000} onCommit={n => actions.logSet(ei, si, { reps: Math.round(n) })} />
                <select className="input rir" aria-label={`Set ${si + 1} reps in reserve`} value={s.rir ?? ''} onChange={e => actions.logSet(ei, si, { rir: e.target.value === '' ? undefined : Number(e.target.value) })}>
                  <option value="">–</option><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4+</option>
                </select>
                <button type="button" className="check" aria-pressed={s.done} aria-label={s.done ? `Undo set ${si + 1}` : `Complete set ${si + 1}`} onClick={() => tick(ei, si)}><Check size={20} strokeWidth={3} aria-hidden="true" /></button>
              </div>
            ))}
            <input type="text" className="note" maxLength={120} aria-label={`Note for ${we.name}`} placeholder={prevNote ? `Last time: ${prevNote}` : 'Note for next time (seat height, grip…)'} value={we.note ?? ''} onChange={e => actions.setNote(ei, e.target.value)} />
            <div className="row">
              <button type="button" className="btn quiet sm" onClick={() => actions.addSet(ei)}><Plus size={16} /> Add set</button>
              {we.performed.length > 1 && <button type="button" className="btn quiet sm" onClick={() => actions.removeSet(ei, we.performed.length - 1)}>Remove last</button>}
            </div>
          </div>
        )}
      </section>
    )
  }

  return (
    <div className="ss-root" ref={root}>
      <div className="ss-head" data-scrolled={scrolled || undefined}>
        <h2 className="ss-sr">{cur.name}</h2>
        <p className="ss-sr">{fmtDuration(elapsed)} · {done}/{totalSets} sets · {where}</p>
        <div className="ss-sr" role="progressbar" aria-valuemin={0} aria-valuemax={totalSets} aria-valuenow={done} aria-label="Sets completed" />
        <button type="button" className="btn quiet ss-finish" onClick={toWrapUp}>Finish</button>
      </div>

      {stage()}

      <div className="ss-rest-of">
        {!warmPending && warmRow}

        {busy && (
          <div className="ss-busy">
            <button type="button" className="btn ss-busy-btn" aria-pressed={busy} onClick={() => { setMachinesBusy(cur.id, !busy); setAskBusyId(null) }}><Dumbbell size={18} aria-hidden="true" />Machines busy</button>
            <p>Later machine and cable exercises offer a dumbbell version. Nothing swaps on its own.</p>
          </div>
        )}

        {cur.exercises.map((_, ei) => (ei === activeEx ? null : row(ei)))}

        {after.length > 0 && (
          <section className="ss-fin" aria-label="Finisher and cool-down">
            <h2 className="ss-fin-h">After the lifting</h2>
            {after.map(({ x, i }) => (
              <label key={x.id} className="check-row">
                <input type="checkbox" checked={x.done} onChange={() => actions.toggleExtra(i)} />
                <span className="grow"><b>{x.name}</b><span className="muted small ss-fin-cue"><span className="ss-x-time">{extraTime(x)}.</span> {x.cue}</span></span>
              </label>))}
          </section>
        )}

        <section id="wrap-up" className="stack ss-wrap" aria-label="Finish workout">
          <h2>Wrap up</h2>
          {done === 0
            ? <Notice tone="info"><span>No sets are marked done yet. Finishing now discards this workout and keeps your place in the plan.</span></Notice>
            : <p className="ss-wrap-sum"><b>{done} {done === 1 ? 'set' : 'sets'}</b> in {Math.max(1, Math.round(elapsed / 60))} min. How did it feel?</p>}
          <Seg label="How did it feel" value={feedback ?? 'about-right'} onChange={setFeedback}
            options={[{ value: 'too-much', label: 'Too much' }, { value: 'about-right', label: 'About right' }, { value: 'too-little', label: 'Too little' }]} />
          <button type="button" className="btn primary block" onClick={() => { actions.finish(feedback); onDone(done > 0) }}>{done === 0 ? 'Discard workout' : 'Save workout'}</button>
          {!confirmCancel
            ? <button type="button" className="btn quiet ss-cancel" onClick={() => setConfirmCancel(true)}>Cancel workout</button>
            : <div className="row ss-cancel-row"><button type="button" className="btn danger grow" onClick={() => { actions.cancel(); onDone(false) }}>Yes, throw it away</button><button type="button" className="btn grow" onClick={() => setConfirmCancel(false)}>Keep going</button></div>}
        </section>
      </div>

      <Sheet open={moreOpen && activeEx >= 0} onClose={() => setMoreOpen(false)} title="More">{more()}</Sheet>

      <Sheet open={warmOpen} onClose={() => setWarmOpen(false)} title="Warm-up">
        <p className="muted small">{warmStatus}</p>
        <div>
          {warm.map(({ x, i }) => (
            <label key={x.id} className="ss-warm-row">
              <input type="checkbox" checked={x.done} onChange={() => actions.toggleExtra(i)} />
              <span className="grow"><b>{x.name}</b><span className="muted small ss-warm-cue"><span className="ss-x-time">{extraTime(x)}.</span> {x.cue}</span></span>
            </label>))}
        </div>
      </Sheet>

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
    </div>
  )
}
