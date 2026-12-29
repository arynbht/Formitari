/* What the stretch and circuit runners share: the countdown, the running screen and the closing one. */
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Pause, Play, SkipForward } from 'lucide-react'
import type { Muscle } from '../types'
import { BodyFigure } from './BodyFigure'
import { fmtDuration, MainButton, QuietButton, Sheet } from './kit'
import './stretch.css'

type Clock = { endsAt: number } | { left: number }

/** A countdown that keeps its end time, so it is still right after the screen was put away. */
export function useCountdown(firstSecs: number, stopped: boolean) {
  const [clock, setClock] = useState<Clock>(() => ({ endsAt: Date.now() + firstSecs * 1000 }))
  const [now, setNow] = useState(() => Date.now())
  const paused = 'left' in clock

  useEffect(() => {
    if (paused || stopped) return
    const t = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(t)
  }, [paused, stopped])

  return {
    paused,
    /** Milliseconds left of a phase `span` long. */
    leftOf: (span: number) => Math.min(span, paused ? clock.left : Math.max(0, clock.endsAt - now)),
    /** Starts a new phase; a paused countdown stays paused with the full time on it. */
    restart: (secs: number) => {
      setClock(paused ? { left: secs * 1000 } : { endsAt: Date.now() + secs * 1000 })
      setNow(Date.now())
    },
    toggle: (left: number) => {
      setNow(Date.now())
      setClock(paused ? { endsAt: Date.now() + clock.left } : { left })
    },
  }
}

type RunProps = {
  title: string
  meta: string
  onFinish: () => void
  stageLabel: string
  /** Changes with each new move, so its name and body come in afresh. */
  moveKey: string | number
  where: string
  name: string
  load?: string
  /** The muscle that fills as the clock runs, in `bands` of which `done` are full. None for a move that works no muscle. */
  fill?: { muscle: Muscle; sets: number; done: number }
  works: string[]
  cue: string
  secsLeft: number
  label: string
  switching?: boolean
  announce: string
  next: ReactNode
  skipLabel?: string
  onSkip: () => void
  paused: boolean
  onToggle: () => void
  children: ReactNode
}

/** The running screen: what to do now, how long is left, what comes next. */
export function TimedRun(p: RunProps) {
  const time = p.secsLeft >= 60 ? fmtDuration(p.secsLeft) : String(p.secsLeft)
  return (
    <>
      <header className="str-head">
        <h1 className="str-sr">{p.title}</h1>
        <span className="str-meta num">{p.meta}</span>
        <div className="str-finish"><QuietButton onClick={p.onFinish}>Finish</QuietButton></div>
      </header>

      <section className="str-first" aria-label={p.stageLabel}>
        <div className="str-title" key={p.moveKey}>
          <p className="str-where">{p.where}</p>
          <h2>{p.name}</h2>
          {p.load && <p className="str-load num">{p.load}</p>}
        </div>

        <div className="str-stage" data-body={p.fill ? true : undefined}>
          {p.fill && <div className="str-gauge" key={p.moveKey}><BodyFigure fill={p.fill} /></div>}
          <div className="str-side">
            <div className="str-clock" role="timer" aria-label={`${p.label}, ${p.secsLeft} seconds left`}>
              <span className="str-secs num" style={{ '--len': Math.max(2, time.length) } as CSSProperties}>{time}</span>
              <span className="str-label" key={p.label} data-switch={p.switching || undefined}>{p.label}</span>
            </div>
            {p.works.length > 0 && <p className="str-works">{p.works.join(', ')}</p>}
            <p className="str-cue" key={`cue-${p.moveKey}`}>{p.cue}</p>
          </div>
        </div>
        <p className="str-sr" role="status">{p.announce}</p>
      </section>

      {p.children}

      <div className="str-dock">
        <div className="str-up">
          <p>{p.next}</p>
          <QuietButton aria-label={p.skipLabel} onClick={p.onSkip}><SkipForward size={18} aria-hidden="true" /> Skip</QuietButton>
        </div>
        <MainButton onClick={p.onToggle}>
          {p.paused ? <><Play size={20} fill="currentColor" aria-hidden="true" /> Resume</> : <><Pause size={20} fill="currentColor" aria-hidden="true" /> Pause</>}
        </MainButton>
      </div>
    </>
  )
}

type DoneProps = {
  title: string
  summary: string
  /** The muscles of the moves that were done, repeats and all. */
  worked: Muscle[]
  saveLabel: string
  onSave: () => void
  back?: { label: string; onClick: () => void }
  /** Left out when there is nothing to lose. `lost` names what goes. */
  discard?: { label: string; lost: string; onDiscard: () => void }
}

/** The closing screen: what was done, save it, go back, or throw it away after being asked. */
export function TimedDone({ title, summary, worked, saveLabel, onSave, back, discard }: DoneProps) {
  const [asking, setAsking] = useState(false)
  const muscles = [...new Set(worked)]
  return (
    <>
      <div className="str-done">
        <h1>{title}</h1>
        <p>{summary}</p>
        {muscles.length > 0 && (
          <>
            <div className="str-done-body"><BodyFigure load={Object.fromEntries(muscles.map(m => [m, 1]))} /></div>
            <span className="str-works">{muscles.join(', ')}</span>
          </>
        )}
      </div>

      <div className="str-dock">
        {back && <QuietButton float onClick={back.onClick}>{back.label}</QuietButton>}
        <MainButton onClick={onSave}>{saveLabel}</MainButton>
        {discard && <QuietButton onClick={() => setAsking(true)}>{discard.label}</QuietButton>}
      </div>

      {discard && (
        <Sheet open={asking} onClose={() => setAsking(false)} title={`${discard.label}?`}>
          <p>{discard.lost}</p>
          <div className="str-ask">
            <button type="button" className="btn danger" onClick={discard.onDiscard}>Yes, throw it away</button>
            <QuietButton float onClick={() => setAsking(false)}>Keep it</QuietButton>
          </div>
        </Sheet>
      )}
    </>
  )
}
