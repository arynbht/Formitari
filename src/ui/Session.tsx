import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { AppState, Exercise, Profile, WorkoutRecord } from '../types'
import { BY_ID } from '../data/exercises'
import { freeWeightOptions, isMachineLike, withLoad, type FreeWeightOption } from '../lib/freeweight'
import { actions, getState } from '../lib/store'
import { clearRest, restView, startRest, useRest } from '../lib/rest'
import { positionOf, progressOf, restAfter, setInHand } from '../lib/session'
import { lastNote } from '../lib/stats'
import { fmtWeight } from '../lib/units'
import './session.css'
import { useMachinesBusy } from './busy'
import { fmtDuration, MainButton, QuietButton, Sheet } from './kit'
import { useWakeLock } from '../lib/wakelock'
import { WorkoutDock } from './workout/RestTimer'
import { SetPanel } from './workout/SetPanel'
import { HowTo } from './workout/HowTo'
import { MorePanel } from './workout/MorePanel'
import { Notices, SwapSheet } from './workout/SwapSheet'
import { Finish } from './workout/Finish'
import { AfterLifting, ComingUp, factsFor, partnerOf, Turns, useWarmUp } from './workout/Extras'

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
  const [finishing, setFinishing] = useState(false)
  const [feedback, setFeedback] = useState<NonNullable<WorkoutRecord['feedback']>>('about-right')
  const [howTo, setHowTo] = useState<Exercise | null>(null)
  // The exercise More was opened for. It stays on that one when the set in hand moves on, so a second tap never reaches the next exercise.
  const [moreFor, setMoreFor] = useState<number | null>(null)
  // Kept here so the rows stay as they were after a look at the wrap up.
  const [opened, setOpened] = useState<Record<number, boolean>>({})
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

  const { done, total: totalSets } = progressOf(cur.exercises)
  const elapsed = Math.floor((now - cur.startedAt) / 1000)
  const rest = restView(useRest(), now)
  // A short buzz when rest ends (phones that support it), so the timer works with the screen face-down.
  const restOver = rest?.remaining === 0
  useEffect(() => { if (restOver) navigator.vibrate?.([200, 100, 200]) }, [restOver])

  const unit = profile.unit
  const [noMatch, setNoMatch] = useState<number | null>(null)
  const closeSwap = () => { setSwapIdx(null); setNoMatch(null) }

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
    if (ei === activeEx && !busy) setMoreFor(setInHand(getState().current?.exercises ?? []).exercise)
    closeSwap()
  }
  const busy = useMachinesBusy(cur.id)
  const machineTaken = (ei: number) => {
    const r = freeWeightOptions(cur.exercises[ei], cur.exercises, profile, cur.setup)
    if (r.kind === 'options') applyOption(ei, r.options[0])
    else { setMoreFor(null); setNoMatch(ei); setSwapIdx(ei) }
  }
  const pick = (ei: number, exercise: Exercise) => { actions.swap(ei, exercise); closeSwap() }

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

  const warm = useWarmUp(cur.extras, done > 0 || !!rest)
  const showFinish = (on: boolean) => { setFinishing(on); window.scrollTo(0, 0) }
  const next = cur.exercises.find((e, i) => i > activeEx && !e.skipped && e.performed.some(s => !s.done))
  const nextLoad = next?.performed.find(s => !s.done)
  const nextLine = activeEx < 0 ? 'Every set is done'
    : next && nextLoad ? `Next, ${next.name}, ${next.performed.length} × ${nextLoad.reps}${nextLoad.weight > 0 ? ` at ${fmtWeight(nextLoad.weight, unit)}` : ''}`
    : 'Last exercise'
  // In a superset the two names say what is next.
  const paired = !!partnerOf(cur.exercises, activeEx)
  const dock = (main: ReactNode) => (
    <WorkoutDock rest={rest} next={paired ? '' : nextLine} idle={warm.pending ? warm.row : null}>
      {paired && <Turns all={cur.exercises} inHand={activeEx} />}
      {main}
    </WorkoutDock>
  )

  const tick = (ei: number, si: number) => {
    const wasDone = cur.exercises[ei].performed[si].done
    actions.toggleDone(ei, si)
    if (!wasDone) { pendingScroll.current = true; startRest(restAfter(cur.exercises, ei)) }
    else clearRest()
  }

  const stage = () => {
    if (activeEx < 0) return dock(<MainButton onClick={() => showFinish(true)}>Wrap up</MainButton>)
    const we = cur.exercises[activeEx], ex = BY_ID[we.exerciseId]
    return (
      <SetPanel key={we.exerciseId + activeEx} we={we} ex={ex} onHowTo={ex && (() => setHowTo(ex))} ei={activeEx} si={activeSet} unit={unit}
        onTick={si => tick(activeEx, si)} onSwap={() => setSwapIdx(activeEx)} onMore={() => setMoreFor(activeEx)} dock={dock} />
    )
  }

  const more = () => {
    const we = moreFor === null ? undefined : cur.exercises[moreFor]
    if (moreFor === null || !we) return null
    const left = we.performed.findIndex(s => !s.done), finished = left < 0
    const place = positionOf(cur.exercises, { ...hand, exercise: moreFor })
    const { ex, first, ramp, best, prTarget } = factsFor(we, state, profile)
    return (
      <MorePanel we={we} ex={ex} ei={moreFor} si={finished ? we.performed.length - 1 : left} unit={unit}
        meta={`${cur.name} · ${fmtDuration(elapsed)} so far · ${done} of ${totalSets} sets done · exercise ${place?.exercise} of ${place?.exercises}`}
        ramp={ramp} best={best} aim={prTarget ? `${fmtWeight(first.weight, unit)} × ${first.reps}` : null}
        prevNote={lastNote(state.history, we.exerciseId)} resting={!!rest}
        notices={<Notices we={we} cur={cur} profile={profile} busy={busy} ask={askBusyId === we.exerciseId} onAnswered={() => setAskBusyId(null)} open finished={finished} onUse={o => applyOption(moreFor, o)} />}
        onTaken={isMachineLike(ex) && !finished ? () => machineTaken(moreFor) : undefined} />
    )
  }

  return (
    <div className="ss-root" ref={root} data-pair={paired || undefined} data-over={activeEx < 0 || undefined}>
      <div className="ss-head" data-scrolled={scrolled || undefined}>
        <h2 className="ss-sr">{cur.name}</h2>
        <p className="ss-sr">{fmtDuration(elapsed)} · {done}/{totalSets} sets · {where}</p>
        <div className="ss-sr" role="progressbar" aria-valuemin={0} aria-valuemax={totalSets} aria-valuenow={done} aria-label="Sets completed" />
        <QuietButton onClick={() => showFinish(!finishing)}>{finishing ? 'Back to sets' : 'Finish'}</QuietButton>
      </div>

      {finishing
        ? <Finish cur={cur} history={state.history} minutes={Math.max(1, Math.round(elapsed / 60))} unit={unit} feedback={feedback} onFeedback={setFeedback}
          onSave={() => { actions.finish(feedback); onDone(done > 0) }} onCancel={() => { actions.cancel(); onDone(false) }} />
        : (
          <>
            {stage()}
            <div className="ss-rest-of">
              {!warm.pending && warm.row}
              {activeEx < 0 && <AfterLifting extras={cur.extras} />}
              <ComingUp state={state} profile={profile} inHand={activeEx} busy={busy} askId={askBusyId} opened={opened} onToggle={ei => setOpened(o => ({ ...o, [ei]: !o[ei] }))} onAnswered={() => setAskBusyId(null)}
                onUse={applyOption} onTick={tick} onSwap={setSwapIdx} onTaken={machineTaken} />
              {activeEx >= 0 && <AfterLifting extras={cur.extras} />}
            </div>
          </>
        )}

      <Sheet open={moreFor !== null} onClose={() => setMoreFor(null)} title="More">{more()}</Sheet>
      <Sheet open={!!howTo} onClose={() => setHowTo(null)} title={howTo?.name ?? ''}>{howTo && <HowTo ex={howTo} />}</Sheet>
      {warm.sheet}
      <SwapSheet index={swapIdx} cur={cur} profile={profile} noMatch={swapIdx !== null && noMatch === swapIdx} onOption={applyOption} onPick={pick} onClose={closeSwap} />
    </div>
  )
}
