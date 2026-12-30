import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import type { Exercise, Muscle } from '../../types'
import { draw, frameBox, type Move } from '../../lib/form/gear'
import { moveOf } from '../../lib/form/moves'
import { placeAt, secondsAt } from '../../lib/form/play'
import { Chip } from '../kit'

function Figure({ move, box, at, works, helps }: { move: Move; box: readonly number[]; at: number; works: Muscle; helps: readonly Muscle[] }) {
  const [x, y, w, h] = box
  const load = (m?: Muscle) => (!m ? undefined : m === works ? 'works' : helps.includes(m) ? 'helps' : undefined)
  return (
    <svg className="fm" viewBox={`${x} ${-(y + h)} ${w} ${h}`} aria-hidden="true">
      <g transform="scale(1 -1)">
        {!move.above && <path className="fm-floor" d={`M${x} -.6H${x + w}`} />}
        {draw(move, at).map((l, i) => <path key={i} className={l.className} data-load={load(l.muscle)} d={l.d} />)}
      </g>
    </svg>
  )
}

/** The movement, played over and over, its cue and its muscles. With reduced motion on it shows the start and the end, and moves only when asked to. */
export function FormPlayer({ ex }: { ex: Exercise }) {
  const move = moveOf(ex.id)
  return (
    <>
      {move && <Player ex={ex} move={move} />}
      <p className="ht-cue">{ex.cue}</p>
      <p className="ht-works"><span data-load="works">Works {ex.muscle}</span>{ex.secondary.length > 0 && <span data-load="helps">Helps {ex.secondary.join(', ')}</span>}</p>
    </>
  )
}

function Player({ ex, move }: { ex: Exercise; move: Move }) {
  const [stills, setStills] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [playing, setPlaying] = useState(!stills)
  const [at, setAt] = useState(0)
  const [slow, setSlow] = useState(false)
  const box = useMemo(() => frameBox(move), [move])
  const seconds = useRef(0)
  useEffect(() => {
    if (!playing) return
    let last = 0, id = requestAnimationFrame(function tick(now) {
      // A phone that was put away for a moment goes on from where it was.
      seconds.current += last ? Math.min(now - last, 100) / (slow ? 2500 : 1000) : 0
      last = now
      setAt(placeAt(move, seconds.current))
      id = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(id)
  }, [playing, slow, move])

  const parts = { move, box, works: ex.muscle, helps: ex.secondary }
  return (
    <>
      <div className="ht-stage" data-stills={stills || undefined}>
        <Figure {...parts} at={at} />
        {stills && <Figure {...parts} at={move.loop ? 0.5 : 1} />}
      </div>
      <div className="ht-play">
        <button type="button" className="icon-btn" aria-label={playing ? 'Pause' : 'Play'} onClick={() => { setStills(false); setPlaying(p => !p) }}>
          {playing ? <Pause size={22} aria-hidden="true" /> : <Play size={22} aria-hidden="true" />}
        </button>
        <input type="range" min={0} max={100} step={1} value={Math.round(at * 100)} aria-label="Point in the movement"
          onChange={e => { const to = Number(e.target.value) / 100; setStills(false); setPlaying(false); setAt(to); seconds.current = secondsAt(move, to) }} />
        <Chip on={slow} onClick={() => setSlow(s => !s)}>Slow</Chip>
      </div>
    </>
  )
}
