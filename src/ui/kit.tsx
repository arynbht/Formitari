import { useEffect, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type PointerEvent, type ReactNode } from 'react'
import { Check, LoaderCircle, Minus, Plus, TriangleAlert, X } from 'lucide-react'
import { closeOnBack } from './backclose'
import './kit.css'

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'type'>

/** The one thing to do on a screen or sheet. */
export function MainButton(props: ButtonProps) {
  return <button {...props} type="button" className="btn primary" />
}

/** Everything else that can be done: plain text, or `float` for one that needs its own ground. */
export function QuietButton({ float, ...props }: ButtonProps & { float?: boolean }) {
  return <button {...props} type="button" className={float ? 'btn' : 'btn quiet'} />
}

/** A block that floats above the room. Never inside another card. */
export function Card({ children }: { children: ReactNode }) {
  return <div className="k-card">{children}</div>
}

/** A list row: a name and a quieter line. With `onClick` the whole row is the button. */
export function Row({ name, meta, lead, trail, onClick }: { name: string; meta?: ReactNode; lead?: ReactNode; trail?: ReactNode; onClick?: () => void }) {
  const inner = (
    <>
      {lead}
      <span className="k-row-text"><span className="k-row-name">{name}</span>{meta && <span className="k-row-meta">{meta}</span>}</span>
      {trail}
    </>
  )
  return onClick ? <button type="button" className="k-row" onClick={onClick}>{inner}</button> : <div className="k-row">{inner}</div>
}

/** A choice of one. A disabled option points at the element that says why with `reasonId`. */
export function Seg<T extends string | number>({ value, options, onChange, label }: {
  value: T; options: { value: T; label: string; disabled?: boolean; reasonId?: string }[]; onChange: (v: T) => void; label: string
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(o => (
        <button key={String(o.value)} type="button" aria-pressed={o.value === value} disabled={o.disabled} aria-describedby={o.disabled ? o.reasonId : undefined} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" className="chip" aria-pressed={on} onClick={onClick}>{children}</button>
}

export function Notice({ tone, children }: { tone: 'ok' | 'warn' | 'bad' | 'info'; children: ReactNode }) {
  return <div className={`notice ${tone}`} role={tone === 'bad' ? 'alert' : 'status'}>{children}</div>
}

/** Screen title block: the H1, a quiet line under it, and an optional action on the right. */
export function ScreenHeader({ title, sub, action }: { title: string; sub?: ReactNode; action?: ReactNode }) {
  return (
    <header className="k-header">
      <div className="k-header-text">
        <h1>{title}</h1>
        {sub && <div className="k-header-sub">{sub}</div>}
      </div>
      {action && <div className="k-header-action">{action}</div>}
    </header>
  )
}

/** A titled group of content with an optional action beside the heading. */
export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="k-section">
      <div className="k-section-head"><h2>{title}</h2>{action}</div>
      {children}
    </section>
  )
}

type StateProps = { title: string; icon?: ReactNode; children?: ReactNode; action?: ReactNode }
const STATE_ICONS = { empty: null, loading: <LoaderCircle size={28} />, error: <TriangleAlert size={28} />, done: <Check size={28} /> }

/** Empty, loading, error and done: a short sentence and one action where there is one. */
export function State({ kind, title, icon, children, action }: StateProps & { kind: keyof typeof STATE_ICONS }) {
  const mark = icon ?? STATE_ICONS[kind]
  return (
    <div className={`k-state k-state-${kind}`} role={kind === 'error' ? 'alert' : kind === 'empty' ? undefined : 'status'}>
      {mark && <span className="k-state-icon" aria-hidden="true">{mark}</span>}
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action && <div className="k-state-action">{action}</div>}
    </div>
  )
}

/** The empty State, under the name the screens not yet rebuilt use. */
export function EmptyState(props: StateProps) {
  return <State kind="empty" {...props} />
}

export type SetMark = 'done' | 'active' | 'todo'

/** One capsule per set, grouped per exercise: ok when done, accent for the active set. Decorative; the caller names the progress it sits in. */
export function SetMarks({ groups }: { groups: SetMark[][] }) {
  const all = groups.length > 0 && groups.every(g => g.every(m => m === 'done'))
  return (
    <div className={`k-marks${all ? ' k-marks-ok' : ''}`} aria-hidden="true">
      {groups.map((g, gi) => (
        <span key={gi} className="k-marks-group">
          {g.map((m, i) => <i key={i} className={`k-mark k-mark-${m}`} />)}
        </span>
      ))}
    </div>
  )
}

/** The screen's one main action, floating beside the tab bar, or above the keyboard. Its height is `--dock-h` on the root. */
export function Dock({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return
    const root = document.documentElement
    const publish = () => root.style.setProperty('--dock-h', `${el.offsetHeight}px`)
    const watch = new ResizeObserver(publish)
    watch.observe(el, { box: 'border-box' })
    publish()
    return () => { watch.disconnect(); root.style.removeProperty('--dock-h') }
  }, [])
  return <div ref={ref} className="dock">{children}</div>
}

/** Whether letting go of a dragged sheet closes it: pulled far enough, or flicked. */
export const dragCloses = (px: number, ms: number) => px > 90 || (px > 24 && px / ms > 0.25)

/** A native <dialog> bottom sheet: escapes clipping and traps focus. It closes by its button, by Escape or the phone's Back,
    by a tap outside and by dragging its head down, and the browser gives focus back to what opened it. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const close = useRef(onClose)
  const drag = useRef<{ id: number; y: number; at: number } | null>(null)
  useEffect(() => { close.current = onClose })
  useEffect(() => (open ? closeOnBack(() => close.current()) : undefined), [open])
  useEffect(() => {
    const d = ref.current; if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const grab = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || (e.target as Element).closest('button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, y: e.clientY, at: e.timeStamp }
  }
  const move = (e: PointerEvent) => {
    const d = ref.current, from = drag.current
    if (!d || from?.id !== e.pointerId) return
    d.style.transition = 'none'
    d.style.transform = `translateY(${Math.max(0, e.clientY - from.y)}px)`
  }
  const release = (e: PointerEvent) => {
    const d = ref.current, from = drag.current
    if (!d || from?.id !== e.pointerId) return
    drag.current = null
    d.style.transition = d.style.transform = ''
    if (e.type === 'pointerup' && dragCloses(e.clientY - from.y, e.timeStamp - from.at)) onClose()
  }

  return (
    <dialog ref={ref} className="sheet" onClose={onClose} onClick={e => { if (e.target === ref.current) onClose() }} aria-label={title}>
      <div className="sheet-in">
        <div className="k-sheet-head" onPointerDown={grab} onPointerMove={move} onPointerUp={release} onPointerCancel={release}>
          <h2>{title}</h2><button type="button" className="icon-btn k-sheet-close" onClick={onClose} aria-label="Close"><X size={22} aria-hidden="true" /></button>
        </div>
        {open && children}
      </div>
    </dialog>
  )
}

/** Numeric field that keeps a draft string while typing and commits on blur / Enter. */
export function NumField({ value, onCommit, label, step = 1, min = 0, max = 2000, className, placeholder }: {
  value: number; onCommit: (n: number) => void; label: string; step?: number; min?: number; max?: number; className?: string; placeholder?: string
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft ?? (Number.isFinite(value) ? String(value) : '')
  const commit = () => {
    if (draft === null) return
    const n = parseFloat(draft.replace(',', '.'))
    if (Number.isFinite(n)) onCommit(Math.min(max, Math.max(min, n)))
    setDraft(null)
  }
  return (
    <input
      type="text" inputMode="decimal" aria-label={label} className={className} placeholder={placeholder} value={shown}
      onFocus={e => e.currentTarget.select()}
      onChange={e => setDraft(e.target.value)} onBlur={commit}
      onKeyDown={e => {
        if (e.key === 'Enter') { commit(); (e.target as HTMLInputElement).blur() }
        if (e.key === 'ArrowUp') { e.preventDefault(); onCommit(Math.min(max, value + step)); setDraft(null) }
        if (e.key === 'ArrowDown') { e.preventDefault(); onCommit(Math.max(min, value - step)); setDraft(null) }
      }}
    />
  )
}

/** A number you lift: typed, or moved a step at a time by the two buttons under it. */
export function Stepper({ label, value, unit, onChange, step = 1, min = 0, max = 2000 }: {
  label: string; value: number; unit: string; onChange: (n: number) => void; step?: number; min?: number; max?: number
}) {
  const by = (d: number) => onChange(Math.min(max, Math.max(min, value + d)))
  return (
    <div className="k-stepper" role="group" aria-label={label}>
      <NumField label={label} value={value} onCommit={onChange} step={step} min={min} max={max} />
      <span className="k-stepper-unit">{unit}</span>
      <div className="k-stepper-pm">
        <button type="button" className="icon-btn" aria-label={`Less ${label.toLowerCase()}`} disabled={value <= min} onClick={() => by(-step)}><Minus size={22} aria-hidden="true" /></button>
        <button type="button" className="icon-btn" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => by(step)}><Plus size={22} aria-hidden="true" /></button>
      </div>
    </div>
  )
}

export const fmtDuration = (sec: number) => {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}
export const minutesLabel = (sec: number) => `${Math.round(sec / 60)} min`
