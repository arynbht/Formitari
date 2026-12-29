import { useEffect, useState } from 'react'
import type { AppState, Muscle, Region } from '../types'
import { STRETCH_BY_ID } from '../data/stretches'
import { extraTime, PREP_SEC, stretchTotal } from '../lib/mobility'
import { actions } from '../lib/store'
import { SetMarks } from './kit'
import { TimedDone, TimedRun, useCountdown } from './Timed'

const POSITION = { standing: 'Standing', wall: 'At a wall', seated: 'Seated', floor: 'On the floor' } as const
const SWITCH_MS = 3000
/** Joints and areas with no muscle on the body to light. */
const NO_MUSCLE: ReadonlySet<Region> = new Set<Region>(['Hip flexors', 'Thoracic spine', 'Lower back', 'Neck', 'Wrists', 'Ankles'])
const isMuscle = (r: Region): r is Muscle => !NO_MUSCLE.has(r)
const stretchOf = (id: string) => STRETCH_BY_ID[id.replace(/^(warm|cool)-/, '')]

/** The stretch runner: one stretch at a time with a countdown, a few seconds to get into position before each. */
export function Stretch({ state, onDone }: { state: AppState; onDone: (saved: boolean) => void }) {
  const items = state.current?.extras ?? []
  const [i, setI] = useState(() => { const n = items.findIndex(x => !x.done); return n < 0 ? items.length : n })
  const [phase, setPhase] = useState<'prep' | 'hold'>('prep')
  const finished = i >= items.length
  const item = items[i]
  const clock = useCountdown(PREP_SEC, finished)
  const { paused } = clock
  const span = (phase === 'prep' ? PREP_SEC : item?.seconds ?? 0) * 1000
  const left = clock.leftOf(span)

  const go = (n: number) => { setI(n); setPhase('prep'); clock.restart(PREP_SEC) }
  useEffect(() => {
    if (finished || paused || left > 0) return
    if (phase === 'prep') { setPhase('hold'); clock.restart(item.seconds); return }
    if (!item.done) actions.toggleExtra(i)
    go(i + 1)
  })

  const held = items.filter(x => x.done)
  const doneCount = held.length
  if (finished) {
    const mins = Math.max(1, Math.round(held.reduce((t, x) => t + x.seconds, 0) / 60))
    return (
      <div className="str">
        <TimedDone
          title={doneCount === items.length ? 'That’s the session' : 'Stretch finished'}
          summary={doneCount
            // Only the Special Circumstance program shows a weekly movement total on Today.
            ? `${doneCount} of ${items.length} done, about ${mins} min of stretching.${state.profile?.split === 'special' ? ' It counts toward your movement this week.' : ''}`
            : 'Nothing was held to the end, so there’s nothing to save.'}
          worked={held.flatMap(x => stretchOf(x.id)?.regions.filter(isMuscle) ?? [])}
          saveLabel={doneCount ? 'Save stretch' : 'Close'}
          onSave={() => onDone(actions.finishStretch())}
          back={doneCount < items.length ? { label: 'Back to the stretches', onClick: () => go(items.findIndex(x => !x.done)) } : undefined}
          discard={doneCount ? {
            label: 'Discard stretch',
            lost: `You lose ${doneCount} ${doneCount === 1 ? 'stretch' : 'stretches'} held, about ${mins} min. It won’t go into History.`,
            onDiscard: () => { actions.cancel(); onDone(false) },
          } : undefined}
        />
      </div>
    )
  }

  const s = stretchOf(item.id)
  const elapsed = span - left
  const twoSides = !!s?.perSide
  const second = phase === 'hold' && twoSides && elapsed >= span / 2
  const switching = second && elapsed - span / 2 < SWITCH_MS
  const label = phase === 'prep' ? 'Get into position' : paused ? 'Paused' : switching ? 'Switch sides' : twoSides ? (second ? 'Second side' : 'First side') : item.kind === 'warmup' ? 'Keep moving' : 'Hold'
  const announce = phase === 'prep' ? `Next: ${item.name}. Get into position.` : switching ? 'Switch sides' : second ? 'Second side' : `Go: ${extraTime(item)}`
  const minsLeft = Math.ceil((left + stretchTotal(items.slice(i + 1)) * 1000 + (phase === 'prep' ? item.seconds * 1000 : 0)) / 60000)
  const next = items[i + 1]
  const muscle = s?.regions.find(isMuscle)
  // One band a side: the line between them is where to switch.
  const bands = twoSides ? 2 : 1

  return (
    <div className="str" data-phase={phase} data-paused={paused || undefined}>
      <TimedRun
        title="Stretch"
        meta={`${i + 1} of ${items.length} · ${minsLeft} min left`}
        onFinish={() => setI(items.length)}
        stageLabel="Current stretch"
        moveKey={i}
        where={s ? POSITION[s.position] : 'Sit or lie down'}
        name={item.name}
        fill={muscle && { muscle, sets: bands, done: phase === 'hold' ? (bands * elapsed) / span : 0 }}
        works={s?.regions ?? []}
        cue={item.cue}
        secsLeft={Math.ceil(left / 1000)}
        label={label}
        switching={switching}
        announce={announce}
        next={next ? <>Next, <b>{next.name}</b>, {extraTime(next)}</> : 'Last stretch'}
        onSkip={() => go(i + 1)}
        paused={paused}
        onToggle={() => clock.toggle(left)}
      >
        <SetMarks groups={[items.map((x, n) => (x.done ? 'done' : n === i ? 'active' : 'todo'))]} />
      </TimedRun>
    </div>
  )
}
