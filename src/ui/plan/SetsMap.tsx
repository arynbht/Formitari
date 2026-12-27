import type { CSSProperties } from 'react'
import { spot, type View } from '../../lib/figure'
import type { Muscle } from '../../types'
import { BodyFigure } from '../BodyFigure'

/** The drawing's short names; "Abductors" is as wide as the room beside the body and would sit on the hand. */
const SHORT: Partial<Record<Muscle, string>> = { Shoulders: 'Delts', Hamstrings: 'Hams', Abductors: 'Hips' }
/** The figure's height and one number's, in px. plan.css draws the figure this tall. */
const FIGURE = 228, ROW = 32

/** Each number level with its muscle, front muscles on the left and back ones on the right like the body itself.
    Numbers that would collide share the move: each run of them is centred on where its muscles are, rising
    no higher than a third of a row into the title's line. `y` is in figure heights. */
function place(sets: [Muscle, number][]) {
  const all = sets.map(([muscle, n]) => {
    const { view, y } = spot(muscle, 'full')!
    return { muscle, n, view, y: y * FIGURE - ROW / 2 }
  }).sort((a, b) => a.y - b.y)
  const column = (view: View) => {
    const rows = all.filter(r => r.view === view)
    const runs: { top: number; count: number; sum: number }[] = []
    for (const r of rows) {
      let run = { top: Math.max(-ROW / 3, r.y), count: 1, sum: r.y }
      for (let last = runs.at(-1); last && last.top + last.count * ROW > run.top; last = runs.at(-1)) {
        runs.pop()
        const count = last.count + run.count, sum = last.sum + run.sum - run.count * last.count * ROW
        run = { top: Math.max(-ROW / 3, sum / count), count, sum }
      }
      runs.push(run)
    }
    const tops = runs.flatMap(run => Array.from({ length: run.count }, (_, i) => run.top + i * ROW))
    return rows.map((r, i) => ({ ...r, y: tops[i] / FIGURE }))
  }
  return [...column('front'), ...column('back')]
}

/** The week's sets on one large body. */
export function SetsMap({ sets }: { sets: [Muscle, number][] }) {
  const rows = place(sets)
  const load = Object.fromEntries(sets.map(([m, n]) => [m, n >= 10 ? 1 : 0.5]))
  return (
    <div className="plan-sets">
      <h3>Sets a week</h3>
      <div className="plan-map" style={{ '--rows': Math.max(1, ...rows.map(r => r.y + ROW / FIGURE)) } as CSSProperties}>
        <BodyFigure load={load} crop="full" />
        <dl>
          {rows.map(r => (
            <div key={r.muscle} data-muscle={r.muscle} data-side={r.view} style={{ '--y': r.y } as CSSProperties}>
              <dt>{SHORT[r.muscle] ?? r.muscle}</dt><dd>{r.n}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}
