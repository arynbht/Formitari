import { useMemo, type ReactNode } from 'react'
import type { Exercise, Profile, WorkoutExercise, WorkoutRecord } from '../../types'
import { BY_ID } from '../../data/exercises'
import { rankedReplacements } from '../../lib/swaps'
import { freeWeightOptions, isMachineLike, type FreeWeightOption } from '../../lib/freeweight'
import { fmtWeight } from '../../lib/units'
import { setMachinesBusy } from '../busy'
import { Notice, QuietButton, Row, Sheet } from '../kit'
import { MuscleThumb } from '../MuscleMap'

/** The second line under a one-tap option: its load and any snap note. */
function optionLine(o: FreeWeightOption, unit: Profile['unit']): string {
  if (o.exercise.equipment === 'Bodyweight') return 'Bodyweight · can be a bigger jump'
  const load = o.load > 0 ? fmtWeight(o.load, unit) : 'Pick a load'
  const note = o.capped ? ' · capped at your heaviest dumbbell' : o.floored ? ' · raised to your lightest dumbbell' : ''
  return `${o.exercise.equipment} · ${load}${note}`
}

/** What the gym floor has to say about one exercise: ask about a taken machine, offer a free weight. */
export function Notices({ we, cur, profile, busy, ask, onAnswered, open, finished, onUse }: {
  we: WorkoutExercise; cur: WorkoutRecord; profile: Profile; busy: boolean
  /** This exercise was just swapped in for a taken machine. */
  ask: boolean
  onAnswered: () => void
  open: boolean; finished: boolean
  onUse: (o: FreeWeightOption) => void
}) {
  const ex = BY_ID[we.exerciseId]
  const free = busy && isMachineLike(ex) && !we.skipped && !finished && we.performed.every(x => !x.done)
    ? freeWeightOptions(we, cur.exercises, profile, cur.setup) : null
  const offer = free?.kind === 'options' ? free.options[0] : null
  const bwJump = !!we.swappedFrom && ex?.equipment === 'Bodyweight' && isMachineLike(BY_ID[we.swappedFrom])
  return (
    <>
      {ask && !!we.swappedFrom && !busy && open && (
        <Notice tone="info">
          <span>Machine taken for the rest of today?</span>
          <span className="ss-btns">
            <QuietButton float onClick={() => { setMachinesBusy(cur.id, true); onAnswered() }}>Yes, for today</QuietButton>
            <QuietButton onClick={onAnswered}>Not now</QuietButton>
          </span>
        </Notice>
      )}
      {offer && (
        <div className="ss-offer">
          <span className="ss-offer-text">{offer.exercise.name}{offer.exercise.equipment !== 'Bodyweight' && offer.load > 0 ? `, ${fmtWeight(offer.load, profile.unit)}` : ''}{offer.exercise.equipment === 'Bodyweight' && <span className="ss-offer-sub">Bodyweight · can be a bigger jump</span>}</span>
          <QuietButton float aria-label={`Use it: ${offer.exercise.name} instead of ${we.name}`} onClick={() => onUse(offer)}>Use it</QuietButton>
        </div>
      )}
      {bwJump && !we.skipped && open && <p className="ss-fine">Bodyweight can be a bigger jump than the machine. Start easy.</p>}
    </>
  )
}

function Choice({ exercise, meta, tag, onClick }: { exercise: Exercise; meta: string; tag: ReactNode; onClick: () => void }) {
  return (
    <li>
      <Row name={exercise.name} meta={meta} onClick={onClick}
        lead={<MuscleThumb muscle={exercise.muscle} secondary={exercise.secondary} />}
        trail={<span className="ss-choice-tag">{tag}</span>} />
    </li>
  )
}

export function SwapSheet({ index, cur, profile, noMatch, onOption, onPick, onClose }: {
  /** The exercise being swapped, or null while the sheet is closed. */
  index: number | null
  cur: WorkoutRecord
  profile: Profile
  /** A machine was taken and no free weight is close. */
  noMatch: boolean
  onOption: (ei: number, o: FreeWeightOption) => void
  onPick: (ei: number, exercise: Exercise) => void
  onClose: () => void
}) {
  const swaps = useMemo(
    () => (index === null ? [] : rankedReplacements(cur.exercises[index], cur.exercises, profile, cur.setup)),
    [index, cur, profile],
  )
  const taken = useMemo(() => {
    if (index === null) return []
    const r = freeWeightOptions(cur.exercises[index], cur.exercises, profile, cur.setup)
    return r.kind === 'options' ? r.options : []
  }, [index, cur, profile])

  return (
    <Sheet open={index !== null} onClose={onClose} title="Swap exercise">
      {index !== null && (
        <>
          {noMatch && <div className="ss-sheet-note"><Notice tone="info"><span>No close free-weight match. Pick any swap instead.</span></Notice></div>}
          {taken.length > 0 && (
            <>
              <h3 className="ss-choice-h" id="ss-taken-h">Machine taken? Swap to:</h3>
              <ul className="ss-choices ss-taken" aria-labelledby="ss-taken-h">
                {taken.map((o, i) => <Choice key={o.exercise.id} exercise={o.exercise} meta={optionLine(o, profile.unit)} tag={i === 0 ? 'Best fit' : 'Option'} onClick={() => onOption(index, o)} />)}
              </ul>
            </>
          )}
          {swaps.length === 0
            ? <p className="muted">No other exercise for this muscle fits your gear. Add equipment in Settings.</p>
            : <ul className="ss-choices ss-swaps">
              {swaps.map(r => <Choice key={r.id} exercise={r} meta={`${r.equipment} · ${r.cue}`} tag={r.tier} onClick={() => onPick(index, r)} />)}
            </ul>}
        </>
      )}
    </Sheet>
  )
}
