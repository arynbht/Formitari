import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react'

/** How far a finger may slip before a tap on a handle becomes a drag. */
const SLOP = 5
/** The page scrolls while the finger is this near its top, or this near its bottom, where the tabs float. */
const EDGE = { top: 90, bottom: 150 }

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/** The row slides from where it was let go to its place. */
const settle = (row: Element | undefined, top: number) => {
  const by = row ? top - row.getBoundingClientRect().top : 0
  if (by && !calm()) row!.animate([{ transform: `translateY(${by}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
}

/** Reorders the rows of a list by a handle in each: `list` goes on the list, `handle(i)` on row i's handle.
    The rows are only moved on screen until the finger lifts; then `onMove` is told once. Arrow keys move a row by one. */
export function useDrag(onMove: (from: number, to: number) => void) {
  const list = useRef<HTMLUListElement>(null)
  const move = useRef(onMove)
  const landed = useRef<{ to: number; top?: number } | null>(null)
  const letGo = useRef<(() => void) | null>(null)
  const dragged = useRef(false)

  useLayoutEffect(() => {
    move.current = onMove
    if (!landed.current) return
    const { to, top } = landed.current, row = list.current?.children[to]
    landed.current = null
    if (top !== undefined) settle(row, top)
    // A key moved it: the handle keeps the focus, and stays in sight.
    else { row?.querySelector('button')?.focus({ preventScroll: true }); row?.scrollIntoView({ block: 'nearest' }) }
  })
  useEffect(() => () => letGo.current?.(), [])

  const grab = (e: PointerEvent<HTMLButtonElement>, from: number) => {
    if (e.button || !e.isPrimary || !list.current) return
    const handle = e.currentTarget, box = list.current
    const rows = [...box.children] as HTMLElement[], row = rows[from]
    const at = rows.map(r => ({ top: r.offsetTop, height: r.offsetHeight }))
    const me = at[from], last = at[at.length - 1]
    const startY = e.clientY, start = startY + scrollY
    let y = startY, to = from, frame = 0

    const draw = () => {
      const want = y + scrollY - start
      const by = Math.max(at[0].top - me.top, Math.min(last.top + last.height - me.top - me.height, want))
      // It takes a neighbour's place once its edge is past the neighbour's middle.
      to = from
      at.forEach((r, i) => {
        const middle = r.top + r.height / 2
        if (i > from && me.top + by + me.height > middle) to = i
        if (i < from && me.top + by < middle) to = Math.min(to, i)
      })
      rows.forEach((r, i) => {
        const shift = i === from ? by : i > from && i <= to ? -me.height : i < from && i >= to ? me.height : 0
        r.style.transform = shift ? `translateY(${shift}px)` : ''
      })
      const past = y < EDGE.top ? y - EDGE.top : Math.max(0, y - (innerHeight - EDGE.bottom))
      if (past && by === want) scrollBy(0, Math.max(-12, Math.min(12, past / 6)))
      frame = requestAnimationFrame(draw)
    }
    const slide = (m: globalThis.PointerEvent) => {
      if (m.pointerId !== e.pointerId) return
      y = m.clientY
      if (frame || Math.abs(y - startY) < SLOP) return
      dragged.current = true
      box.dataset.dragging = ''
      row.dataset.lifted = ''
      draw()
    }
    const stop = (keep: boolean) => {
      letGo.current = null
      handle.removeEventListener('pointermove', slide)
      handle.removeEventListener('pointerup', drop)
      handle.removeEventListener('pointercancel', cancel)
      if (!frame) return
      cancelAnimationFrame(frame)
      const { top } = row.getBoundingClientRect()
      delete box.dataset.dragging
      delete row.dataset.lifted
      rows.forEach(r => { r.style.transform = '' })
      // The click that can follow a drag is not a tap.
      setTimeout(() => { dragged.current = false })
      if (!keep || to === from) return settle(row, top)
      landed.current = { to, top }
      move.current(from, to)
    }
    const drop = (u: globalThis.PointerEvent) => { if (u.pointerId === e.pointerId) stop(true) }
    const cancel = (u: globalThis.PointerEvent) => { if (u.pointerId === e.pointerId) stop(false) }
    letGo.current?.()
    letGo.current = () => stop(false)
    handle.setPointerCapture(e.pointerId)
    handle.addEventListener('pointermove', slide)
    handle.addEventListener('pointerup', drop)
    handle.addEventListener('pointercancel', cancel)
  }

  const key = (e: KeyboardEvent, from: number) => {
    const to = from + ({ ArrowUp: -1, ArrowDown: 1 }[e.key] ?? 0)
    if (to === from) return
    e.preventDefault()
    if (to < 0 || to >= (list.current?.children.length ?? 0)) return
    landed.current = { to }
    move.current(from, to)
  }

  const handle = (i: number, onTap: () => void) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => grab(e, i),
    onKeyDown: (e: KeyboardEvent) => key(e, i),
    onClick: () => { if (!dragged.current) onTap() },
  })
  return { list, handle }
}
