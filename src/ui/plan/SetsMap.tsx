import type { CSSProperties } from 'react'
import { spot, type View } from '../../lib/figure'
import type { Muscle } from '../../types'
import { BodyFigure } from '../BodyFigure'

/** The drawing's short names; "Abductors" is as wide as the room beside the body and would sit on the hand, and
    so would "Forearms" on one line. */
const SHORT: Partial<Record<Muscle, string>> = { Shoulders: 'Delts', Hamstrings: 'Hams', Abductors: 'Hips', Forearms: 'Fore\u00ADarms' }
/** The three the drawing writes as one number, and what each is called apart. */
const DELTS: Partial<Record<Muscle, string>> = { Shoulders: 'front', 'Side Delts': 'side', 'Rear Delts': 'rear' }
/** The figure's height and the step from one number to the next, in px. plan.css draws the figure this tall. */
const FIGURE = 290, ROW = 35
/** Where a number is centred, in figure heights, for muscles whose own spots are too close together for
    their numbers to stay level with them. */
const LEVEL: Partial<Record<Muscle, number>> = { Shoulders: 0.147, Chest: 0.267, Biceps: 0.388, Core: 0.509, Adductors: 0.629, Quads: 0.75, Back: 0.16, Triceps: 0.27 }

/** Each number level with its muscle, front muscles on the left and back ones on the right like the body itself.
    Numbers that would collide share the move: each run of them is centred on where its muscles are, rising
    no higher than a third of a row into the title's line. `y` is in figure heights. */
function place(sets: [Muscle, number][]) {
  const all = sets.map(([muscle, n]) => {
    const { view, y } = spot(muscle, 'full')!
    return { muscle, n, view, y: (LEVEL[muscle] ?? y) * FIGURE - ROW / 2 }
  }).sort((a, b) => a.y - b.y)
  const column = (view: View) => {
    const rows = all.filter(r => r.view === view)
    // A name on two lines takes a line more.
    const tall = (m: Muscle) => (m === 'Forearms' ? ROW + 12 : ROW)
    const runs: { top: number; count: number; size: number; sum: number }[] = []
    for (const r of rows) {
      let run = { top: Math.max(-ROW / 3, r.y), count: 1, size: tall(r.muscle), sum: r.y }
      for (let last = runs.at(-1); last && last.top + last.size > run.top; last = runs.at(-1)) {
        runs.pop()
        const count = last.count + run.count, sum = last.sum + run.sum - run.count * last.size
        run = { top: Math.max(-ROW / 3, sum / count), count, size: last.size + run.size, sum }
      }
      runs.push(run)
    }
    let next = 0
    return runs.flatMap(run => {
      let top = run.top
      return rows.slice(next, (next += run.count)).map(r => {
        const y = top / FIGURE
        top += tall(r.muscle)
        return { ...r, y }
      })
    })
  }
  return [...column('front'), ...column('back')]
}

/** The week's sets on one large body, and after the day's exercises the delts apart. */
export function SetsMap({ sets }: { sets: [Muscle, number][] }) {
  const delts = sets.filter(([m]) => DELTS[m])
  const together: [Muscle, number][] = delts.length
    ? [...sets.filter(([m]) => !DELTS[m]), ['Shoulders', delts.reduce((t, [, n]) => t + n, 0)]]
    : sets
  const rows = place(together)
  const load = Object.fromEntries(sets.map(([m, n]) => [m, n >= 10 ? 1 : 0.5]))
  const apart = Object.entries(DELTS).flatMap(([m, name]) => delts.filter(([d]) => d === m).map(([, n]) => `${name} ${n}`))
  return (
    <>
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
      {apart.length > 0 && <p className="plan-delts">Delt sets a week: {apart.join(', ')}</p>}
    </>
  )
}
