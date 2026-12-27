import { useState } from 'react'
import { Check, ChevronDown, Dumbbell, Plus, SkipForward } from 'lucide-react'
import type { AppState, Profile, WorkoutExercise, WorkoutRecord } from '../../types'
import { BY_ID } from '../../data/exercises'
import { isMachineLike, type FreeWeightOption } from '../../lib/freeweight'
import { actions } from '../../lib/store'
import { describePlates } from '../../lib/plates'
import { bestSet, beats } from '../../lib/pr'
import { extraTime } from '../../lib/mobility'
import { doneSets, lastNote } from '../../lib/stats'
import { describeRamp, rampSets } from '../../lib/warmup'
import { displayWeight, fmtWeight, toKg } from '../../lib/units'
import { setMachinesBusy } from '../busy'
import { Chip, NumField, QuietButton, Sheet } from '../kit'
import { MuscleThumb } from '../MuscleMap'
import { Notices } from './SwapSheet'

/** What is worth knowing about one exercise before lifting it. */
export function factsFor(we: WorkoutExercise, state: AppState, profile: Profile) {
  const ex = BY_ID[we.exerciseId]
  const first = we.planned[0]
  const ramp = ex && !we.skipped && first && we.performed.every(x => !x.done) && (we.role === 'lead' || we.role === 'compound') ? rampSets(ex, first.weight, profile) : []
  const best = first && first.weight > 0 ? bestSet(state.history, we.exerciseId) : null
  return {
    ex, first,
    ramp: ramp.length > 0 ? describeRamp(ramp, profile) : null,
    plates: ex?.equipment === 'Barbell' && first?.weight > 0 ? describePlates(first.weight, profile.unit) : null,
    best: best ? `${fmtWeight(best.weight, profile.unit)} × ${best.reps}` : null,
    prTarget: !!(best && first && beats(best, first.weight, first.reps)),
  }
}

/** Everything a row opens: its actions, why this weight, and every set to type ahead or correct. */
function Sets({ we, ei, state, profile, onTick, onSwap, onTaken }: {
  we: WorkoutExercise; ei: number; state: AppState; profile: Profile
  onTick: (si: number) => void; onSwap: () => void; onTaken: () => void
}) {
  const [hints, setHints] = useState(false)
  const { ex, ramp, plates, best } = factsFor(we, state, profile)
  const unit = profile.unit
  const hold = !!ex?.hold
  const finished = we.performed.every(x => x.done)
  const prevNote = lastNote(state.history, we.exerciseId)
  const hintParts = [we.why, ramp ? `Warm up: ${ramp}` : null, plates, best ? `Best so far ${best}` : null]
  return (
    <div className="ss-body">
      <div className="ss-btns">
        <QuietButton float aria-label={`Swap ${we.name}`} onClick={onSwap}>Swap</QuietButton>
        <QuietButton float aria-label={`Skip ${we.name}`} onClick={() => actions.skipExercise(ei, true)}><SkipForward size={16} aria-hidden="true" />Skip</QuietButton>
        {isMachineLike(ex) && !finished && <QuietButton float aria-label={`Machine taken: ${we.name}`} onClick={onTaken}><Dumbbell size={18} aria-hidden="true" />Machine taken</QuietButton>}
      </div>
      <button type="button" className="ss-hint" aria-expanded={hints} onClick={() => setHints(h => !h)}>
        {hints ? hintParts.filter(t => !!t).map((t, i) => <span key={i}>{t}</span>) : 'Why this weight and warm-up sets'}
      </button>
      <div className="set head" aria-hidden="true"><span>Set</span><span>{ex?.equipment === 'Bodyweight' ? `+${unit}` : unit}</span><span>{hold ? 'Sec' : 'Reps'}</span><span>RIR</span><span /></div>
      {we.performed.map((s, si) => (
        <div className="set" key={si} data-done={s.done}>
          <span className="setno">{si + 1}</span>
          <NumField label={`Set ${si + 1} weight`} value={displayWeight(s.weight, unit)} step={unit === 'lb' ? 5 : 2.5}
            onCommit={n => actions.logSet(ei, si, { weight: toKg(n, unit) })} />
          <NumField label={`Set ${si + 1} ${hold ? 'seconds' : 'reps'}`} value={s.reps} max={1000} onCommit={n => actions.logSet(ei, si, { reps: Math.round(n) })} />
          <select className="input rir" aria-label={`Set ${si + 1} reps in reserve`} value={s.rir ?? ''} onChange={e => actions.logSet(ei, si, { rir: e.target.value === '' ? undefined : Number(e.target.value) })}>
            <option value="">–</option><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4+</option>
          </select>
          <button type="button" className="check" aria-pressed={s.done} aria-label={s.done ? `Undo set ${si + 1}` : `Complete set ${si + 1}`} onClick={() => onTick(si)}><Check size={20} strokeWidth={3} aria-hidden="true" /></button>
        </div>
      ))}
      <input type="text" className="note" maxLength={120} aria-label={`Note for ${we.name}`} placeholder={prevNote ? `Last time: ${prevNote}` : 'Note for next time (seat height, grip…)'} value={we.note ?? ''} onChange={e => actions.setNote(ei, e.target.value)} />
      <div className="ss-btns">
        <QuietButton onClick={() => actions.addSet(ei)}><Plus size={16} aria-hidden="true" />Add set</QuietButton>
        {we.performed.length > 1 && <QuietButton onClick={() => actions.removeSet(ei, we.performed.length - 1)}>Remove last</QuietButton>}
      </div>
    </div>
  )
}

/** The superset partner of an exercise, unless it is skipped. */
export const partnerOf = (all: WorkoutExercise[], ei: number) =>
  all[ei]?.pair === undefined ? undefined : all.find((e, i) => i !== ei && e.pair === all[ei].pair && !e.skipped)

/** Any exercise but the one in hand: a plain row, opened to type ahead or to correct. */
function Item({ ei, state, profile, open, onToggle, notices, onTick, onSwap, onTaken }: {
  ei: number; state: AppState; profile: Profile; open: boolean; onToggle: () => void
  notices: (finished: boolean) => React.ReactNode
  onTick: (si: number) => void; onSwap: () => void; onTaken: () => void
}) {
  const all = (state.current as WorkoutRecord).exercises
  const we = all[ei]
  const { ex, first, prTarget } = factsFor(we, state, profile)
  const hold = !!ex?.hold
  const finished = !we.skipped && we.performed.length > 0 && we.performed.every(x => x.done)
  const shown = !we.skipped && open
  const partner = we.skipped ? undefined : partnerOf(all, ei)
  const topLoad = Math.max(0, ...we.performed.map(x => x.weight))
  const target = we.skipped ? 'Skipped'
    : finished && !open ? `${we.performed.length} × ${we.performed[0]?.reps ?? 0}${hold ? ' s' : ''}${topLoad > 0 ? ` · ${fmtWeight(topLoad, profile.unit)}` : ''}`
      : we.planned.length ? `Target ${first.reps}${hold ? ' s' : ' reps'}${first.weight > 0 ? ` @ ${fmtWeight(first.weight, profile.unit)}` : ''}` : 'Sets done before the swap'
  const inner = (
    <>
      {ex && <MuscleThumb className="ss-thumb" muscle={ex.muscle} secondary={ex.secondary} />}
      <span className="k-row-text">
        <span className="k-row-name">{we.name}</span>
        <span className="k-row-meta">
          {finished && !shown && <Check size={16} strokeWidth={3} aria-hidden="true" className="ss-done-ic" />}
          {we.swappedFrom && !finished ? 'Swapped in · ' : ''}{target}
          {prTarget && <span className="ss-pr"> · PR target</span>}
        </span>
        {partner && <span className="k-row-meta">Superset with {partner.name}</span>}
      </span>
    </>
  )
  return (
    <section className="ss-card ss-item" aria-label={we.name} data-skipped={we.skipped || undefined}>
      <div className="ss-item-head">
        <h3>
          {we.skipped || (finished && !open)
            ? <span className="k-row">{inner}</span>
            : <button type="button" className="k-row ss-open" aria-expanded={open} onClick={onToggle}>{inner}<ChevronDown size={20} aria-hidden="true" /></button>}
        </h3>
        {we.skipped && <QuietButton float aria-label={`Restore ${we.name}`} onClick={() => actions.skipExercise(ei, false)}>Restore</QuietButton>}
        {finished && !open && <QuietButton aria-label={`Edit ${we.name}`} onClick={onToggle}>Edit</QuietButton>}
      </div>
      {notices(finished && !open)}
      {shown && <Sets we={we} ei={ei} state={state} profile={profile} onTick={onTick} onSwap={onSwap} onTaken={onTaken} />}
    </section>
  )
}

/** The rest of the workout: what is still to come, then what is done. */
export function ComingUp({ state, profile, inHand, busy, askId, opened, onToggle, onAnswered, onUse, onTick, onSwap, onTaken }: {
  state: AppState; profile: Profile; inHand: number; busy: boolean; askId: string | null
  /** The rows showing their sets. */
  opened: Record<number, boolean>
  onToggle: (ei: number) => void
  onAnswered: () => void
  onUse: (ei: number, o: FreeWeightOption) => void
  onTick: (ei: number, si: number) => void
  onSwap: (ei: number) => void
  onTaken: (ei: number) => void
}) {
  const cur = state.current as WorkoutRecord
  const others = cur.exercises.map((we, ei) => ({ we, ei, finished: !we.skipped && we.performed.length > 0 && we.performed.every(x => x.done) })).filter(x => x.ei !== inHand)
  const toCome = others.filter(x => !x.finished)
  const groups = [
    { id: 'ss-come-h', title: toCome.every(x => x.we.skipped) ? 'Skipped' : 'Still to come', items: toCome },
    { id: 'ss-done-h', title: 'Done', items: others.filter(x => x.finished) },
  ]
  return (
    <>
      {busy && (
        <div className="ss-busy">
          <Chip on onClick={() => { setMachinesBusy(cur.id, false); onAnswered() }}><Dumbbell size={18} aria-hidden="true" />Machines busy</Chip>
          <p>Later machine and cable exercises offer a dumbbell version. Nothing swaps on its own.</p>
        </div>
      )}
      {groups.filter(g => g.items.length > 0).map(g => (
        <section key={g.id} className="ss-group" aria-labelledby={g.id}>
          <h2 id={g.id}>{g.title}</h2>
          {g.items.map(({ we, ei }) => (
            <Item key={we.exerciseId + ei} ei={ei} state={state} profile={profile} open={!!opened[ei]} onToggle={() => onToggle(ei)}
              notices={finished => <Notices we={we} cur={cur} profile={profile} busy={busy} ask={askId === we.exerciseId} onAnswered={onAnswered} open={!!opened[ei]} finished={finished} onUse={o => onUse(ei, o)} />}
              onTick={si => onTick(ei, si)} onSwap={() => onSwap(ei)} onTaken={() => onTaken(ei)} />
          ))}
        </section>
      ))}
    </>
  )
}

/** Both halves of a superset, and whose turn it is. */
export function Turns({ all, inHand }: { all: WorkoutExercise[]; inHand: number }) {
  const we = all[inHand]
  const partner = partnerOf(all, inHand)
  if (!partner) return null
  const pair = all.indexOf(partner) < inHand ? [partner, we] : [we, partner]
  return (
    <ol className="ss-turns" aria-label="Superset">
      {pair.map(e => {
        const done = doneSets(e).length
        return (
          <li key={e.exerciseId} aria-current={e === we ? 'step' : undefined}>
            <span className="ss-turn-when">{e === we ? 'Your turn' : done < e.performed.length ? 'Then' : 'Done'} · {done} of {e.performed.length}</span>
            <span className="ss-turn-name">{e.name}</span>
          </li>
        )
      })}
    </ol>
  )
}

/** The warm-up: its row, which waits in the dock until it is ticked off, skipped or the lifting starts, and its drills. */
export function useWarmUp(extras: WorkoutRecord['extras'], started: boolean) {
  const warm = (extras ?? []).map((x, i) => ({ x, i })).filter(w => w.x.kind === 'warmup')
  const [skipped, setSkipped] = useState(false)
  const [open, setOpen] = useState(false)
  const done = warm.filter(w => w.x.done).length
  const pending = warm.length > 0 && !skipped && done < warm.length && !started
  const status = pending
    ? `${warm.length} drills · about ${Math.max(1, Math.round(warm.reduce((t, w) => t + w.x.seconds, 0) / 60))} min`
    : done === warm.length ? `All ${warm.length} done`
      : done > 0 ? `${done} of ${warm.length} done` : skipped ? 'Skipped' : 'None ticked'
  const row = warm.length > 0 && (
    <section className="ss-warm" aria-labelledby="ss-warm-h">
      <div className="ss-warm-title">
        <h2 id="ss-warm-h">Warm-up</h2>
        <p className="ss-warm-meta">{status}</p>
      </div>
      <QuietButton aria-label="Show warm-up" onClick={() => setOpen(true)}>Show</QuietButton>
      {pending && <QuietButton aria-label="Skip warm-up" onClick={() => setSkipped(true)}><SkipForward size={16} aria-hidden="true" />Skip</QuietButton>}
    </section>
  )
  const sheet = (
    <Sheet open={open} onClose={() => setOpen(false)} title="Warm-up">
      <p className="ss-fine">{status}</p>
      <div>{warm.map(({ x, i }) => <Drill key={x.id} x={x} i={i} />)}</div>
    </Sheet>
  )
  return { pending, row, sheet }
}

function Drill({ x, i }: { x: NonNullable<WorkoutRecord['extras']>[number]; i: number }) {
  return (
    <label className="ss-drill">
      <input type="checkbox" checked={x.done} onChange={() => actions.toggleExtra(i)} />
      <span className="grow"><b>{x.name}</b><span className="ss-drill-cue"><span className="ss-x-time">{extraTime(x)}.</span> {x.cue}</span></span>
    </label>
  )
}

/** The finisher and the cool-down. */
export function AfterLifting({ extras }: { extras: WorkoutRecord['extras'] }) {
  const after = (extras ?? []).map((x, i) => ({ x, i })).filter(w => w.x.kind !== 'warmup')
  if (!after.length) return null
  return (
    <section className="ss-group ss-after" aria-label="Finisher and cool-down">
      <h2>After the lifting</h2>
      <div>{after.map(({ x, i }) => <Drill key={x.id} x={x} i={i} />)}</div>
    </section>
  )
}
