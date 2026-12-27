import type { ReactNode } from 'react'
import { addRest, clearRest, type restView } from '../../lib/rest'
import { fmtDuration } from '../kit'

/** The page above keeps clear of the dock by its measured height. Not the kit's Dock: a workout put away stays
    in the page, and a `.dock` there would narrow the tab bar. */
function measure(el: HTMLDivElement | null) {
  const root = el?.closest<HTMLElement>('.ss-root')
  if (!el || !root) return
  const watch = new ResizeObserver(() => root.style.setProperty('--ss-dock-h', `${el.offsetHeight}px`))
  watch.observe(el, { box: 'border-box' })
  return () => watch.disconnect()
}

/** What floats at the foot of a workout: one slot, held at the same height, over the main button. */
export function WorkoutDock({ rest, idle, children }: { rest: ReturnType<typeof restView>; idle: ReactNode; children: ReactNode }) {
  return (
    <div className="ss-dock" ref={measure}>
      <div className="ss-slot">
        {!rest ? idle : (
          <div className="ss-rest" role="timer" aria-label="Rest timer">
            <span className="ss-rest-time"><span className="ss-count">{rest.remaining > 0 ? fmtDuration(rest.remaining) : 'Go'}</span><small>rest</small></span>
            <button type="button" aria-label="Minus 15 seconds" onClick={() => addRest(-15)}>−15</button>
            <button type="button" aria-label="Plus 15 seconds" onClick={() => addRest(15)}>+15</button>
            <button type="button" onClick={() => addRest(30)}>+30s</button>
            <button type="button" aria-label="Dismiss rest timer" onClick={clearRest}>Skip</button>
            <i className="ss-rest-bar" style={{ width: `${rest.percent}%` }} />
          </div>
        )}
      </div>
      {children}
    </div>
  )
}
