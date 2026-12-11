import { useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import type { Emphasis } from '../types'
import { EMPHASES } from '../lib/emphasis'
import { Sheet } from './kit'
import './emphasis.css'

/** Today's emphasis (T-0051): one select-like row under Lift that opens a sheet of the choices. `note` says why it changed nothing. */
export function EmphasisPick({ value, note, onChange }: { value: Emphasis; note?: string; onChange: (e: Emphasis) => void }) {
  const [open, setOpen] = useState(false)
  const current = EMPHASES.find(e => e.id === value) ?? EMPHASES[0]
  const pick = (e: Emphasis) => { setOpen(false); if (e !== value) onChange(e) }
  return (
    <div className="td-emph">
      <button type="button" className="td-emph-btn" aria-haspopup="dialog" aria-describedby={note ? 'td-emph-note' : undefined}
        data-on={value !== 'none' || undefined} onClick={() => setOpen(true)}>
        <span className="td-ctl-label">Emphasis</span>
        <span className="td-emph-value">{current.label}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      {note && <p className="td-emph-note" id="td-emph-note">{note}</p>}
      <Sheet open={open} onClose={() => setOpen(false)} title="Emphasis">
        <p className="td-emph-intro">More work for one area in the same time. It resets tomorrow.</p>
        <ul className="td-emph-list">
          {EMPHASES.map(e => (
            <li key={e.id}>
              <button type="button" className="td-emph-opt" aria-pressed={e.id === value} onClick={() => pick(e.id)}>
                <span className="td-emph-text"><span className="td-emph-name">{e.label}</span><span className="td-emph-hint">{e.hint}</span></span>
                {e.id === value && <Check size={20} aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </div>
  )
}
