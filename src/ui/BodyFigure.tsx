import { useId } from 'react'
import { FRAMES, fillLayout, tone, type Crop, type View } from '../lib/figure'
import type { Muscle } from '../types'
import './figure.css'

type Props = {
  /** How much each muscle is worked, 0 to 1. */
  load?: Partial<Record<Muscle, number>>
  /** `both` is one body, seen from the front on the left and from behind on the right. */
  view?: View | 'both'
  crop?: Crop
  /** One muscle close up, `done` of its `sets` bands filled. It takes the place of the other props. */
  fill?: { muscle: Muscle; sets: number; done: number }
  className?: string
}

/** The body, sized by its container. Hidden from screen readers: the screen names the muscles in words. */
export function BodyFigure({ load = {}, view = 'both', crop = 'whole', fill, className = '' }: Props) {
  const id = useId()
  const close = fill && fillLayout(fill.muscle, fill.sets)
  const frame = FRAMES[close?.crop ?? crop]
  const { drawing } = frame
  const shown = close?.view ?? view
  const halves = [
    { side: 'left', transform: drawing.left, from: shown === 'back' ? 'back' as const : 'front' as const },
    { side: 'right', transform: drawing.right, from: shown === 'front' ? 'front' as const : 'back' as const },
  ]

  return (
    <svg className={`bf ${className}`} viewBox={(close?.box ?? frame.box).join(' ')} data-crop={close ? 'fill' : crop} aria-hidden="true" focusable="false">
      {drawing.mid.map(d => <path key={d} className="bf-skin" d={d} />)}
      {halves.map(h => (
        <g key={h.side} transform={h.transform}>
          {drawing.side.map(d => <path key={d} className="bf-skin" d={d} />)}
          {drawing.parts[h.from].map(p => {
            const fill = tone(Math.max(0, ...p.m.map(m => load[m] ?? 0)))
            return p.over && !fill ? null : <path key={p.d} className="bf-m" d={p.d} style={{ fill }} />
          })}
          {drawing.cuts && <path className="bf-cut" d={drawing.cuts[h.from]} />}
        </g>
      ))}
      {fill && close && (
        <g transform={drawing.left}>
          <clipPath id={id}>{close.shapes.map(d => <path key={d} d={d} />)}</clipPath>
          {close.shapes.map(d => <path key={d} className="bf-m" d={d} />)}
          <g clipPath={`url(#${id})`}>
            <rect className="bf-fill" x={close.x0} y={close.y0} width={close.x1 - close.x0} height={close.y1 - close.y0}
              style={{ transform: `translateY(${(1 - Math.min(1, fill.done / fill.sets)) * (close.y1 - close.y0)}px)` }} />
            {close.bands.slice(1).map((_, i) => {
              const y = close.y1 - ((i + 1) * (close.y1 - close.y0)) / fill.sets
              return <path key={i} className="bf-band" d={`M${close.x0},${y} H${close.x1}`} />
            })}
          </g>
        </g>
      )}
    </svg>
  )
}
