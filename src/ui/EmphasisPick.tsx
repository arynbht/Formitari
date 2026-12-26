import { Check } from 'lucide-react'
import type { Emphasis } from '../types'
import { EMPHASES } from '../lib/emphasis'
import './emphasis.css'

/** Today's emphasis (T-0051): the list of choices inside the gear sheet. `note` says why it changed nothing. */
export function EmphasisPick({ value, note, onChange }: { value: Emphasis; note?: string; onChange: (e: Emphasis) => void }) {
  return (
    <div className="td-emph">
      <h3 className="td-emph-title">Emphasis</h3>
      <p className="td-emph-intro">More work for one area in the same time. It resets tomorrow.</p>
      {note && <p className="td-emph-note" role="status">{note}</p>}
      <ul className="td-emph-list">
        {EMPHASES.map(e => (
          <li key={e.id}>
            <button type="button" className="td-emph-opt" aria-pressed={e.id === value} onClick={() => { if (e.id !== value) onChange(e.id) }}>
              <span className="td-emph-text"><span className="td-emph-name">{e.label}</span><span className="td-emph-hint">{e.hint}</span></span>
              {e.id === value && <Check size={20} aria-hidden="true" />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
