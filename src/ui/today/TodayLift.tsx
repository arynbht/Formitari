import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, Link2, X } from 'lucide-react'
import type { AppState, Basis, Muscle, Profile, WorkoutExercise } from '../../types'
import { BY_ID } from '../../data/exercises'
import { cropFor, FRAMES, pins, spot, type Crop } from '../../lib/figure'
import { extraTime } from '../../lib/mobility'
import { beats } from '../../lib/pr'
import type { generateWorkout } from '../../lib/generator'
import { exerciseDetail } from '../../lib/today'
import { fmtWeight } from '../../lib/units'
import { describeRamp } from '../../lib/warmup'
import { closeOnBack } from '../backclose'
import { BodyFigure } from '../BodyFigure'
import { muscleLoad } from '../MuscleMap'
import { PlateStack, platesText } from '../plate'
import { litLoad } from './litLoad'

// Only bases that tell the lifter something are shown; Estimated, Repeat, Hold and the like stay quiet.
const BASIS_LABEL: Partial<Record<Basis, string>> = {
  'rep-increase': '+1 rep', 'load-increase': 'Heavier', 'easy-jump': 'Heavier', stalled: 'Reset', deload: 'Deload', comeback: 'Comeback', 'first-time': 'First time',
}
/** More lifts than this never sit around the body. */
const MOST_CALLS = 6
/** Room kept under the chart for the dock. */
const UNDER = 84
/** Two rows of a numbered list, the body's side names, and the space between. */
const TWO_ROWS = 136
/** The radius of a number on the body. */
const BADGE = 10
/** Where the drawing puts the numbers on the big legs, as points of their 200 by 442 box: out towards the edge of the
    muscle, a second lift for the same one further down. */
const DRAWN: Partial<Record<Muscle, [number, number][]>> = {
  Quads: [[33, 118], [40, 206]], Glutes: [[176, 84]], Hamstrings: [[170, 168]], Calves: [[164, 284]],
}
/** Between two labels on a side: the next one's number stands this far above its own line. */
const GAP = BADGE

type Lift = { id: string; e: WorkoutExercise; muscle: Muscle; loadText: string; basis?: string }
type Box = { width: number; height: number; large: boolean; screen: number; room: number }

/** Where each line sits, top to bottom on its side, as near its muscle as the labels allow. Nothing when they can't all fit. */
function place(calls: { left: boolean; at: number; tall: number }[], height: number, stray: number): number[] | null {
  const out = calls.map(c => c.at)
  for (const side of [true, false]) {
    const order = calls.map((c, i) => ({ ...c, i })).filter(c => c.left === side).sort((a, b) => a.at - b.at)
    let floor = BADGE
    for (const c of order) { out[c.i] = Math.max(c.at, floor); floor = out[c.i] + c.tall + GAP }
    let ceiling = height
    for (const c of [...order].reverse()) { out[c.i] = Math.min(out[c.i], ceiling - c.tall); ceiling = out[c.i] - GAP }
    if (order.length && out[order[0].i] < BADGE) return null
  }
  return out.some((y, i) => Math.abs(y - calls[i].at) > stray) ? null : out
}

/** The body over a numbered list, `tall` high. Only when the numbers don't all fit on their muscles is it higher, up
    to `most`. */
function underList(muscles: Muscle[], crop: Crop, room: number, tall: number, most: number) {
  const [, , across, down] = FRAMES[crop].box
  const sized = (height: number) => {
    const width = Math.min(height * across / down, room)
    return { width, at: pins(muscles, crop, width, 2 * BADGE + 2) }
  }
  const fitted = sized(tall)
  return fitted.at ? fitted : sized(most)
}

/** `underList` for the day's muscles, joined in the lifts' order, worked out again only when something it reads
    changes. Nothing when there are none. */
function useUnderList(muscles: string, crop: Crop, room: number, tall: number, most: number) {
  return useMemo(() => muscles ? underList(muscles.split(',') as Muscle[], crop, room, tall, most) : null, [muscles, crop, room, tall, most])
}

/** The space the chart has: its width, what is left of the screen above the dock, and whether text is enlarged. */
function useBox() {
  const ref = useRef<HTMLElement>(null)
  const [box, setBox] = useState<Box | null>(null)
  const [, setTick] = useState(0)
  useEffect(() => {
    const again = () => setTick(t => t + 1)
    const watch = new ResizeObserver(again)
    if (ref.current) watch.observe(ref.current)
    window.addEventListener('resize', again)
    return () => { watch.disconnect(); window.removeEventListener('resize', again) }
  }, [])
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY
    const next = {
      width: el.clientWidth,
      height: Math.round(Math.max(300, Math.min(500, window.innerHeight - top - UNDER))),
      large: parseFloat(getComputedStyle(document.documentElement).fontSize) > 19,
      screen: window.innerHeight,
      room: Math.round(window.innerHeight - top - UNDER),
    }
    setBox(b => (b && b.width === next.width && b.height === next.height && b.large === next.large && b.screen === next.screen && b.room === next.room ? b : next))
  })
  return [ref, box] as const
}

function Detail({ lift, history, profile, onClose }: { lift: Lift; history: AppState['history']; profile: Profile; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null
    ref.current?.focus({ preventScroll: true })
    const off = closeOnBack(() => close.current())
    const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') close.current() }
    // A tap elsewhere closes it; a tap on an exercise is that row's own business.
    const outside = (ev: PointerEvent) => { if (!(ev.target as Element).closest('.td-pop, .ex-row')) close.current() }
    document.addEventListener('keydown', key)
    document.addEventListener('pointerdown', outside, true)
    return () => {
      off()
      document.removeEventListener('keydown', key)
      document.removeEventListener('pointerdown', outside, true)
      if (document.activeElement === document.body) from?.focus({ preventScroll: true })
    }
  }, [])

  const { e } = lift
  const ex = BY_ID[e.exerciseId]
  const first = e.planned[0]
  const detail = exerciseDetail(e, history, profile)
  const rest = Math.round(e.restSec / 60 * 10) / 10 >= 1 ? `${Math.round(e.restSec / 6) / 10} min` : `${e.restSec}s`
  return createPortal(
    <div ref={ref} className="td-pop" role="dialog" aria-label={e.name} tabIndex={-1}>
      <div className="td-pop-head">
        <h2>{e.name}</h2>
        <button type="button" className="icon-btn" aria-label={`Close ${e.name}`} onClick={onClose}><X size={22} aria-hidden="true" /></button>
      </div>
      <dl className="td-detail">
        <div><dt>Why this number</dt><dd>{e.why}</dd></div>
        <div><dt>How</dt><dd>{ex.cue}</dd></div>
        {detail.ramp.length > 0 && <div><dt>Warm up</dt><dd>{describeRamp(detail.ramp, profile)}, then your working sets.</dd></div>}
        {detail.barbell && <div><dt>Plates</dt><dd className="td-plates"><PlateStack totalKg={first.weight} unit={profile.unit} /><span>{platesText(first.weight, profile.unit)}</span></dd></div>}
        {detail.best && first.weight > 0 && <div><dt>{beats(detail.best, first.weight, first.reps) ? 'New best target' : 'Best so far'}</dt><dd className="num">{fmtWeight(detail.best.weight, profile.unit)} × {detail.best.reps}</dd></div>}
        {detail.note && <div><dt>Your note</dt><dd>{detail.note}</dd></div>}
        <div><dt>Rest and tier</dt><dd>{rest} · {ex.tier}</dd></div>
      </dl>
    </div>,
    document.body,
  )
}

/** The lifting day: the part of the body it works, with each lift on its muscle, or numbered under a smaller body. */
export function TodayLift({ gen, history, profile, quiet, open, setOpen }: {
  gen: ReturnType<typeof generateWorkout>; history: AppState['history']; profile: Profile; quiet: boolean; open: string | null; setOpen: (id: string | null) => void
}) {
  const [ref, box] = useBox()
  const list = useRef<HTMLUListElement>(null)
  const [fit, setFit] = useState<{ key: string; at: number[] | null } | null>(null)

  const lifts: Lift[] = gen.exercises.map((e, i) => {
    const ex = BY_ID[e.exerciseId]
    const { weight } = e.planned[0]
    // A day the user built can hold one exercise twice, so its place is part of its name.
    return { id: `${e.exerciseId} ${i}`, e,muscle: ex.muscle, basis: BASIS_LABEL[e.basis], loadText: weight > 0 ? fmtWeight(weight, profile.unit) : ex.equipment === 'Bodyweight' ? 'Bodyweight' : 'Pick a load' }
  })
  const load = muscleLoad(gen.exercises.map(e => ({ muscle: BY_ID[e.exerciseId].muscle, secondary: BY_ID[e.exerciseId].secondary, sets: e.planned.length })))
  const worked = (Object.entries(load) as [Muscle, number][]).filter(([, v]) => v >= 0.5).sort((a, b) => b[1] - a[1]).map(([m]) => m).slice(0, 6)
  const crop = cropFor(lifts.map(l => l.muscle))
  const [, , boxWidth, boxHeight] = FRAMES[crop].box
  const ratio = boxWidth / boxHeight
  const lit = litLoad(gen.exercises.map(e => BY_ID[e.exerciseId]))
  const spots = lifts.map((l, i) => {
    const own = spot(l.muscle, crop)
    const drawn = crop === 'legs' ? DRAWN[l.muscle]?.[lifts.slice(0, i).filter(o => o.muscle === l.muscle).length] : undefined
    return own && drawn ? { view: own.view, x: drawn[0] / boxWidth, y: drawn[1] / boxHeight } : own
  })

  const width = box?.width ?? 350
  const height = box?.height ?? 420
  const column = width < 340 ? 92 : 106
  // How far the silhouette stands in from the figure's box, which the labels may use.
  const inset = crop === 'legs' ? 0.15 : 0.04
  const key = [width, height, crop, ...lifts.map(l => `${l.e.name}|${l.loadText}|${l.basis}|${l.e.pair}`)].join()
  const crowded = !!box?.large || lifts.length > MOST_CALLS || spots.some(s => !s)
  const map = !crowded && !(fit?.key === key && fit.at === null)
  const at = map && fit?.key === key ? fit.at : null

  // Over a numbered list the body is about half the screen: down to two fifths to leave two rows of lifts in view,
  // and larger only if the numbers don't fit on their muscles.
  const screen = box?.screen ?? 664
  const tall = Math.max(screen * 0.4, Math.min(screen * 0.47, (box?.room ?? 420) - TWO_ROWS))
  const numbered = useUnderList(map ? '' : lifts.map(l => l.muscle).join(), crop, width, tall, screen * 0.55)
  const figureWidth = numbered?.width ?? Math.min((height - 28) * ratio, (width - 2 * column) / (1 - 2 * inset))
  const figureHeight = figureWidth / ratio
  const figureLeft = (width - figureWidth) / 2
  const figureTop = map ? Math.max(0, height - 28 - figureHeight) / 3 : 0

  useLayoutEffect(() => {
    if (!box || !map || fit?.key === key) return
    const items = [...list.current?.querySelectorAll<HTMLElement>('.td-call') ?? []]
    const calls = items.map((li, i) => ({ left: spots[i]!.view === 'front', at: figureTop + spots[i]!.y * figureHeight, tall: li.offsetHeight }))
    setFit({ key, at: place(calls, height, Math.max(72, figureHeight * 0.25)) })
  })

  // Each number sits on its muscle. Around a large body it is level with its lift's label.
  const badges = spots.map((s, i) => {
    if (map) return s && { x: figureLeft + s.x * figureWidth, y: at ? at[i] : figureTop + s.y * figureHeight }
    const pin = numbered?.at?.[i]
    return pin && { x: figureLeft + pin.x * figureWidth, y: pin.y * figureHeight }
  })

  const warm = gen.extras.filter(x => x.kind === 'warmup')
  const warmOpen = open === 'warm-up'
  const shown = lifts.find(l => l.id === open)

  return (
    <>
      <section ref={ref} className={`td-chart ${map ? 'td-map' : box?.large ? 'td-numbered td-one' : 'td-numbered'}`} aria-label="Today's exercises" style={{ '--chart': `${height}px`, '--column': `${column}px` } as CSSProperties}>
        <div className="td-figure" style={{ height: map ? height : figureHeight + 20 }}>
          <div className="td-body-at" style={{ left: figureLeft, top: figureTop, width: figureWidth }}>
            <BodyFigure load={quiet ? {} : lit} crop={crop} />
            {crop !== 'upper' && <p className="td-sides" aria-hidden="true"><span>Front</span><span>Back</span></p>}
          </div>
          {badges.map((b, i) => b && <span key={lifts[i].id} className="td-badge" data-muscle={lifts[i].muscle} style={{ left: b.x, top: b.y }} aria-hidden="true">{i + 1}</span>)}
        </div>
        <ul ref={list} className="td-lifts">
          {lifts.map((l, i): ReactNode => {
            const { e } = l
            const left = spots[i]?.view === 'front'
            const badge = badges[i]
            const style = map && badge ? { top: badge.y, '--reach': `${left ? badge.x : width - badge.x}px` } as CSSProperties : undefined
            return (
              <li key={l.id} className={map ? `td-call ${left ? 'td-left' : 'td-right'}` : 'td-item'} style={style}>
                <button type="button" className="ex-row td-row" onClick={() => setOpen(open === l.id ? null : l.id)} aria-expanded={open === l.id}>
                  {!map && <span className="td-number" aria-hidden="true">{i + 1}</span>}
                  <span className="td-row-main">
                    <span className="ex-name td-name">{e.name}</span>
                    <span className="td-row-meta">
                      <span className="num td-sets">{e.planned.length} × {e.planned[0].reps}{BY_ID[e.exerciseId].hold ? ' s' : ''}</span>
                      <span className="num td-load">{l.loadText}</span>
                      {l.basis && <span className="td-basis">{l.basis}</span>}
                      {e.pair && <span className="td-pair"><Link2 size={13} aria-hidden="true" /> Superset</span>}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
          {warm.length > 0 && (
            <li className="td-warm-item">
              <button type="button" className="td-row td-warm" onClick={() => setOpen(warmOpen ? null : 'warm-up')} aria-expanded={warmOpen}>
                <span className="td-row-main">
                  <span className="td-name">Warm-up</span>
                  <span className="td-row-meta">
                    <span className="num">{warm.length} drills</span>
                    <span className="num">about {Math.max(1, Math.round(warm.reduce((t, x) => t + x.seconds, 0) / 60))} min, before the first lift</span>
                  </span>
                </span>
                <ChevronDown className="td-chev" size={20} aria-hidden="true" />
              </button>
              {warmOpen && (
                <div className="m-open"><div><ul className="td-warm-list">
                  {warm.map(x => <li key={x.id}><span>{x.name}</span><span className="num">{extraTime(x)}</span></li>)}
                </ul></div></div>
              )}
            </li>
          )}
        </ul>
      </section>
      <section className="td-muscles" aria-label="Muscles worked today">
        <h2>Works</h2>
        <ul>{worked.map(m => <li key={m}>{m}</li>)}</ul>
      </section>
      {shown && <Detail key={shown.id}lift={shown} history={history} profile={profile} onClose={() => setOpen(null)} />}
    </>
  )
}
