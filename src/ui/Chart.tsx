import type { Profile } from '../types'
import { displayWeight } from '../lib/units'
import './progress.css'

/** One line on an empty room: its name and unit above it, the same in words for a screen reader. */
export function Chart({ points, unit, label = 'Estimated one-rep max' }: { points: { date: string; v: number }[]; unit: Profile['unit']; label?: string }) {
  const W = 320, H = 168, pad = { l: 34, r: 8, t: 12, b: 24 }
  const ys = points.map(p => p.v); const min = Math.min(...ys), max = Math.max(...ys)
  const lo = Math.floor(min * 0.95), hi = Math.max(lo + 1, Math.ceil(max * 1.03))
  const x = (i: number) => pad.l + (points.length === 1 ? (W - pad.l - pad.r) / 2 : (i / (points.length - 1)) * (W - pad.l - pad.r))
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')
  const last = points[points.length - 1]
  return (
    <figure className="prog-figure">
      <figcaption>{label}, {unit}</figcaption>
      <svg className="chart prog-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label} over ${points.length} sessions, from ${displayWeight(min, unit)} to ${displayWeight(max, unit)} ${unit}`}>
        {(min === max ? [max] : [min, max]).map(v => <text key={v} x={0} y={y(v) + 4}>{displayWeight(v, unit)}</text>)}
        <path className="line" d={d} />
        {points.map((p, i) => <circle key={p.date + i} className="dot" cx={x(i)} cy={y(p.v)} r={i === points.length - 1 ? 5 : 2.5} />)}
        <text x={pad.l} y={H - 4}>{points[0].date.slice(5)}</text><text x={W - pad.r} y={H - 4} textAnchor="end">{last.date.slice(5)}</text>
      </svg>
    </figure>
  )
}
