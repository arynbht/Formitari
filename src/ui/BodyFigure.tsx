import { useId } from 'react'
import { FRAMES, fillLayout, tone, type Box, type Crop, type View } from '../lib/figure'
import type { Muscle } from '../types'
import './figure.css'

type Props = {
  /** How much each muscle is worked, 0 to 1. */
  load?: Partial<Record<Muscle, number>>
  /** `both` is one body, seen from the front on the left and from behind on the right. */
  view?: View | 'both'
  crop?: Crop
  /** One muscle close up, `done` of its `sets` bands filled. It takes the place of the other props.
      `least` goes to fillLayout, so the levels match the screen's labels. `box` shows that part of the whole body
      instead, unfaded: the screen frames and fades it. `level` is how high the colour stands, in the drawing's
      units, for a screen that lays out its own bands. `fade` fades the right side of the body out, and of the muscle too
      unless it is `whole`. */
  fill?: { muscle: Muscle; sets: number; done: number; least?: number; box?: Box; level?: number; fade?: { from: number; to: number; whole: boolean } }
  className?: string
}

/** The body, sized by its container. Hidden from screen readers: the screen names the muscles in words. */
export function BodyFigure({ load = {}, view = 'both', crop = 'whole', fill, className = '' }: Props) {
  const id = useId()
  const close = fill && fillLayout(fill.muscle, fill.sets, fill.least)
  // The upper body ends at the hips; a window on it may reach further, so it is taken from the whole body.
  const frame = FRAMES[fill?.box && close?.crop === 'upper' ? 'full' : close?.crop ?? crop]
  const { drawing } = frame
  const shown = close?.view ?? view
  // How far up the colour has risen, in the drawing's units.
  const level = fill?.level !== undefined ? fill.level : fill && close && fill.done > 0 ?close.box[1] + close.bands[Math.min(fill.done, fill.sets) - 1].top * close.box[3] : close?.y1
  const halves = [
    { side: 'left', transform: drawing.left, from: shown === 'back' ? 'back' as const : 'front' as const },
    { side: 'right', transform: drawing.right, from: shown === 'front' ? 'front' as const : 'back' as const },
  ]

  const fade = fill?.fade
  const muscle = close && level !== undefined && (
    <g transform={drawing.left}>
      <clipPath id={id}>{close.shapes.map(d => <path key={d} d={d} />)}</clipPath>
      {close.shapes.map(d => <path key={d} className="bf-m" d={d} />)}
      <g clipPath={`url(#${id})`}>
        <rect className="bf-fill" x={close.x0} y={close.y0} width={close.x1 - close.x0} height={close.y1 - close.y0}
          style={{ transform: `translateY(${level - close.y0}px)` }} />
        {drawing.cuts && <path className="bf-cut bf-seam" d={drawing.cuts[close.view]} />}
      </g>
    </g>
  )

  return (
    <svg className={`bf ${className}`} viewBox={(fill?.box ?? close?.box ?? frame.box).join(' ')} data-crop={fill?.box ? 'closeup' : close ? 'fill' : crop} aria-hidden="true" focusable="false">
      {fade && (
        <>
          <linearGradient id={`${id}ramp`} gradientUnits="userSpaceOnUse" x1={fade.from} x2={fade.to}>
            <stop offset="0" stopColor="white" />
            <stop offset="1" stopColor="white" stopOpacity="0" />
          </linearGradient>
          <mask id={`${id}fade`} maskUnits="userSpaceOnUse" x="-500" y="-500" width="2000" height="2000">
            <rect x="-500" y="-500" width="2000" height="2000" fill={`url(#${id}ramp)`} />
          </mask>
        </>
      )}
      <g mask={fade && `url(#${id}fade)`}>
        {drawing.mid.map(d => <path key={d} className="bf-skin" d={d} />)}
        {drawing.under && <clipPath id={`${id}under`}><rect x="0" y={drawing.under.from} width="200" height="500" /></clipPath>}
        {halves.map(h => (
          <g key={h.side} transform={h.transform}>
            {drawing.under?.d.map(d => <path key={d} className="bf-skin" d={d} transform={drawing.under?.at} clipPath={`url(#${id}under)`} />)}
            {drawing.side.map(d => <path key={d} className="bf-skin" d={d} />)}
            {drawing.parts[h.from].map(p => {
              const fill = tone(Math.max(0, ...p.m.map(m => load[m] ?? 0)))
              return p.over && !fill ? null : <path key={p.d} className="bf-m" data-muscle={p.m.join() || undefined} d={p.d} style={{ fill }} />
            })}
            {drawing.cuts && <path className="bf-cut" d={drawing.cuts[h.from]} />}
          </g>
        ))}
        {!fade?.whole && muscle}
      </g>
      {fade?.whole && muscle}
    </svg>
  )
}
