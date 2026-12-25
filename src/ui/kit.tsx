import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { closeOnBack } from './backclose'
import './kit.css'

/** A disabled option points at the element that says why with `reasonId`. */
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

/** What to show when there is nothing to list: an icon, the reason, and what to do next. */
export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="k-empty">
      {icon && <span className="k-empty-icon" aria-hidden="true">{icon}</span>}
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action && <div className="k-empty-action">{action}</div>}
    </div>
  )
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

/** The bar for a screen's main action: fixed above the tab bar and the keyboard. Its height is `--dock-h` on the root. */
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

/** A native <dialog> bottom sheet: escapes clipping, traps focus, closes on Escape and on the phone's Back. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  useEffect(() => (open ? closeOnBack(() => close.current()) : undefined), [open])
  useEffect(() => {
    const d = ref.current; if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="sheet" onClose={onClose} onClick={e => { if (e.target === ref.current) onClose() }} aria-label={title}>
      <div className="sheet-in">
        <div className="k-sheet-handle" aria-hidden="true" />
        <div className="k-sheet-head"><h2>{title}</h2><button className="icon-btn k-sheet-close" onClick={onClose} aria-label="Close"><X size={20} aria-hidden="true" /></button></div>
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

export const fmtDuration = (sec: number) => {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}
export const minutesLabel = (sec: number) => `${Math.round(sec / 60)} min`
